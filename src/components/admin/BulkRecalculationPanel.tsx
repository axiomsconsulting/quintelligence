import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { useAuditLog } from '@/hooks/useAuditLog';
import { batchRecalculateFactors } from '@/lib/valuation-engine/batch-recalculate';
import { batchRevaluate } from '@/lib/valuation-engine/batch-revaluate';
import { batchGenerateStockImages } from '@/lib/valuation-engine/stock-images';
import { preloadPrices } from '@/lib/valuation-engine/index';
import { 
  RefreshCw, 
  Calculator, 
  CheckCircle2, 
  AlertTriangle,
  Database,
  Zap,
  Clock,
  BarChart3,
  TrendingUp,
  ImageIcon,
  Play
} from 'lucide-react';

interface RecalculationStats {
  total: number;
  needsUpdate: number;
  hasFactors: number;
  missingCurrency: number;
  missingImages: number;
}

type RunAllStep = 'idle' | 'refreshing' | 'backfill' | 'revaluation' | 'images' | 'done';

export function BulkRecalculationPanel() {
  const { toast } = useToast();
  const { logEvent } = useAuditLog();
  const queryClient = useQueryClient();
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [isRevaluating, setIsRevaluating] = useState(false);
  const [isGeneratingImages, setIsGeneratingImages] = useState(false);
  const [runAllStep, setRunAllStep] = useState<RunAllStep>('idle');
  const [progress, setProgress] = useState({ processed: 0, total: 0, errors: 0 });
  const [revalProgress, setRevalProgress] = useState({ processed: 0, total: 0, errors: 0, updated: 0, skipped: 0 });
  const [imageProgress, setImageProgress] = useState({ processed: 0, total: 0, generated: 0, skipped: 0, errors: 0 });
  const [lastResult, setLastResult] = useState<{ success: number; errors: number; total: number } | null>(null);
  const [lastRevalResult, setLastRevalResult] = useState<{ success: number; errors: number; skipped: number; total: number; details: { id: string; oldPrice: number; newPrice: number; change: number }[] } | null>(null);
  const [lastImageResult, setLastImageResult] = useState<{ total: number; generated: number; skipped: number; errors: number } | null>(null);

  const isAnyRunning = isRecalculating || isRevaluating || isGeneratingImages || runAllStep !== 'idle';

  // Fetch stats about valuations needing recalculation
  const { data: stats, isLoading, refetch } = useQuery<RecalculationStats>({
    queryKey: ['valuation-recalc-stats'],
    queryFn: async () => {
      const allRecords: { id: string; output_data: any; image_url: string | null }[] = [];
      const pageSize = 1000;
      let from = 0;
      while (true) {
        const { data: batch, error } = await supabase
          .from('valuation_logs')
          .select('id, output_data, image_url')
          .range(from, from + pageSize - 1);
        if (error) throw error;
        if (!batch || batch.length === 0) break;
        allRecords.push(...batch);
        if (batch.length < pageSize) break;
        from += pageSize;
      }

      let total = allRecords.length;
      let hasFactors = 0;
      let missingCurrency = 0;
      let missingImages = 0;

      allRecords.forEach(record => {
        const outputData = record.output_data as Record<string, unknown>;
        const factors = outputData?.factors as Array<{ priceBeforeFactor?: number }> | undefined;
        
        if (factors && factors.length > 0) {
          hasFactors++;
          // Use priceBeforeFactor as the reliable indicator (currencyContribution can be 0 for neutral factors)
          const needsCurrency = factors.some(f => f.priceBeforeFactor === undefined || f.priceBeforeFactor === null);
          if (needsCurrency) missingCurrency++;
        }
        if (!record.image_url) missingImages++;
      });

      return { total, needsUpdate: missingCurrency, hasFactors, missingCurrency, missingImages };
    },
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['valuation_logs'] });
    queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });
    queryClient.invalidateQueries({ queryKey: ['valuation-history'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard-valuations'] });
    queryClient.invalidateQueries({ queryKey: ['valuation-detail'] });
  };

  const handleBulkRecalculate = async () => {
    setIsRecalculating(true);
    setProgress({ processed: 0, total: 0, errors: 0 });
    setLastResult(null);
    try {
      const result = await batchRecalculateFactors((processed, total, errors) => {
        setProgress({ processed, total, errors });
      });
      setLastResult(result);
      await logEvent({ action: 'settings_updated', resourceType: 'valuation', details: { operation: 'bulk_recalculation', ...result } });
      toast({ title: 'Backfill complete', description: `Updated ${result.success} valuations. ${result.errors} errors.` });
      invalidateAll();
      refetch();
    } catch (error) {
      toast({ title: 'Recalculation failed', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleBatchRevaluate = async () => {
    setIsRevaluating(true);
    setRevalProgress({ processed: 0, total: 0, errors: 0, updated: 0, skipped: 0 });
    setLastRevalResult(null);
    try {
      const allInputData: { input_data: any }[] = [];
      let preloadFrom = 0;
      while (true) {
        const { data: batch } = await supabase.from('valuation_logs').select('input_data').range(preloadFrom, preloadFrom + 999);
        if (!batch || batch.length === 0) break;
        allInputData.push(...batch);
        if (batch.length < 1000) break;
        preloadFrom += 1000;
      }
      const vehicleSet = new Map<string, { make: string; model: string; year?: number }>();
      allInputData.forEach(r => {
        const bus = (r.input_data as any)?.busData;
        if (bus?.make && bus?.model) {
          const key = `${bus.make}|${bus.model}`;
          if (!vehicleSet.has(key)) vehicleSet.set(key, { make: bus.make, model: bus.model, year: bus.year });
        }
      });
      await preloadPrices(Array.from(vehicleSet.values()));

      const result = await batchRevaluate((prog) => setRevalProgress(prog));
      setLastRevalResult(result);
      await logEvent({ action: 'settings_updated', resourceType: 'valuation', details: { operation: 'batch_revaluation', success: result.success, errors: result.errors, skipped: result.skipped, total: result.total } });
      toast({ title: 'Re-valuation complete', description: `Re-valued ${result.success} records. ${result.skipped} skipped, ${result.errors} errors.` });
      invalidateAll();
      refetch();
    } catch (error) {
      toast({ title: 'Re-valuation failed', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    } finally {
      setIsRevaluating(false);
    }
  };

  const handleBatchStockImages = async () => {
    setIsGeneratingImages(true);
    setImageProgress({ processed: 0, total: 0, generated: 0, skipped: 0, errors: 0 });
    setLastImageResult(null);
    try {
      const result = await batchGenerateStockImages((prog) => setImageProgress(prog));
      setLastImageResult(result);
      toast({ title: 'Image generation complete', description: `Generated ${result.generated} images. ${result.skipped} skipped, ${result.errors} errors.` });
      invalidateAll();
    } catch (error) {
      toast({ title: 'Image generation failed', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
    } finally {
      setIsGeneratingImages(false);
    }
  };

  const handleRunAll = async () => {
    try {
      // Step 1: Refresh stats
      setRunAllStep('refreshing');
      await refetch();

      // Step 2: Run backfill
      setRunAllStep('backfill');
      await handleBulkRecalculate();

      // Step 3: Run batch re-valuation
      setRunAllStep('revaluation');
      await handleBatchRevaluate();

      // Step 4: Generate stock images
      setRunAllStep('images');
      await handleBatchStockImages();

      setRunAllStep('done');
      toast({ title: 'Full pipeline complete', description: 'All steps completed successfully.' });

      // Reset after a short delay
      setTimeout(() => setRunAllStep('idle'), 3000);
    } catch (error) {
      toast({ title: 'Pipeline failed', description: error instanceof Error ? error.message : 'Unknown error', variant: 'destructive' });
      setRunAllStep('idle');
    }
  };

  const progressPercent = progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0;
  const revalProgressPercent = revalProgress.total > 0 ? Math.round((revalProgress.processed / revalProgress.total) * 100) : 0;
  const imageProgressPercent = imageProgress.total > 0 ? Math.round((imageProgress.processed / imageProgress.total) * 100) : 0;

  const stepLabels: Record<RunAllStep, string> = {
    idle: '', refreshing: 'Refreshing stats...', backfill: 'Running backfill...', revaluation: 'Re-valuating...', images: 'Generating images...', done: 'Complete!'
  };

  return (
    <div className="space-y-6">
      {/* Run All Pipeline Card */}
      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="py-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <Play className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Run Full Pipeline</h3>
                <p className="text-sm text-muted-foreground">
                  Refresh stats → Backfill → Re-valuation → Stock images — all in sequence
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              {runAllStep !== 'idle' && runAllStep !== 'done' && (
                <Badge variant="secondary" className="animate-pulse">{stepLabels[runAllStep]}</Badge>
              )}
              {runAllStep === 'done' && (
                <Badge className="bg-primary/20 text-primary border-primary/30">
                  <CheckCircle2 className="h-3 w-3 mr-1" /> Done
                </Badge>
              )}
              <Button onClick={handleRunAll} disabled={isAnyRunning} size="lg" className="gap-2">
                {runAllStep !== 'idle' && runAllStep !== 'done' ? (
                  <><RefreshCw className="h-4 w-4 animate-spin" />Running...</>
                ) : (
                  <><Play className="h-4 w-4" />Run All Steps</>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg bg-muted/50 border">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <Database className="h-4 w-4" />
            <span className="text-xs font-medium">Total Valuations</span>
          </div>
          <p className="text-2xl font-bold">{stats?.total.toLocaleString() || '—'}</p>
        </div>
        <div className="p-4 rounded-lg bg-muted/50 border">
          <div className="flex items-center gap-2 text-muted-foreground mb-1">
            <BarChart3 className="h-4 w-4" />
            <span className="text-xs font-medium">With Factors</span>
          </div>
          <p className="text-2xl font-bold">{stats?.hasFactors.toLocaleString() || '—'}</p>
        </div>
        <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/20">
          <div className="flex items-center gap-2 text-destructive mb-1">
            <AlertTriangle className="h-4 w-4" />
            <span className="text-xs font-medium">Missing Currency</span>
          </div>
          <p className="text-2xl font-bold text-destructive">{stats?.missingCurrency.toLocaleString() || '—'}</p>
        </div>
        <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
          <div className="flex items-center gap-2 text-primary mb-1">
            <ImageIcon className="h-4 w-4" />
            <span className="text-xs font-medium">Missing Images</span>
          </div>
          <p className="text-2xl font-bold text-primary">{stats?.missingImages?.toLocaleString() || '—'}</p>
        </div>
      </div>

      {/* Compact action cards in a 2-column grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Currency Contribution Backfill - Compact */}
        <Card>
          <CardContent className="py-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Calculator className="h-4 w-4 text-primary" />
                <span className="font-medium text-sm">Currency Backfill</span>
                {stats?.missingCurrency ? (
                  <Badge variant="secondary" className="text-xs">{stats.missingCurrency} pending</Badge>
                ) : (
                  <Badge variant="outline" className="text-xs text-primary"><CheckCircle2 className="h-3 w-3 mr-1" />Up to date</Badge>
                )}
              </div>
              <Button size="sm" variant="outline" onClick={handleBulkRecalculate} disabled={isAnyRunning}>
                {isRecalculating ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Calculator className="h-3 w-3" />}
                <span className="ml-1.5">{isRecalculating ? 'Running...' : 'Run'}</span>
              </Button>
            </div>
            {isRecalculating && (
              <div className="space-y-1.5">
                <Progress value={progressPercent} className="h-1.5" />
                <p className="text-xs text-muted-foreground">{progress.processed}/{progress.total} — {progressPercent}%</p>
              </div>
            )}
            {lastResult && !isRecalculating && (
              <p className="text-xs text-muted-foreground">
                <CheckCircle2 className="h-3 w-3 inline mr-1" />
                Updated {lastResult.success.toLocaleString()}{lastResult.errors > 0 ? `, ${lastResult.errors} errors` : ''}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Stock Image Generation - Compact */}
        <Card>
          <CardContent className="py-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-primary" />
                <span className="font-medium text-sm">Stock Images</span>
                {stats?.missingImages ? (
                  <Badge variant="secondary" className="text-xs">{stats.missingImages} missing</Badge>
                ) : (
                  <Badge variant="outline" className="text-xs text-primary"><CheckCircle2 className="h-3 w-3 mr-1" />Complete</Badge>
                )}
              </div>
              <Button size="sm" variant="outline" onClick={handleBatchStockImages} disabled={isAnyRunning}>
                {isGeneratingImages ? <RefreshCw className="h-3 w-3 animate-spin" /> : <ImageIcon className="h-3 w-3" />}
                <span className="ml-1.5">{isGeneratingImages ? 'Running...' : 'Run'}</span>
              </Button>
            </div>
            {isGeneratingImages && (
              <div className="space-y-1.5">
                <Progress value={imageProgressPercent} className="h-1.5" />
                <p className="text-xs text-muted-foreground">{imageProgress.processed}/{imageProgress.total} — {imageProgress.generated} generated</p>
              </div>
            )}
            {lastImageResult && !isGeneratingImages && (
              <p className="text-xs text-muted-foreground">
                <CheckCircle2 className="h-3 w-3 inline mr-1" />
                Generated {lastImageResult.generated}{lastImageResult.errors > 0 ? `, ${lastImageResult.errors} errors` : ''}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Batch Re-valuation Card - Full width, detailed */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <TrendingUp className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Batch Re-valuation</CardTitle>
                <CardDescription>
                  Re-run all historical valuations with the latest engine formulas (v3.0)
                </CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading}>
                <RefreshCw className={`h-4 w-4 mr-1.5 ${isLoading ? 'animate-spin' : ''}`} />
                Refresh
              </Button>
              <Button onClick={handleBatchRevaluate} disabled={isAnyRunning || stats?.total === 0}>
                {isRevaluating ? (
                  <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Re-valuating...</>
                ) : (
                  <><TrendingUp className="h-4 w-4 mr-2" />Run Re-valuation</>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {isRevaluating && (
            <div className="space-y-3 p-4 rounded-lg bg-muted/30 border">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 animate-pulse text-primary" />
                  <span>Re-valuating records...</span>
                </div>
                <span className="font-medium">{revalProgress.processed} / {revalProgress.total}</span>
              </div>
              <Progress value={revalProgressPercent} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{revalProgressPercent}% complete — {revalProgress.updated} updated, {revalProgress.skipped} skipped</span>
                {revalProgress.errors > 0 && <span className="text-destructive">{revalProgress.errors} errors</span>}
              </div>
            </div>
          )}

          {lastRevalResult && !isRevaluating && (
            <div className="space-y-3">
              <Alert variant={lastRevalResult.errors > 0 ? 'destructive' : 'default'} className="border-primary/20">
                <CheckCircle2 className="h-4 w-4" />
                <AlertTitle>Re-valuation Complete</AlertTitle>
                <AlertDescription>
                  Re-valued {lastRevalResult.success.toLocaleString()} records
                  {lastRevalResult.skipped > 0 && `, ${lastRevalResult.skipped} skipped`}
                  {lastRevalResult.errors > 0 && `, ${lastRevalResult.errors} errors`}.
                  {lastRevalResult.details.length > 0 && (
                    <> Avg change: {(lastRevalResult.details.reduce((s, d) => s + d.change, 0) / lastRevalResult.details.length).toFixed(1)}%</>
                  )}
                </AlertDescription>
              </Alert>

              {lastRevalResult.details.length > 0 && (
                <div className="max-h-48 overflow-y-auto rounded-lg border">
                  <table className="w-full text-xs">
                    <thead className="bg-muted/50 sticky top-0">
                      <tr>
                        <th className="text-left p-2 font-medium">Record</th>
                        <th className="text-right p-2 font-medium">Old Price</th>
                        <th className="text-right p-2 font-medium">New Price</th>
                        <th className="text-right p-2 font-medium">Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lastRevalResult.details.slice(0, 50).map((d) => (
                        <tr key={d.id} className="border-t">
                          <td className="p-2 font-mono text-muted-foreground">{d.id.slice(0, 8)}…</td>
                          <td className="p-2 text-right">€{d.oldPrice.toLocaleString()}</td>
                          <td className="p-2 text-right font-medium">€{d.newPrice.toLocaleString()}</td>
                          <td className={`p-2 text-right font-medium ${d.change > 0 ? 'text-primary' : d.change < 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                            {d.change > 0 ? '+' : ''}{d.change}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {lastRevalResult.details.length > 50 && (
                    <p className="text-xs text-muted-foreground text-center py-2">
                      Showing 50 of {lastRevalResult.details.length} records
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {!isRevaluating && !lastRevalResult && (
            <p className="text-sm text-muted-foreground">
              <Badge variant="secondary" className="mr-2">{stats?.total || 0} records</Badge>
              will be re-valued with the latest engine (v3.0)
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

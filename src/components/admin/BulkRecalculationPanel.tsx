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
  ImageIcon
} from 'lucide-react';

interface RecalculationStats {
  total: number;
  needsUpdate: number;
  hasFactors: number;
  missingCurrency: number;
}

export function BulkRecalculationPanel() {
  const { toast } = useToast();
  const { logEvent } = useAuditLog();
  const queryClient = useQueryClient();
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [isRevaluating, setIsRevaluating] = useState(false);
  const [isGeneratingImages, setIsGeneratingImages] = useState(false);
  const [progress, setProgress] = useState({ processed: 0, total: 0, errors: 0 });
  const [revalProgress, setRevalProgress] = useState({ processed: 0, total: 0, errors: 0, updated: 0, skipped: 0 });
  const [imageProgress, setImageProgress] = useState({ processed: 0, total: 0, generated: 0, skipped: 0, errors: 0 });
  const [lastResult, setLastResult] = useState<{ success: number; errors: number; total: number } | null>(null);
  const [lastRevalResult, setLastRevalResult] = useState<{ success: number; errors: number; skipped: number; total: number; details: { id: string; oldPrice: number; newPrice: number; change: number }[] } | null>(null);
  const [lastImageResult, setLastImageResult] = useState<{ total: number; generated: number; skipped: number; errors: number } | null>(null);

  // Fetch stats about valuations needing recalculation
  const { data: stats, isLoading, refetch } = useQuery<RecalculationStats>({
    queryKey: ['valuation-recalc-stats'],
    queryFn: async () => {
      // Fetch ALL records using recursive batch fetching to bypass 1000-row limit
      const allRecords: { id: string; output_data: any }[] = [];
      const pageSize = 1000;
      let from = 0;
      while (true) {
        const { data: batch, error } = await supabase
          .from('valuation_logs')
          .select('id, output_data')
          .range(from, from + pageSize - 1);

        if (error) throw error;
        if (!batch || batch.length === 0) break;
        allRecords.push(...batch);
        if (batch.length < pageSize) break;
        from += pageSize;
      }

      const records = allRecords;

      let total = records?.length || 0;
      let hasFactors = 0;
      let missingCurrency = 0;

      records?.forEach(record => {
        const outputData = record.output_data as Record<string, unknown>;
        const factors = outputData?.factors as Array<{ currencyContribution?: number }> | undefined;
        
        if (factors && factors.length > 0) {
          hasFactors++;
          const needsCurrency = factors.some(f => 
            f.currencyContribution === undefined || f.currencyContribution === 0
          );
          if (needsCurrency) {
            missingCurrency++;
          }
        }
      });

      return {
        total,
        needsUpdate: missingCurrency,
        hasFactors,
        missingCurrency,
      };
    },
  });

  const handleBulkRecalculate = async () => {
    setIsRecalculating(true);
    setProgress({ processed: 0, total: 0, errors: 0 });
    setLastResult(null);

    try {
      const result = await batchRecalculateFactors((processed, total, errors) => {
        setProgress({ processed, total, errors });
      });

      setLastResult(result);
      
      await logEvent({
        action: 'settings_updated',
        resourceType: 'valuation',
        details: {
          operation: 'bulk_recalculation',
          success: result.success,
          errors: result.errors,
          total: result.total,
        },
      });

      toast({
        title: 'Bulk recalculation complete',
        description: `Updated ${result.success} valuations. ${result.errors} errors.`,
      });

      // Invalidate all valuation-related caches to reflect recalculated values
      queryClient.invalidateQueries({ queryKey: ['valuation_logs'] });
      queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });
      queryClient.invalidateQueries({ queryKey: ['valuation-history'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-valuations'] });
      
      refetch();
    } catch (error) {
      console.error('Bulk recalculation failed:', error);
      toast({
        title: 'Recalculation failed',
        description: error instanceof Error ? error.message : 'Unknown error occurred',
        variant: 'destructive',
      });
    } finally {
      setIsRecalculating(false);
    }
  };

  const handleBatchRevaluate = async () => {
    setIsRevaluating(true);
    setRevalProgress({ processed: 0, total: 0, errors: 0, updated: 0, skipped: 0 });
    setLastRevalResult(null);

    try {
      // Preload all baseline prices - fetch ALL unique make/model combos using batch fetching
      const allInputData: { input_data: any }[] = [];
      let preloadFrom = 0;
      while (true) {
        const { data: batch } = await supabase
          .from('valuation_logs')
          .select('input_data')
          .range(preloadFrom, preloadFrom + 999);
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

      const result = await batchRevaluate((prog) => {
        setRevalProgress(prog);
      });

      setLastRevalResult(result);

      await logEvent({
        action: 'settings_updated',
        resourceType: 'valuation',
        details: {
          operation: 'batch_revaluation',
          success: result.success,
          errors: result.errors,
          skipped: result.skipped,
          total: result.total,
          avgChange: result.details.length > 0
            ? Math.round(result.details.reduce((s, d) => s + Math.abs(d.change), 0) / result.details.length * 10) / 10
            : 0,
        },
      });

      toast({
        title: 'Batch re-valuation complete',
        description: `Re-valued ${result.success} records. ${result.skipped} skipped, ${result.errors} errors.`,
      });

      queryClient.invalidateQueries({ queryKey: ['valuation_logs'] });
      queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });
      queryClient.invalidateQueries({ queryKey: ['valuation-history'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-valuations'] });
      refetch();
    } catch (error) {
      console.error('Batch re-valuation failed:', error);
      toast({
        title: 'Re-valuation failed',
        description: error instanceof Error ? error.message : 'Unknown error occurred',
        variant: 'destructive',
      });
    } finally {
      setIsRevaluating(false);
    }
  };

  const handleBatchStockImages = async () => {
    setIsGeneratingImages(true);
    setImageProgress({ processed: 0, total: 0, generated: 0, skipped: 0, errors: 0 });
    setLastImageResult(null);

    try {
      const result = await batchGenerateStockImages((prog) => {
        setImageProgress(prog);
      });

      setLastImageResult(result);

      toast({
        title: 'Stock image generation complete',
        description: `Generated ${result.generated} images. ${result.skipped} skipped, ${result.errors} errors.`,
      });

      queryClient.invalidateQueries({ queryKey: ['valuation_logs'] });
      queryClient.invalidateQueries({ queryKey: ['valuation-detail'] });
    } catch (error) {
      console.error('Stock image generation failed:', error);
      toast({
        title: 'Image generation failed',
        description: error instanceof Error ? error.message : 'Unknown error',
        variant: 'destructive',
      });
    } finally {
      setIsGeneratingImages(false);
    }
  };

  const progressPercent = progress.total > 0 
    ? Math.round((progress.processed / progress.total) * 100) 
    : 0;

  const revalProgressPercent = revalProgress.total > 0
    ? Math.round((revalProgress.processed / revalProgress.total) * 100)
    : 0;

  const imageProgressPercent = imageProgress.total > 0
    ? Math.round((imageProgress.processed / imageProgress.total) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Currency Contribution Backfill Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Calculator className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">Currency Contribution Backfill</CardTitle>
                <CardDescription>
                  Backfill missing currency contribution metadata on historical records
                </CardDescription>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh Stats
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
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
              <p className="text-2xl font-bold text-destructive">
                {stats?.missingCurrency.toLocaleString() || '—'}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
              <div className="flex items-center gap-2 text-primary mb-1">
                <Zap className="h-4 w-4" />
                <span className="text-xs font-medium">Up to Date</span>
              </div>
              <p className="text-2xl font-bold text-primary">
                {stats ? (stats.hasFactors - stats.missingCurrency).toLocaleString() : '—'}
              </p>
            </div>
          </div>

          {isRecalculating && (
            <div className="space-y-3 p-4 rounded-lg bg-muted/30 border">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 animate-pulse text-primary" />
                  <span>Processing valuations...</span>
                </div>
                <span className="font-medium">{progress.processed} / {progress.total}</span>
              </div>
              <Progress value={progressPercent} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{progressPercent}% complete</span>
                {progress.errors > 0 && <span className="text-destructive">{progress.errors} errors</span>}
              </div>
            </div>
          )}

          {lastResult && !isRecalculating && (
            <Alert variant={lastResult.errors > 0 ? 'destructive' : 'default'} className="border-primary/20">
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Recalculation Complete</AlertTitle>
              <AlertDescription>
                Successfully updated {lastResult.success.toLocaleString()} valuations
                {lastResult.errors > 0 && ` with ${lastResult.errors} errors`}.
              </AlertDescription>
            </Alert>
          )}

          <div className="flex items-center justify-between pt-4 border-t">
            <div className="text-sm text-muted-foreground">
              {stats?.needsUpdate === 0 ? (
                <span className="flex items-center gap-2 text-primary">
                  <CheckCircle2 className="h-4 w-4" />
                  All valuations are up to date
                </span>
              ) : (
                <span>
                  <Badge variant="secondary" className="mr-2">{stats?.needsUpdate || 0} records</Badge>
                  need currency contribution updates
                </span>
              )}
            </div>
            <Button onClick={handleBulkRecalculate} disabled={isRecalculating || stats?.total === 0}>
              {isRecalculating ? (
                <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Processing...</>
              ) : (
                <><Calculator className="h-4 w-4 mr-2" />Run Backfill</>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Batch Re-valuation Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <TrendingUp className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Batch Re-valuation</CardTitle>
              <CardDescription>
                Re-run all historical valuations with the latest engine formulas and save updated prices
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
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
                  Re-valued {lastRevalResult.success.toLocaleString()} records, 
                  {lastRevalResult.skipped > 0 && ` ${lastRevalResult.skipped} skipped,`}
                  {lastRevalResult.errors > 0 && ` ${lastRevalResult.errors} errors.`}
                  {lastRevalResult.details.length > 0 && (
                    <> Avg price change: {(lastRevalResult.details.reduce((s, d) => s + d.change, 0) / lastRevalResult.details.length).toFixed(1)}%</>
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

          <div className="flex items-center justify-between pt-4 border-t">
            <div className="text-sm text-muted-foreground">
              <Badge variant="secondary" className="mr-2">{stats?.total || 0} records</Badge>
              will be re-valued with the latest engine (v3.0)
            </div>
            <Button
              onClick={handleBatchRevaluate}
              disabled={isRevaluating || isRecalculating || stats?.total === 0}
              variant="default"
            >
              {isRevaluating ? (
                <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Re-valuating...</>
              ) : (
                <><TrendingUp className="h-4 w-4 mr-2" />Run Batch Re-valuation</>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Stock Image Generation Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <ImageIcon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Stock Image Generation</CardTitle>
              <CardDescription>
                Generate AI stock images for valuations without a real scraped or uploaded image
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {isGeneratingImages && (
            <div className="space-y-3 p-4 rounded-lg bg-muted/30 border">
              <div className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 animate-pulse text-primary" />
                  <span>Generating stock images...</span>
                </div>
                <span className="font-medium">{imageProgress.processed} / {imageProgress.total}</span>
              </div>
              <Progress value={imageProgressPercent} className="h-2" />
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{imageProgressPercent}% complete — {imageProgress.generated} generated, {imageProgress.skipped} skipped</span>
                {imageProgress.errors > 0 && <span className="text-destructive">{imageProgress.errors} errors</span>}
              </div>
            </div>
          )}

          {lastImageResult && !isGeneratingImages && (
            <Alert variant={lastImageResult.errors > 0 ? 'destructive' : 'default'} className="border-primary/20">
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Image Generation Complete</AlertTitle>
              <AlertDescription>
                Generated {lastImageResult.generated} stock images.
                {lastImageResult.skipped > 0 && ` ${lastImageResult.skipped} skipped (already have images).`}
                {lastImageResult.errors > 0 && ` ${lastImageResult.errors} errors.`}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex items-center justify-between pt-4 border-t">
            <div className="text-sm text-muted-foreground">
              Generates AI stock photos for records without real images. Real images are never overwritten.
            </div>
            <Button
              onClick={handleBatchStockImages}
              disabled={isGeneratingImages || isRevaluating || isRecalculating}
              variant="default"
            >
              {isGeneratingImages ? (
                <><RefreshCw className="h-4 w-4 mr-2 animate-spin" />Generating...</>
              ) : (
                <><ImageIcon className="h-4 w-4 mr-2" />Generate Stock Images</>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

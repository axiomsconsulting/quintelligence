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
import { 
  RefreshCw, 
  Calculator, 
  CheckCircle2, 
  AlertTriangle,
  Database,
  Zap,
  Clock,
  BarChart3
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
  const [progress, setProgress] = useState({ processed: 0, total: 0, errors: 0 });
  const [lastResult, setLastResult] = useState<{ success: number; errors: number; total: number } | null>(null);

  // Fetch stats about valuations needing recalculation
  const { data: stats, isLoading, refetch } = useQuery<RecalculationStats>({
    queryKey: ['valuation-recalc-stats'],
    queryFn: async () => {
      const { data: records, error } = await supabase
        .from('valuation_logs')
        .select('id, output_data');

      if (error) throw error;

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

  const progressPercent = progress.total > 0 
    ? Math.round((progress.processed / progress.total) * 100) 
    : 0;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Calculator className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Bulk Recalculation</CardTitle>
              <CardDescription>
                Re-process all valuations with the latest calculator logic
              </CardDescription>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isLoading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh Stats
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Stats Grid */}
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
          
          <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 mb-1">
              <AlertTriangle className="h-4 w-4" />
              <span className="text-xs font-medium">Missing Currency</span>
            </div>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">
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

        {/* Progress Section */}
        {isRecalculating && (
          <div className="space-y-3 p-4 rounded-lg bg-muted/30 border">
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 animate-pulse text-primary" />
                <span>Processing valuations...</span>
              </div>
              <span className="font-medium">
                {progress.processed} / {progress.total}
              </span>
            </div>
            <Progress value={progressPercent} className="h-2" />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{progressPercent}% complete</span>
              {progress.errors > 0 && (
                <span className="text-destructive">{progress.errors} errors</span>
              )}
            </div>
          </div>
        )}

        {/* Last Result */}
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

        {/* Action Section */}
        <div className="flex items-center justify-between pt-4 border-t">
          <div className="text-sm text-muted-foreground">
            {stats?.needsUpdate === 0 ? (
              <span className="flex items-center gap-2 text-green-600 dark:text-green-400">
                <CheckCircle2 className="h-4 w-4" />
                All valuations are up to date
              </span>
            ) : (
              <span>
                <Badge variant="secondary" className="mr-2">
                  {stats?.needsUpdate || 0} records
                </Badge>
                need currency contribution updates
              </span>
            )}
          </div>
          <Button
            onClick={handleBulkRecalculate}
            disabled={isRecalculating || stats?.total === 0}
          >
            {isRecalculating ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Calculator className="h-4 w-4 mr-2" />
                Run Bulk Recalculation
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

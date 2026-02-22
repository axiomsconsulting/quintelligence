import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import Papa from 'papaparse';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Trash2,
  Download,
  AlertTriangle,
  Database,
  Brain,
  Shield,
  Loader2,
  FileDown,
  History,
  CheckCircle2,
  RefreshCw,
  BarChart3,
  FileText,
  Bus
} from 'lucide-react';
import { useRolePermissions } from '@/hooks/useRolePermissions';

interface DataCounts {
  buses: number;
  auctionHistory: number;
  trainingData: number;
  valuationLogs: number;
  comparables: number;
  modelVersions: number;
  scheduledReports: number;
  msrpRecords: number;
}

type FlushType = 'historical' | 'training' | 'comparables' | 'models' | 'reports' | 'msrp' | 'all';

export function DataManagement() {
  const queryClient = useQueryClient();
  const [flushDialogOpen, setFlushDialogOpen] = useState(false);
  const [flushType, setFlushType] = useState<FlushType | null>(null);
  const [confirmationText, setConfirmationText] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const { canPerformDestructiveActions } = useRolePermissions();

  // Fetch data counts
  const { data: counts, isLoading: countsLoading } = useQuery({
    queryKey: ['data-counts'],
    queryFn: async (): Promise<DataCounts> => {
      const [buses, auctionHistory, trainingData, valuationLogs, comparables, modelVersions, scheduledReports, msrpRecords] = await Promise.all([
        supabase.from('buses').select('id', { count: 'exact', head: true }),
        supabase.from('auction_history').select('id', { count: 'exact', head: true }),
        supabase.from('training_data').select('id', { count: 'exact', head: true }),
        supabase.from('valuation_logs').select('id', { count: 'exact', head: true }),
        supabase.from('scraped_comparables').select('id', { count: 'exact', head: true }),
        supabase.from('model_versions').select('id', { count: 'exact', head: true }),
        supabase.from('scheduled_reports').select('id', { count: 'exact', head: true }),
        supabase.from('original_selling_prices').select('id', { count: 'exact', head: true }),
      ]);
      return {
        buses: buses.count || 0,
        auctionHistory: auctionHistory.count || 0,
        trainingData: trainingData.count || 0,
        valuationLogs: valuationLogs.count || 0,
        comparables: comparables.count || 0,
        modelVersions: modelVersions.count || 0,
        scheduledReports: scheduledReports.count || 0,
        msrpRecords: msrpRecords.count || 0,
      };
    }
  });

  const flushMutation = useMutation({
    mutationFn: async (type: FlushType) => {
      if (type === 'historical') {
        await supabase.from('valuation_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('auction_history').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('buses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      } else if (type === 'training') {
        await supabase.from('training_data').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      } else if (type === 'comparables') {
        await supabase.from('scraped_comparables').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      } else if (type === 'models') {
        await supabase.from('model_versions').delete().eq('is_active', false);
      } else if (type === 'reports') {
        await supabase.from('scheduled_reports').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      } else if (type === 'msrp') {
        await supabase.from('original_selling_prices').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      } else if (type === 'all') {
        await supabase.from('valuation_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('training_data').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('auction_history').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('buses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('scraped_comparables').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('model_versions').delete().eq('is_active', false);
        await supabase.from('scheduled_reports').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['data-counts'] });
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      queryClient.invalidateQueries({ queryKey: ['training-data'] });
      queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
      queryClient.invalidateQueries({ queryKey: ['model-versions'] });
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      queryClient.invalidateQueries({ queryKey: ['msrp-coverage'] });
      const typeLabels: Record<FlushType, string> = {
        historical: 'Historical',
        training: 'Training',
        comparables: 'Comparables',
        models: 'Inactive model versions',
        reports: 'Scheduled reports',
        msrp: 'MSRP',
        all: 'All',
      };
      toast.success(`${typeLabels[flushType!]} data cleared successfully`);
      setFlushDialogOpen(false);
      setConfirmationText('');
      setFlushType(null);
    },
    onError: (error) => {
      console.error('Flush error:', error);
      toast.error('Failed to clear data. Check permissions.');
    }
  });

  const handleExport = async (type: 'historical' | 'training' | 'msrp' | 'comparables') => {
    setIsExporting(true);
    try {
      let data: any[] = [];
      let filename = '';

      if (type === 'historical') {
        const allBuses: any[] = [];
        let from = 0;
        const batchSize = 1000;
        while (true) {
          const { data: rows } = await supabase
            .from('buses')
            .select('*')
            .range(from, from + batchSize - 1);
          if (!rows || rows.length === 0) break;
          allBuses.push(...rows);
          if (rows.length < batchSize) break;
          from += batchSize;
        }
        
        data = allBuses.map(bus => {
          const { image_url, user_id, ...rest } = bus;
          return rest;
        });
        filename = `historical-data-export-${new Date().toISOString().split('T')[0]}.csv`;
      } else if (type === 'msrp') {
        const allRows: any[] = [];
        let from = 0;
        const batchSize = 1000;
        while (true) {
          const { data: rows } = await supabase
            .from('original_selling_prices')
            .select('*')
            .range(from, from + batchSize - 1);
          if (!rows || rows.length === 0) break;
          allRows.push(...rows);
          if (rows.length < batchSize) break;
          from += batchSize;
        }
        data = allRows.map(row => {
          const { image_url, ...rest } = row;
          return rest;
        });
        filename = `msrp-data-export-${new Date().toISOString().split('T')[0]}.csv`;
      } else if (type === 'comparables') {
        const allRows: any[] = [];
        let from = 0;
        const batchSize = 1000;
        while (true) {
          const { data: rows } = await supabase
            .from('scraped_comparables')
            .select('*')
            .range(from, from + batchSize - 1);
          if (!rows || rows.length === 0) break;
          allRows.push(...rows);
          if (rows.length < batchSize) break;
          from += batchSize;
        }
        data = allRows.map(row => {
          const { image_url, ...rest } = row;
          return rest;
        });
        filename = `scraped-comparables-export-${new Date().toISOString().split('T')[0]}.csv`;
      } else {
        const { data: training } = await supabase
          .from('training_data')
          .select('*');
        
        data = training || [];
        filename = `training-data-export-${new Date().toISOString().split('T')[0]}.csv`;
      }

      if (data.length === 0) {
        toast.error('No data to export');
        return;
      }

      const csv = Papa.unparse(data);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success(`Exported ${data.length} records to ${filename}`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export data');
    } finally {
      setIsExporting(false);
    }
  };

  const openFlushDialog = (type: FlushType) => {
    setFlushType(type);
    setConfirmationText('');
    setFlushDialogOpen(true);
  };

  const getExpectedConfirmation = (type: FlushType | null): string => {
    const confirmations: Record<FlushType, string> = {
      historical: 'DELETE HISTORICAL',
      training: 'DELETE TRAINING',
      comparables: 'DELETE COMPARABLES',
      models: 'DELETE MODELS',
      reports: 'DELETE REPORTS',
      msrp: 'DELETE MSRP',
      all: 'DELETE ALL DATA',
    };
    return type ? confirmations[type] : '';
  };

  const expectedConfirmation = getExpectedConfirmation(flushType);
  const canConfirmFlush = confirmationText === expectedConfirmation;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="w-5 h-5" />
            Data Management
          </CardTitle>
          <CardDescription>
            Export or clear data from the system. Use with caution - deletions are permanent.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Current Data Counts */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-4">
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.buses || 0}</p>
              <p className="text-sm text-muted-foreground">Buses</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.auctionHistory || 0}</p>
              <p className="text-sm text-muted-foreground">Auction Records</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.trainingData || 0}</p>
              <p className="text-sm text-muted-foreground">Training Data</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.valuationLogs || 0}</p>
              <p className="text-sm text-muted-foreground">Valuations</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.comparables || 0}</p>
              <p className="text-sm text-muted-foreground">Comparables</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.modelVersions || 0}</p>
              <p className="text-sm text-muted-foreground">Model Versions</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.scheduledReports || 0}</p>
              <p className="text-sm text-muted-foreground">Reports</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.msrpRecords || 0}</p>
              <p className="text-sm text-muted-foreground">MSRP Records</p>
            </div>
          </div>

          <Separator />

          {/* Historical Data Section */}
          <div className="p-4 border rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-blue-500" />
                <div>
                  <h4 className="font-medium">Historical Auction Data</h4>
                  <p className="text-sm text-muted-foreground">Buses, auction history, and valuation logs</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleExport('historical')}
                  disabled={isExporting || !counts?.buses}
                >
                  {isExporting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileDown className="w-4 h-4 mr-1" />}
                  Export
                </Button>
                {canPerformDestructiveActions && (
                  <Button 
                    variant="destructive" 
                    size="sm"
                    onClick={() => openFlushDialog('historical')}
                    disabled={!counts?.buses}
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    Clear All
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Training Data Section */}
          <div className="p-4 border rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Brain className="w-5 h-5 text-purple-500" />
                <div>
                  <h4 className="font-medium">ML Training Data</h4>
                  <p className="text-sm text-muted-foreground">Feedback and training records for model improvement</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleExport('training')}
                  disabled={isExporting || !counts?.trainingData}
                >
                  {isExporting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileDown className="w-4 h-4 mr-1" />}
                  Export
                </Button>
                {canPerformDestructiveActions && (
                  <Button 
                    variant="destructive" 
                    size="sm"
                    onClick={() => openFlushDialog('training')}
                    disabled={!counts?.trainingData}
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    Clear All
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Comparables Section */}
          <div className="p-4 border rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-green-500" />
                <div>
                  <h4 className="font-medium">Scraped Comparables</h4>
                  <p className="text-sm text-muted-foreground">Bus listings scraped from external sources</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleExport('comparables' as any)}
                  disabled={isExporting || !counts?.comparables}
                >
                  {isExporting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileDown className="w-4 h-4 mr-1" />}
                  Export
                </Button>
                {canPerformDestructiveActions && (
                  <Button 
                    variant="destructive" 
                    size="sm"
                    onClick={() => openFlushDialog('comparables')}
                    disabled={!counts?.comparables}
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    Clear All ({counts?.comparables || 0})
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Model Versions Section */}
          <div className="p-4 border rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-orange-500" />
                <div>
                  <h4 className="font-medium">Model Versions</h4>
                  <p className="text-sm text-muted-foreground">Inactive ML model versions (active models are preserved)</p>
                </div>
              </div>
              {canPerformDestructiveActions && (
                <Button 
                  variant="destructive" 
                  size="sm"
                  onClick={() => openFlushDialog('models')}
                  disabled={!counts?.modelVersions || counts?.modelVersions <= 1}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Clear Inactive
                </Button>
              )}
            </div>
          </div>

          {/* Scheduled Reports Section */}
          <div className="p-4 border rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-5 h-5 text-cyan-500" />
                <div>
                  <h4 className="font-medium">Scheduled Reports</h4>
                  <p className="text-sm text-muted-foreground">All scheduled email report configurations</p>
                </div>
              </div>
              {canPerformDestructiveActions && (
                <Button 
                  variant="destructive" 
                  size="sm"
                  onClick={() => openFlushDialog('reports')}
                  disabled={!counts?.scheduledReports}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Clear All ({counts?.scheduledReports || 0})
                </Button>
              )}
            </div>
          </div>

          {/* MSRP Reference Data Section */}
          <div className="p-4 border rounded-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-amber-500" />
                <div>
                  <h4 className="font-medium">MSRP Reference Data</h4>
                  <p className="text-sm text-muted-foreground">Manufacturer suggested retail prices used as valuation anchors</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => handleExport('msrp')}
                  disabled={isExporting || !counts?.msrpRecords}
                >
                  {isExporting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <FileDown className="w-4 h-4 mr-1" />}
                  Export
                </Button>
                {canPerformDestructiveActions && (
                  <Button 
                    variant="destructive" 
                    size="sm"
                    onClick={() => openFlushDialog('msrp')}
                    disabled={!counts?.msrpRecords}
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    Clear All ({counts?.msrpRecords || 0})
                  </Button>
                )}
              </div>
            </div>
          </div>

          {canPerformDestructiveActions && (
            <>
              <Separator />
              <div className="p-4 border border-destructive/50 rounded-lg bg-destructive/5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-destructive" />
                    <div>
                      <h4 className="font-medium text-destructive">Global Reset</h4>
                      <p className="text-sm text-muted-foreground">Delete all data from the system (except active model)</p>
                    </div>
                  </div>
                  <Button 
                    variant="destructive" 
                    size="sm"
                    onClick={() => openFlushDialog('all')}
                  >
                    <Trash2 className="w-4 h-4 mr-1" />
                    Reset Everything
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Confirmation Dialog */}
      <Dialog open={flushDialogOpen} onOpenChange={setFlushDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" />
              Confirm Data Deletion
            </DialogTitle>
            <DialogDescription>
              This action is permanent and cannot be undone.
            </DialogDescription>
          </DialogHeader>
          
          <Alert variant="destructive">
            <Shield className="w-4 h-4" />
            <AlertTitle>Critical Warning</AlertTitle>
            <AlertDescription>
              {flushType === 'all' && `All data will be deleted: ${counts?.buses || 0} buses, ${counts?.trainingData || 0} training records, ${counts?.comparables || 0} comparables, and ${counts?.scheduledReports || 0} scheduled reports.`}
              {flushType === 'historical' && `${counts?.buses || 0} buses, ${counts?.auctionHistory || 0} auction records, and ${counts?.valuationLogs || 0} valuations will be deleted.`}
              {flushType === 'training' && `${counts?.trainingData || 0} training records will be deleted.`}
              {flushType === 'comparables' && `${counts?.comparables || 0} comparables will be deleted.`}
              {flushType === 'models' && `All inactive model versions will be deleted. The active model will be preserved.`}
              {flushType === 'reports' && `${counts?.scheduledReports || 0} scheduled reports will be deleted.`}
              {flushType === 'msrp' && `${counts?.msrpRecords || 0} MSRP reference records will be deleted. This will affect all future valuations.`}
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label>Type <span className="font-mono text-destructive">{expectedConfirmation}</span> to confirm:</Label>
            <Input
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              placeholder={expectedConfirmation}
              className={canConfirmFlush ? 'border-destructive' : ''}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setFlushDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => flushType && flushMutation.mutate(flushType)}
              disabled={!canConfirmFlush || flushMutation.isPending}
            >
              {flushMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4 mr-1" />
              )}
              Delete Permanently
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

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
  CheckCircle2
} from 'lucide-react';

interface DataCounts {
  buses: number;
  auctionHistory: number;
  trainingData: number;
  valuationLogs: number;
}

export function DataManagement() {
  const queryClient = useQueryClient();
  const [flushDialogOpen, setFlushDialogOpen] = useState(false);
  const [flushType, setFlushType] = useState<'historical' | 'training' | null>(null);
  const [confirmationText, setConfirmationText] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  // Fetch data counts
  const { data: counts, isLoading: countsLoading } = useQuery({
    queryKey: ['data-counts'],
    queryFn: async (): Promise<DataCounts> => {
      const [buses, auctionHistory, trainingData, valuationLogs] = await Promise.all([
        supabase.from('buses').select('id', { count: 'exact', head: true }),
        supabase.from('auction_history').select('id', { count: 'exact', head: true }),
        supabase.from('training_data').select('id', { count: 'exact', head: true }),
        supabase.from('valuation_logs').select('id', { count: 'exact', head: true }),
      ]);
      return {
        buses: buses.count || 0,
        auctionHistory: auctionHistory.count || 0,
        trainingData: trainingData.count || 0,
        valuationLogs: valuationLogs.count || 0,
      };
    }
  });

  const flushMutation = useMutation({
    mutationFn: async (type: 'historical' | 'training') => {
      if (type === 'historical') {
        // Delete in order due to foreign keys
        await supabase.from('valuation_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('auction_history').delete().neq('id', '00000000-0000-0000-0000-000000000000');
        await supabase.from('buses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      } else {
        await supabase.from('training_data').delete().neq('id', '00000000-0000-0000-0000-000000000000');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['data-counts'] });
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      queryClient.invalidateQueries({ queryKey: ['training-data'] });
      queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });
      toast.success(`${flushType === 'historical' ? 'Historical' : 'Training'} data cleared successfully`);
      setFlushDialogOpen(false);
      setConfirmationText('');
      setFlushType(null);
    },
    onError: (error) => {
      console.error('Flush error:', error);
      toast.error('Failed to clear data. Check permissions.');
    }
  });

  const handleExport = async (type: 'historical' | 'training') => {
    setIsExporting(true);
    try {
      let data: any[] = [];
      let filename = '';

      if (type === 'historical') {
        const { data: buses } = await supabase
          .from('buses')
          .select('*, auction_history(*)');
        
        data = (buses || []).map(bus => ({
          id: bus.id,
          make: bus.make,
          model: bus.model,
          year: bus.year,
          mileage: bus.mileage,
          vin: bus.vin,
          euro_norm: bus.euro_norm,
          height: bus.height,
          kw: bus.kw,
          scrap_flg: bus.scrap_flg,
          brand: bus.brand,
          condition_rating: bus.condition_rating,
          service_history_type: bus.service_history_type,
          status: bus.status,
          created_at: bus.created_at,
        }));
        filename = `historical-data-export-${new Date().toISOString().split('T')[0]}.csv`;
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

  const openFlushDialog = (type: 'historical' | 'training') => {
    setFlushType(type);
    setConfirmationText('');
    setFlushDialogOpen(true);
  };

  const expectedConfirmation = flushType === 'historical' ? 'DELETE HISTORICAL' : 'DELETE TRAINING';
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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
              <p className="text-sm text-muted-foreground">Training Records</p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50 text-center">
              <p className="text-2xl font-bold">{countsLoading ? '...' : counts?.valuationLogs || 0}</p>
              <p className="text-sm text-muted-foreground">Valuations</p>
            </div>
          </div>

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
                <Button 
                  variant="destructive" 
                  size="sm"
                  onClick={() => openFlushDialog('historical')}
                  disabled={!counts?.buses}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Clear All
                </Button>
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
                <Button 
                  variant="destructive" 
                  size="sm"
                  onClick={() => openFlushDialog('training')}
                  disabled={!counts?.trainingData}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Clear All
                </Button>
              </div>
            </div>
          </div>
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
              This action is permanent and cannot be undone. All {flushType === 'historical' ? 'buses, auction history, and valuation logs' : 'training data records'} will be permanently deleted.
            </DialogDescription>
          </DialogHeader>
          
          <Alert variant="destructive">
            <Shield className="w-4 h-4" />
            <AlertTitle>Critical Warning</AlertTitle>
            <AlertDescription>
              You are about to delete {flushType === 'historical' ? 
                `${counts?.buses || 0} buses, ${counts?.auctionHistory || 0} auction records, and ${counts?.valuationLogs || 0} valuations` : 
                `${counts?.trainingData || 0} training records`
              }. Export your data first if you need a backup.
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

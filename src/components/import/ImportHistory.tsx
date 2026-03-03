import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { format } from 'date-fns';
import {
  History, RotateCcw, FileSpreadsheet, CheckCircle2, XCircle, AlertTriangle,
  Loader2, Eye, Database, Brain, Clock,
} from 'lucide-react';
import { usePagination } from '@/hooks/usePagination';
import { PaginationControls } from '@/components/ui/PaginationControls';

interface ImportHistoryRecord {
  id: string;
  user_id: string;
  import_type: 'historical' | 'training';
  file_name: string | null;
  total_rows: number;
  success_count: number;
  error_count: number;
  skipped_count: number;
  duration_seconds: number | null;
  status: 'completed' | 'partial' | 'reverted' | 'failed';
  imported_record_ids: { id: string; type: string }[];
  error_details: { row: number; error: string }[];
  created_at: string;
  reverted_at: string | null;
}

export function ImportHistory() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [selectedImport, setSelectedImport] = useState<ImportHistoryRecord | null>(null);
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const [confirmRevertOpen, setConfirmRevertOpen] = useState(false);
  const [importToRevert, setImportToRevert] = useState<ImportHistoryRecord | null>(null);

  const { data: history, isLoading } = useQuery({
    queryKey: ['import-history'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('import_history' as any)
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      
      return (data || []).map((record: any) => ({
        ...record,
        imported_record_ids: typeof record.imported_record_ids === 'string' 
          ? JSON.parse(record.imported_record_ids) 
          : record.imported_record_ids || [],
        error_details: typeof record.error_details === 'string'
          ? JSON.parse(record.error_details)
          : record.error_details || [],
      })) as ImportHistoryRecord[];
    },
    enabled: !!user,
  });

  const pagination = usePagination({ items: history || [], pageSize: 8 });

  const handleRevert = async (importRecord: ImportHistoryRecord) => {
    setImportToRevert(importRecord);
    setConfirmRevertOpen(true);
  };

  const confirmRevert = async () => {
    if (!importToRevert) return;

    setRevertingId(importToRevert.id);
    setConfirmRevertOpen(false);

    try {
      const records = importToRevert.imported_record_ids || [];
      
      const busIds = records.filter(r => r.type === 'bus').map(r => r.id);
      const trainingIds = records.filter(r => r.type === 'training').map(r => r.id);
      const valuationIds = records.filter(r => r.type === 'valuation').map(r => r.id);
      const auctionIds = records.filter(r => r.type === 'auction').map(r => r.id);

      if (valuationIds.length > 0) {
        await supabase.from('valuation_logs').delete().in('id', valuationIds);
      }
      if (auctionIds.length > 0) {
        await supabase.from('auction_history').delete().in('id', auctionIds);
      }
      if (trainingIds.length > 0) {
        await supabase.from('training_data').delete().in('id', trainingIds);
      }
      if (busIds.length > 0) {
        await supabase.from('buses').delete().in('id', busIds);
      }

      await supabase
        .from('import_history' as any)
        .update({ status: 'reverted', reverted_at: new Date().toISOString() } as any)
        .eq('id', importToRevert.id);

      queryClient.invalidateQueries({ queryKey: ['import-history'] });
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      queryClient.invalidateQueries({ queryKey: ['training-data'] });
      queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });

      toast.success(`Reverted ${records.length} records from import`);
    } catch (error) {
      console.error('Revert error:', error);
      toast.error('Failed to revert import');
    } finally {
      setRevertingId(null);
      setImportToRevert(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Completed</Badge>;
      case 'partial':
        return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20">Partial</Badge>;
      case 'reverted':
        return <Badge className="bg-muted text-muted-foreground">Reverted</Badge>;
      case 'failed':
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return '-';
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="w-5 h-5" />
            Import History
          </CardTitle>
          <CardDescription>
            View and manage past data imports. You can revert imports that haven't been modified.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!history || history.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <FileSpreadsheet className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No import history yet</p>
              <p className="text-sm">Import data to see history here</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>File</TableHead>
                    <TableHead className="text-right">Records</TableHead>
                    <TableHead className="text-right">Duration</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagination.paginatedItems.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-mono text-sm">
                        {format(new Date(record.created_at), 'MMM d, HH:mm')}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {record.import_type === 'historical' ? (
                            <Database className="w-4 h-4 text-primary" />
                          ) : (
                            <Brain className="w-4 h-4 text-purple-500" />
                          )}
                          <span className="capitalize">{record.import_type}</span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[150px] truncate" title={record.file_name || '-'}>
                        {record.file_name || '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-emerald-600">{record.success_count}</span>
                          {record.error_count > 0 && (
                            <span className="text-destructive">/{record.error_count}</span>
                          )}
                          {record.skipped_count > 0 && (
                            <span className="text-muted-foreground">/{record.skipped_count}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-mono text-sm">
                        {formatDuration(record.duration_seconds)}
                      </TableCell>
                      <TableCell>{getStatusBadge(record.status)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => setSelectedImport(record)}>
                            <Eye className="w-4 h-4" />
                          </Button>
                          {record.status !== 'reverted' && (
                            <Button variant="ghost" size="icon" onClick={() => handleRevert(record)} disabled={revertingId === record.id}>
                              {revertingId === record.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <RotateCcw className="w-4 h-4" />
                              )}
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <PaginationControls
                currentPage={pagination.currentPage}
                totalPages={pagination.totalPages}
                totalItems={history.length || 0}
                startIndex={pagination.startIndex}
                endIndex={pagination.endIndex}
                onFirst={pagination.goFirst}
                onPrev={pagination.goPrev}
                onNext={pagination.goNext}
                onLast={pagination.goLast}
                onGoToPage={pagination.setCurrentPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Import Details Dialog */}
      <Dialog open={!!selectedImport} onOpenChange={() => setSelectedImport(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Import Details</DialogTitle>
            <DialogDescription>
              {selectedImport?.file_name || 'Import'} - {selectedImport && format(new Date(selectedImport.created_at), 'PPpp')}
            </DialogDescription>
          </DialogHeader>
          
          {selectedImport && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 rounded-lg bg-muted/50">
                  <p className="text-sm text-muted-foreground">Import Type</p>
                  <p className="font-medium capitalize">{selectedImport.import_type}</p>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <p className="text-sm text-muted-foreground">Status</p>
                  {getStatusBadge(selectedImport.status)}
                </div>
              </div>

              <div className="grid grid-cols-4 gap-3">
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <p className="text-lg font-bold">{selectedImport.total_rows}</p>
                  <p className="text-xs text-muted-foreground">Total</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-emerald-500/10">
                  <p className="text-lg font-bold text-emerald-600">{selectedImport.success_count}</p>
                  <p className="text-xs text-muted-foreground">Success</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-destructive/10">
                  <p className="text-lg font-bold text-destructive">{selectedImport.error_count}</p>
                  <p className="text-xs text-muted-foreground">Errors</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-amber-500/10">
                  <p className="text-lg font-bold text-amber-600">{selectedImport.skipped_count}</p>
                  <p className="text-xs text-muted-foreground">Skipped</p>
                </div>
              </div>

              {selectedImport.duration_seconds && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  Duration: {formatDuration(selectedImport.duration_seconds)}
                </div>
              )}

              {selectedImport.error_details && selectedImport.error_details.length > 0 && (
                <div>
                  <p className="font-medium mb-2">Error Details</p>
                  <ScrollArea className="h-[150px] rounded-lg border p-2">
                    {selectedImport.error_details.slice(0, 10).map((err, i) => (
                      <div key={i} className="text-sm py-1">
                        <span className="text-muted-foreground">Row {err.row}:</span>{' '}
                        <span className="text-destructive">{err.error}</span>
                      </div>
                    ))}
                    {selectedImport.error_details.length > 10 && (
                      <p className="text-sm text-muted-foreground mt-2">
                        +{selectedImport.error_details.length - 10} more errors
                      </p>
                    )}
                  </ScrollArea>
                </div>
              )}

              {selectedImport.reverted_at && (
                <div className="text-sm text-muted-foreground">
                  Reverted at: {format(new Date(selectedImport.reverted_at), 'PPpp')}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm Revert Dialog */}
      <AlertDialog open={confirmRevertOpen} onOpenChange={setConfirmRevertOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Confirm Revert
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {importToRevert?.success_count} records that were imported
              from "{importToRevert?.file_name}". This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRevert} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Revert Import
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

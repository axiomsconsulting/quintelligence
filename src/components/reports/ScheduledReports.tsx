import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { 
  Clock, Mail, Calendar, Plus, Trash2, Loader2, 
  FileText, BarChart3, Brain, CheckCircle, AlertCircle,
  Send
} from 'lucide-react';
import { format, addDays } from 'date-fns';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { usePagination } from '@/hooks/usePagination';
import { PaginationControls } from '@/components/ui/PaginationControls';

interface ScheduledReport {
  id: string;
  report_name: string;
  report_type: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  recipients: string[];
  is_active: boolean;
  last_sent_at: string | null;
  next_run_at: string | null;
  created_at: string;
}

const REPORT_TYPES = [
  { value: 'valuation_summary', label: 'Valuation Summary', icon: FileText, description: 'Weekly summary of all valuations' },
  { value: 'analytics_overview', label: 'Analytics Overview', icon: BarChart3, description: 'Fleet performance metrics' },
  { value: 'ml_performance', label: 'ML Performance', icon: Brain, description: 'Model accuracy and training stats' },
];

const FREQUENCIES = [
  { value: 'daily', label: 'Daily', description: 'Every day at 8:00 AM' },
  { value: 'weekly', label: 'Weekly', description: 'Every Monday at 8:00 AM' },
  { value: 'monthly', label: 'Monthly', description: '1st of each month at 8:00 AM' },
];

export function ScheduledReports() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newSchedule, setNewSchedule] = useState({
    report_type: 'valuation_summary',
    frequency: 'weekly' as const,
    recipient_email: user?.email || '',
  });

  // Fetch scheduled reports from database
  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ['scheduled-reports'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scheduled_reports')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      return data as ScheduledReport[];
    },
  });

  const [sendingTestId, setSendingTestId] = useState<string | null>(null);

  // Create schedule mutation
  const createMutation = useMutation({
    mutationFn: async (schedule: { report_type: string; frequency: string; recipient_email: string }) => {
      const nextDate = schedule.frequency === 'daily' 
        ? addDays(new Date(), 1)
        : schedule.frequency === 'weekly'
        ? addDays(new Date(), 7)
        : addDays(new Date(), 30);

      const reportType = REPORT_TYPES.find(r => r.value === schedule.report_type);

      const { data, error } = await supabase
        .from('scheduled_reports')
        .insert({
          user_id: user?.id,
          report_name: reportType?.label || 'Report',
          report_type: schedule.report_type,
          frequency: schedule.frequency,
          recipients: [schedule.recipient_email],
          is_active: true,
          next_run_at: nextDate.toISOString(),
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
      setIsDialogOpen(false);
      toast.success('Report schedule created');
    },
    onError: (error) => {
      toast.error('Failed to create schedule: ' + error.message);
    },
  });

  // Toggle active mutation
  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const { error } = await supabase
        .from('scheduled_reports')
        .update({ is_active: isActive })
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
      toast.success(variables.isActive ? 'Schedule activated' : 'Schedule paused');
    },
    onError: (error) => {
      toast.error('Failed to update schedule: ' + error.message);
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('scheduled_reports')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['scheduled-reports'] });
      toast.success('Schedule deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete schedule: ' + error.message);
    },
  });

  const handleCreateSchedule = () => {
    createMutation.mutate(newSchedule);
  };

  const handleToggleActive = (id: string, isActive: boolean) => {
    toggleMutation.mutate({ id, isActive });
  };

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id);
  };

  const handleSendTest = async (schedule: ScheduledReport) => {
    setSendingTestId(schedule.id);
    try {
      const { data, error } = await supabase.functions.invoke('send-scheduled-report', {
        body: {
          reportId: schedule.id,
          reportType: schedule.report_type,
          recipients: schedule.recipients,
          isTest: true,
        },
      });
      if (error) throw error;
      toast.success(`Test report sent to ${schedule.recipients[0]}`);
    } catch (err: any) {
      toast.error(`Failed to send test: ${err.message || 'Unknown error'}`);
    } finally {
      setSendingTestId(null);
    }
  };

  const getReportIcon = (type: string) => {
    const reportType = REPORT_TYPES.find(r => r.value === type);
    return reportType?.icon || FileText;
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <Skeleton className="h-6 w-48 mb-2" />
            <Skeleton className="h-4 w-64" />
          </div>
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-12 w-full" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-24 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with create button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Scheduled Email Reports</h2>
          <p className="text-sm text-muted-foreground">
            Set up automatic report delivery to your inbox
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              New Schedule
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Report Schedule</DialogTitle>
              <DialogDescription>
                Configure automatic report delivery to your email
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Report Type</Label>
                <Select 
                  value={newSchedule.report_type} 
                  onValueChange={(v) => setNewSchedule(prev => ({ ...prev, report_type: v }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REPORT_TYPES.map((type) => (
                      <SelectItem key={type.value} value={type.value}>
                        <div className="flex items-center gap-2">
                          <type.icon className="w-4 h-4" />
                          <span>{type.label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {REPORT_TYPES.find(t => t.value === newSchedule.report_type)?.description}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Frequency</Label>
                <Select 
                  value={newSchedule.frequency} 
                  onValueChange={(v) => setNewSchedule(prev => ({ ...prev, frequency: v as any }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FREQUENCIES.map((freq) => (
                      <SelectItem key={freq.value} value={freq.value}>
                        {freq.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {FREQUENCIES.find(f => f.value === newSchedule.frequency)?.description}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Recipient Email</Label>
                <Input
                  type="email"
                  value={newSchedule.recipient_email}
                  onChange={(e) => setNewSchedule(prev => ({ ...prev, recipient_email: e.target.value }))}
                  placeholder="email@example.com"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleCreateSchedule} disabled={createMutation.isPending || !newSchedule.recipient_email}>
                {createMutation.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Clock className="w-4 h-4 mr-2" />
                )}
                Create Schedule
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Scheduled reports list */}
      {schedules.length === 0 ? (
        <Card className="p-12 text-center">
          <Mail className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No scheduled reports</h3>
          <p className="text-muted-foreground mb-4">
            Create a schedule to receive reports automatically
          </p>
          <Button onClick={() => setIsDialogOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            Create First Schedule
          </Button>
        </Card>
      ) : (
        <ScheduledReportsGridInner />
      )}

      {/* Info card */}
      <Card className="bg-muted/50">
        <CardContent className="flex items-start gap-3 pt-6">
          <AlertCircle className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Email Delivery Information</p>
            <p className="mt-1">
              You can send a test report on demand using the "Send Test" button. 
              Automatic scheduled delivery (daily/weekly/monthly) is on the roadmap and not yet active — 
              schedules are saved but reports won't be sent automatically at the configured times.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  function ScheduledReportsGridInner() {
    const pagination = usePagination({ items: schedules, pageSize: 8 });

    return (
      <>
        <div className="grid gap-4 md:grid-cols-2">
          {pagination.paginatedItems.map((schedule) => {
            const ReportIcon = getReportIcon(schedule.report_type);
            const reportType = REPORT_TYPES.find(r => r.value === schedule.report_type);
            
            return (
              <Card key={schedule.id} className={!schedule.is_active ? 'opacity-60' : ''}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10">
                        <ReportIcon className="w-5 h-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-base">{reportType?.label || schedule.report_name}</CardTitle>
                        <CardDescription className="capitalize">{schedule.frequency}</CardDescription>
                      </div>
                    </div>
                    <Switch
                      checked={schedule.is_active}
                      onCheckedChange={(checked) => handleToggleActive(schedule.id, checked)}
                      disabled={toggleMutation.isPending}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="w-4 h-4" />
                      <span>{schedule.recipients[0]}</span>
                    </div>
                    {schedule.next_run_at && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Calendar className="w-4 h-4" />
                        <span>Next: {format(new Date(schedule.next_run_at), 'PPp')}</span>
                      </div>
                    )}
                    {schedule.last_sent_at && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <span>Last sent: {format(new Date(schedule.last_sent_at), 'PPp')}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="flex-1 gap-2" onClick={() => handleSendTest(schedule)} disabled={sendingTestId === schedule.id}>
                      {sendingTestId === schedule.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                      Send Test
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => handleDelete(schedule.id)} disabled={deleteMutation.isPending} className="text-destructive hover:text-destructive">
                      {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
        <PaginationControls
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          onFirst={pagination.goFirst}
          onPrev={pagination.goPrev}
          onNext={pagination.goNext}
          onLast={pagination.goLast}
          onGoToPage={pagination.setCurrentPage}
        />
      </>
    );
  }
}
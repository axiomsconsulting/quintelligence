import { useState } from 'react';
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface ScheduledReport {
  id: string;
  report_type: 'valuation_summary' | 'analytics_overview' | 'ml_performance';
  frequency: 'daily' | 'weekly' | 'monthly';
  recipient_email: string;
  is_active: boolean;
  last_sent_at: string | null;
  next_scheduled_at: string;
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
    report_type: 'valuation_summary' as const,
    frequency: 'weekly' as const,
    recipient_email: user?.email || '',
  });

  // Mock data since we don't have a scheduled_reports table yet
  // In production, this would query from database
  const [mockSchedules, setMockSchedules] = useState<ScheduledReport[]>([
    {
      id: '1',
      report_type: 'valuation_summary',
      frequency: 'weekly',
      recipient_email: user?.email || 'user@example.com',
      is_active: true,
      last_sent_at: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      next_scheduled_at: addDays(new Date(), 7).toISOString(),
      created_at: new Date().toISOString(),
    },
  ]);

  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [sendingTestId, setSendingTestId] = useState<string | null>(null);

  const handleCreateSchedule = async () => {
    setIsSaving(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    const newId = Date.now().toString();
    const freq: string = newSchedule.frequency;
    const nextDate = freq === 'daily' 
      ? addDays(new Date(), 1)
      : freq === 'weekly'
      ? addDays(new Date(), 7)
      : addDays(new Date(), 30);

    setMockSchedules(prev => [...prev, {
      id: newId,
      report_type: newSchedule.report_type,
      frequency: newSchedule.frequency,
      recipient_email: newSchedule.recipient_email,
      is_active: true,
      last_sent_at: null,
      next_scheduled_at: nextDate.toISOString(),
      created_at: new Date().toISOString(),
    }]);
    
    setIsSaving(false);
    setIsDialogOpen(false);
    toast.success('Report schedule created');
  };

  const handleToggleActive = async (id: string, isActive: boolean) => {
    setTogglingId(id);
    await new Promise(resolve => setTimeout(resolve, 500));
    
    setMockSchedules(prev => prev.map(s => 
      s.id === id ? { ...s, is_active: isActive } : s
    ));
    
    setTogglingId(null);
    toast.success(isActive ? 'Schedule activated' : 'Schedule paused');
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    await new Promise(resolve => setTimeout(resolve, 500));
    
    setMockSchedules(prev => prev.filter(s => s.id !== id));
    
    setDeletingId(null);
    toast.success('Schedule deleted');
  };

  const handleSendTest = async (schedule: ScheduledReport) => {
    setSendingTestId(schedule.id);
    
    // Simulate sending test email
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    setSendingTestId(null);
    toast.success(`Test report sent to ${schedule.recipient_email}`);
  };

  const getReportIcon = (type: string) => {
    const reportType = REPORT_TYPES.find(r => r.value === type);
    return reportType?.icon || FileText;
  };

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
                  onValueChange={(v) => setNewSchedule(prev => ({ ...prev, report_type: v as any }))}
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
              <Button onClick={handleCreateSchedule} disabled={isSaving || !newSchedule.recipient_email}>
                {isSaving ? (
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
      {mockSchedules.length === 0 ? (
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
        <div className="grid gap-4 md:grid-cols-2">
          {mockSchedules.map((schedule) => {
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
                        <CardTitle className="text-base">{reportType?.label}</CardTitle>
                        <CardDescription className="capitalize">{schedule.frequency}</CardDescription>
                      </div>
                    </div>
                    <Switch
                      checked={schedule.is_active}
                      onCheckedChange={(checked) => handleToggleActive(schedule.id, checked)}
                      disabled={togglingId === schedule.id}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Mail className="w-4 h-4" />
                      <span>{schedule.recipient_email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Calendar className="w-4 h-4" />
                      <span>Next: {format(new Date(schedule.next_scheduled_at), 'PPp')}</span>
                    </div>
                    {schedule.last_sent_at && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <CheckCircle className="w-4 h-4 text-green-500" />
                        <span>Last sent: {format(new Date(schedule.last_sent_at), 'PPp')}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      variant="outline" 
                      size="sm" 
                      className="flex-1 gap-2"
                      onClick={() => handleSendTest(schedule)}
                      disabled={sendingTestId === schedule.id}
                    >
                      {sendingTestId === schedule.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      Send Test
                    </Button>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => handleDelete(schedule.id)}
                      disabled={deletingId === schedule.id}
                      className="text-destructive hover:text-destructive"
                    >
                      {deletingId === schedule.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Info card */}
      <Card className="bg-muted/50">
        <CardContent className="flex items-start gap-3 pt-6">
          <AlertCircle className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Email Delivery Information</p>
            <p className="mt-1">
              Scheduled reports are sent via email at the configured frequency. 
              Reports include PDF attachments with the latest data. 
              Make sure your email address is correct and check your spam folder if you don't receive reports.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

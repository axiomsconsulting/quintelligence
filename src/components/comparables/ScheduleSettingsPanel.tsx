import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  Calendar,
  Clock,
  Settings,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Zap,
  ExternalLink,
  Save,
  Loader2,
  AlertCircle,
  Pause,
  Play,
} from 'lucide-react';

// Preset schedule options
const SCHEDULE_PRESETS = [
  { value: 'hourly', label: 'Every Hour', cron: '0 * * * *', description: 'Runs at the top of every hour' },
  { value: 'every_6h', label: 'Every 6 Hours', cron: '0 */6 * * *', description: 'Runs every 6 hours' },
  { value: 'daily', label: 'Daily', cron: '0 2 * * *', description: 'Every day at 2:00 AM UTC' },
  { value: 'weekly', label: 'Weekly', cron: '0 2 * * 0', description: 'Every Sunday at 2:00 AM UTC' },
  { value: 'biweekly', label: 'Every 2 Weeks', cron: '0 2 1,15 * *', description: '1st and 15th of each month at 2:00 AM UTC' },
  { value: 'monthly', label: 'Monthly', cron: '0 2 1 * *', description: '1st of each month at 2:00 AM UTC' },
  { value: 'custom', label: 'Custom Cron', cron: '', description: 'Enter a custom cron expression' },
  { value: 'one_time', label: 'One-Time', cron: '', description: 'Run once at a specific date/time' },
];

const DAY_OPTIONS = [
  { value: '0', label: 'Sunday' },
  { value: '1', label: 'Monday' },
  { value: '2', label: 'Tuesday' },
  { value: '3', label: 'Wednesday' },
  { value: '4', label: 'Thursday' },
  { value: '5', label: 'Friday' },
  { value: '6', label: 'Saturday' },
];

interface ScheduleSettingsPanelProps {
  isAdmin: boolean;
}

export function ScheduleSettingsPanel({ isAdmin }: ScheduleSettingsPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [scheduleType, setScheduleType] = useState('weekly');
  const [customCron, setCustomCron] = useState('');
  const [weeklyDay, setWeeklyDay] = useState('0');
  const [dailyHour, setDailyHour] = useState('2');
  const [isActive, setIsActive] = useState(true);
  const [oneTimeDate, setOneTimeDate] = useState('');
  const [hasChanges, setHasChanges] = useState(false);

  // Fetch schedule config
  const { data: scheduleConfig, isLoading: configLoading } = useQuery({
    queryKey: ['scrape-schedule-config'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scrape_schedule_config')
        .select('*')
        .limit(1)
        .single();
      if (error) throw error;
      return data;
    },
  });

  // Sync local state from DB config
  useEffect(() => {
    if (scheduleConfig) {
      setScheduleType(scheduleConfig.schedule_type || 'weekly');
      setIsActive(scheduleConfig.is_active);
      // Parse cron to extract day/hour for preset types
      const cron = scheduleConfig.cron_expression || '0 2 * * 0';
      const parts = cron.split(' ');
      if (parts.length === 5) {
        setDailyHour(parts[1] || '2');
        if (parts[4] !== '*') setWeeklyDay(parts[4] || '0');
      }
      if (scheduleConfig.schedule_type === 'custom') {
        setCustomCron(cron);
      }
      setHasChanges(false);
    }
  }, [scheduleConfig]);

  // Fetch usage stats from scrape_jobs
  const { data: usageStats } = useQuery({
    queryKey: ['scrape-usage-stats'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scrape_jobs')
        .select('pages_scraped, items_saved, created_at, status');
      if (error) throw error;
      const totalPages = data?.reduce((sum, row) => sum + (row.pages_scraped || 0), 0) || 0;
      const totalItemsSaved = data?.reduce((sum, row) => sum + (row.items_saved || 0), 0) || 0;
      const thisMonth = data?.filter(row => {
        const date = new Date(row.created_at);
        const now = new Date();
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      }).reduce((sum, row) => sum + (row.pages_scraped || 0), 0) || 0;
      return { totalPages, totalItemsSaved, thisMonth, jobCount: data?.length || 0 };
    },
  });

  // Build cron expression from UI state
  const buildCronExpression = (): { cron: string; description: string } => {
    const preset = SCHEDULE_PRESETS.find(p => p.value === scheduleType);
    
    switch (scheduleType) {
      case 'hourly':
        return { cron: '0 * * * *', description: 'Every hour at :00' };
      case 'every_6h':
        return { cron: '0 */6 * * *', description: 'Every 6 hours' };
      case 'daily':
        return { cron: `0 ${dailyHour} * * *`, description: `Every day at ${dailyHour}:00 UTC` };
      case 'weekly':
        const dayName = DAY_OPTIONS.find(d => d.value === weeklyDay)?.label || 'Sunday';
        return { cron: `0 ${dailyHour} * * ${weeklyDay}`, description: `Every ${dayName} at ${dailyHour}:00 UTC` };
      case 'biweekly':
        return { cron: `0 ${dailyHour} 1,15 * *`, description: `1st & 15th at ${dailyHour}:00 UTC` };
      case 'monthly':
        return { cron: `0 ${dailyHour} 1 * *`, description: `1st of each month at ${dailyHour}:00 UTC` };
      case 'custom':
        return { cron: customCron, description: `Custom: ${customCron}` };
      case 'one_time':
        if (oneTimeDate) {
          const d = new Date(oneTimeDate);
          return {
            cron: `${d.getUTCMinutes()} ${d.getUTCHours()} ${d.getUTCDate()} ${d.getUTCMonth() + 1} *`,
            description: `One-time: ${d.toLocaleString()}`,
          };
        }
        return { cron: '', description: 'Select a date/time' };
      default:
        return { cron: preset?.cron || '0 2 * * 0', description: preset?.description || '' };
    }
  };

  // Save schedule mutation
  const saveScheduleMutation = useMutation({
    mutationFn: async () => {
      const { cron, description } = buildCronExpression();
      if (!cron && scheduleType !== 'one_time') {
        throw new Error('Invalid cron expression');
      }

      const { data, error } = await supabase.functions.invoke('manage-scrape-schedule', {
        body: {
          action: 'update',
          cronExpression: cron,
          scheduleType,
          isActive,
          maxPages: 25,
          nextRunDescription: description,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast({ title: 'Schedule updated', description: 'The scrape schedule has been saved.' });
      setHasChanges(false);
      queryClient.invalidateQueries({ queryKey: ['scrape-schedule-config'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to update schedule', description: error.message, variant: 'destructive' });
    },
  });

  const handleChange = (setter: (v: any) => void, value: any) => {
    setter(value);
    setHasChanges(true);
  };

  const currentSchedule = buildCronExpression();

  return (
    <Card>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-base">Schedule Settings</CardTitle>
                  <CardDescription className="text-xs">
                    {scheduleConfig?.next_run_description || currentSchedule.description}
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="gap-1">
                  <Clock className="h-3 w-3" />
                  {SCHEDULE_PRESETS.find(p => p.value === scheduleType)?.label || 'Weekly'}
                </Badge>
                <Badge variant={isActive ? 'secondary' : 'outline'} className="gap-1">
                  {isActive ? (
                    <>
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      Active
                    </>
                  ) : (
                    <>
                      <Pause className="h-3 w-3 text-muted-foreground" />
                      Paused
                    </>
                  )}
                </Badge>
                {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="space-y-6 border-t pt-6">
            {/* Firecrawl Usage Stats */}
            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500" />
                  <span className="font-medium text-sm">Firecrawl Usage</span>
                </div>
                <a 
                  href="https://firecrawl.dev/app" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  Manage Quota
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="grid grid-cols-4 gap-4">
                <div>
                  <p className="text-2xl font-bold">{usageStats?.totalPages?.toLocaleString() || 0}</p>
                  <p className="text-xs text-muted-foreground">Pages Scraped</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{usageStats?.totalItemsSaved?.toLocaleString() || 0}</p>
                  <p className="text-xs text-muted-foreground">Items Saved</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{usageStats?.thisMonth?.toLocaleString() || 0}</p>
                  <p className="text-xs text-muted-foreground">Pages This Month</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{usageStats?.jobCount || 0}</p>
                  <p className="text-xs text-muted-foreground">Total Jobs</p>
                </div>
              </div>
            </div>

            {/* Schedule Active Toggle */}
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="flex items-center gap-3">
                {isActive ? <Play className="h-4 w-4 text-green-500" /> : <Pause className="h-4 w-4 text-muted-foreground" />}
                <div>
                  <p className="text-sm font-medium">Automatic Scraping</p>
                  <p className="text-xs text-muted-foreground">
                    {isActive ? 'Schedule is active and will run automatically' : 'Schedule is paused'}
                  </p>
                </div>
              </div>
              <Switch
                checked={isActive}
                onCheckedChange={(v) => handleChange(setIsActive, v)}
                disabled={!isAdmin}
              />
            </div>

            {/* Schedule Type Selection */}
            <div className="space-y-3">
              <Label className="text-sm font-medium">Recurrence Pattern</Label>
              <RadioGroup
                value={scheduleType}
                onValueChange={(v) => handleChange(setScheduleType, v)}
                className="grid grid-cols-2 md:grid-cols-4 gap-2"
                disabled={!isAdmin}
              >
                {SCHEDULE_PRESETS.map((preset) => (
                  <div key={preset.value} className="flex items-center space-x-2">
                    <RadioGroupItem value={preset.value} id={`schedule-${preset.value}`} />
                    <Label
                      htmlFor={`schedule-${preset.value}`}
                      className="text-sm cursor-pointer"
                    >
                      {preset.label}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            </div>

            {/* Conditional fields based on schedule type */}
            <div className="space-y-4 rounded-lg border p-4 bg-muted/20">
              {/* Time selector for most types */}
              {['daily', 'weekly', 'biweekly', 'monthly'].includes(scheduleType) && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Run at (UTC hour)</Label>
                  <Select
                    value={dailyHour}
                    onValueChange={(v) => handleChange(setDailyHour, v)}
                    disabled={!isAdmin}
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 24 }, (_, i) => (
                        <SelectItem key={i} value={String(i)}>
                          {String(i).padStart(2, '0')}:00 UTC
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Day selector for weekly */}
              {scheduleType === 'weekly' && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Day of week</Label>
                  <Select
                    value={weeklyDay}
                    onValueChange={(v) => handleChange(setWeeklyDay, v)}
                    disabled={!isAdmin}
                  >
                    <SelectTrigger className="w-[180px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {DAY_OPTIONS.map((day) => (
                        <SelectItem key={day.value} value={day.value}>
                          {day.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Custom cron input */}
              {scheduleType === 'custom' && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Cron Expression</Label>
                  <Input
                    value={customCron}
                    onChange={(e) => handleChange(setCustomCron, e.target.value)}
                    placeholder="0 2 * * 0"
                    className="font-mono text-sm"
                    disabled={!isAdmin}
                  />
                  <p className="text-xs text-muted-foreground">
                    Format: minute hour day-of-month month day-of-week
                  </p>
                </div>
              )}

              {/* One-time date/time picker */}
              {scheduleType === 'one_time' && (
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Run at</Label>
                  <Input
                    type="datetime-local"
                    value={oneTimeDate}
                    onChange={(e) => handleChange(setOneTimeDate, e.target.value)}
                    disabled={!isAdmin}
                  />
                </div>
              )}

              {/* Preview of generated cron */}
              <div className="flex items-center gap-2 pt-2 border-t">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm text-muted-foreground">{currentSchedule.description}</span>
                {scheduleType !== 'one_time' && currentSchedule.cron && (
                  <Badge variant="outline" className="font-mono text-xs ml-auto">
                    {currentSchedule.cron}
                  </Badge>
                )}
              </div>
            </div>

            {/* Info note */}
            <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 p-3">
              <AlertCircle className="h-4 w-4 text-blue-500 mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground">
                The automated schedule scrapes the top configured sites using Firecrawl. 
                Changing the schedule will take effect on the next run cycle. 
                One-time schedules run once and then deactivate automatically.
              </p>
            </div>

            {/* Save button */}
            {isAdmin && (
              <div className="flex justify-end">
                <Button
                  onClick={() => saveScheduleMutation.mutate()}
                  disabled={!hasChanges || saveScheduleMutation.isPending}
                  className="gap-2"
                >
                  {saveScheduleMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Schedule
                </Button>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

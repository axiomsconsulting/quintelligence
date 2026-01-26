import { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { Download, BarChart3, TrendingUp, Bus, Loader2, FileText, FileImage } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { format, subDays, startOfDay, endOfDay } from 'date-fns';

interface DashboardStats {
  totalFleet: number;
  pendingValuations: number;
  valuedAssets: number;
  soldAssets: number;
  avgPrice: number;
  recentTrend: 'up' | 'down' | 'stable';
}

export function AnalyticsReports() {
  const [isExporting, setIsExporting] = useState<'pdf' | 'png' | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  const { data: stats, isLoading } = useQuery({
    queryKey: ['dashboard-analytics-stats'],
    queryFn: async () => {
      // Fetch buses for fleet stats
      const { data: buses, error: busesError } = await supabase
        .from('buses')
        .select('status');
      if (busesError) throw busesError;

      // Fetch recent valuations for trend
      const thirtyDaysAgo = subDays(new Date(), 30);
      const { data: recentValuations, error: valError } = await supabase
        .from('valuation_logs')
        .select('recommended_price, created_at')
        .gte('created_at', thirtyDaysAgo.toISOString())
        .order('created_at', { ascending: true });
      if (valError) throw valError;

      // Calculate stats
      const totalFleet = buses?.length || 0;
      const pendingValuations = buses?.filter(b => b.status === 'pending' || !b.status).length || 0;
      const valuedAssets = buses?.filter(b => b.status === 'valued').length || 0;
      const soldAssets = buses?.filter(b => b.status === 'sold').length || 0;
      
      const avgPrice = recentValuations?.length 
        ? recentValuations.reduce((acc, v) => acc + v.recommended_price, 0) / recentValuations.length
        : 0;

      // Calculate trend (compare first half to second half)
      let recentTrend: 'up' | 'down' | 'stable' = 'stable';
      if (recentValuations && recentValuations.length > 1) {
        const midpoint = Math.floor(recentValuations.length / 2);
        const firstHalf = recentValuations.slice(0, midpoint);
        const secondHalf = recentValuations.slice(midpoint);
        const firstAvg = firstHalf.reduce((acc, v) => acc + v.recommended_price, 0) / firstHalf.length;
        const secondAvg = secondHalf.reduce((acc, v) => acc + v.recommended_price, 0) / secondHalf.length;
        const change = ((secondAvg - firstAvg) / firstAvg) * 100;
        recentTrend = change > 5 ? 'up' : change < -5 ? 'down' : 'stable';
      }

      return {
        totalFleet,
        pendingValuations,
        valuedAssets,
        soldAssets,
        avgPrice,
        recentTrend,
      } as DashboardStats;
    },
  });

  const { data: dailyValuations } = useQuery({
    queryKey: ['daily-valuation-counts'],
    queryFn: async () => {
      const thirtyDaysAgo = subDays(new Date(), 30);
      const { data, error } = await supabase
        .from('valuation_logs')
        .select('created_at')
        .gte('created_at', thirtyDaysAgo.toISOString());
      if (error) throw error;
      
      // Group by day
      const dailyCounts: Record<string, number> = {};
      data?.forEach(v => {
        const day = format(new Date(v.created_at), 'yyyy-MM-dd');
        dailyCounts[day] = (dailyCounts[day] || 0) + 1;
      });
      
      return Object.entries(dailyCounts).map(([date, count]) => ({ date, count }));
    },
  });

  const exportReport = async (type: 'pdf' | 'png') => {
    if (!reportRef.current) return;
    
    setIsExporting(type);
    try {
      const canvas = await html2canvas(reportRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        logging: false,
        useCORS: true,
      });

      if (type === 'png') {
        const link = document.createElement('a');
        link.download = `analytics-report-${format(new Date(), 'yyyy-MM-dd')}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        toast.success('Analytics exported as PNG');
      } else {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        
        const imgWidth = canvas.width;
        const imgHeight = canvas.height;
        const ratio = Math.min((pdfWidth - 20) / imgWidth, (pdfHeight - 40) / imgHeight);
        
        pdf.setFontSize(16);
        pdf.text('Dashboard Analytics Report', pdfWidth / 2, 15, { align: 'center' });
        pdf.setFontSize(10);
        pdf.setTextColor(100);
        pdf.text(`Generated ${format(new Date(), 'PPpp')}`, pdfWidth / 2, 22, { align: 'center' });
        
        pdf.addImage(imgData, 'PNG', 10, 30, imgWidth * ratio, imgHeight * ratio);
        pdf.save(`analytics-report-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
        toast.success('Analytics exported as PDF');
      }
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export analytics');
    } finally {
      setIsExporting(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Export buttons */}
      <div className="flex gap-2 justify-end">
        <Button 
          variant="outline" 
          onClick={() => exportReport('png')}
          disabled={!!isExporting}
          className="gap-2"
        >
          {isExporting === 'png' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileImage className="w-4 h-4" />
          )}
          Export PNG
        </Button>
        <Button 
          variant="outline" 
          onClick={() => exportReport('pdf')}
          disabled={!!isExporting}
          className="gap-2"
        >
          {isExporting === 'pdf' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileText className="w-4 h-4" />
          )}
          Export PDF
        </Button>
      </div>

      {/* Report content */}
      <div ref={reportRef} className="space-y-6 p-4 bg-card rounded-lg border">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">Fleet Analytics Overview</h2>
            <p className="text-sm text-muted-foreground">Last 30 days performance summary</p>
          </div>
          <Badge variant={stats?.recentTrend === 'up' ? 'default' : stats?.recentTrend === 'down' ? 'destructive' : 'secondary'}>
            <TrendingUp className={`w-3 h-3 mr-1 ${stats?.recentTrend === 'down' ? 'rotate-180' : ''}`} />
            {stats?.recentTrend === 'up' ? 'Uptrend' : stats?.recentTrend === 'down' ? 'Downtrend' : 'Stable'}
          </Badge>
        </div>

        {/* Stats grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Total Fleet</CardDescription>
              <CardTitle className="text-3xl">{stats?.totalFleet || 0}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-xs text-muted-foreground">
                <Bus className="w-3 h-3 mr-1" />
                Registered vehicles
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Pending Valuation</CardDescription>
              <CardTitle className="text-3xl">{stats?.pendingValuations || 0}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-xs text-muted-foreground">
                Awaiting assessment
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Valued Assets</CardDescription>
              <CardTitle className="text-3xl">{stats?.valuedAssets || 0}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-xs text-muted-foreground">
                Completed valuations
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Average Price</CardDescription>
              <CardTitle className="text-3xl">€{(stats?.avgPrice || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center text-xs text-muted-foreground">
                30-day average
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Daily activity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Daily Valuation Activity</CardTitle>
            <CardDescription>Number of valuations per day (last 30 days)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-1 h-32">
              {dailyValuations?.slice(-30).map((day, i) => (
                <div 
                  key={day.date}
                  className="flex-1 bg-primary/20 hover:bg-primary/40 transition-colors rounded-t"
                  style={{ height: `${Math.max(10, (day.count / Math.max(...(dailyValuations?.map(d => d.count) || [1]))) * 100)}%` }}
                  title={`${day.date}: ${day.count} valuations`}
                />
              ))}
            </div>
            <div className="flex justify-between text-xs text-muted-foreground mt-2">
              <span>30 days ago</span>
              <span>Today</span>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useTranslation } from '@/contexts/TranslationContext';
import {
  Database,
  FileText,
  Brain,
  GraduationCap,
  BarChart3,
  Globe,
  Target,
  TrendingDown,
  Layers,
  Activity,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';

interface StatItem {
  label: string;
  value: number | string;
  icon: React.ElementType;
  route: string;
  color: string;
}

export function DashboardStatsGrid() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const { data: comparablesCount, isLoading: loadingComps } = useQuery({
    queryKey: ['dashboard-stat-comparables'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('scraped_comparables')
        .select('*', { count: 'exact', head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const { data: reportsCount, isLoading: loadingReports } = useQuery({
    queryKey: ['dashboard-stat-reports'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('valuation_logs')
        .select('*', { count: 'exact', head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const { data: modelData, isLoading: loadingModels } = useQuery({
    queryKey: ['dashboard-stat-models'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('model_versions')
        .select('version_number, accuracy_score, is_active, mae, r_squared, rmse, training_data_count')
        .order('version_number', { ascending: false })
        .limit(1);
      if (error) throw error;
      const active = data?.[0];
      return {
        version: active?.version_number || 0,
        accuracy: active?.accuracy_score != null ? `${Math.round(Number(active.accuracy_score) * 100)}%` : '—',
        mae: active?.mae != null ? `€${Math.round(Number(active.mae)).toLocaleString()}` : '—',
        rSquared: active?.r_squared != null ? Number(active.r_squared).toFixed(3) : '—',
        rmse: active?.rmse != null ? `€${Math.round(Number(active.rmse)).toLocaleString()}` : '—',
        trainingCount: active?.training_data_count || 0,
      };
    },
  });

  const { data: trainingCount, isLoading: loadingTraining } = useQuery({
    queryKey: ['dashboard-stat-training'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('training_data')
        .select('*', { count: 'exact', head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const { data: scrapeJobStats, isLoading: loadingScrapes } = useQuery({
    queryKey: ['dashboard-stat-scrapes'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('scrape_jobs')
        .select('*', { count: 'exact', head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const { data: auctionCount, isLoading: loadingAuctions } = useQuery({
    queryKey: ['dashboard-stat-auctions'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('auction_history')
        .select('*', { count: 'exact', head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  const { data: dataQualityAvg, isLoading: loadingQuality } = useQuery({
    queryKey: ['dashboard-stat-data-quality'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scraped_comparables')
        .select('data_quality_score')
        .not('data_quality_score', 'is', null)
        .limit(500);
      if (error) throw error;
      if (!data || data.length === 0) return '—';
      const avg = data.reduce((sum, r) => sum + (r.data_quality_score || 0), 0) / data.length;
      return `${Math.round(avg)}%`;
    },
  });

  const isLoading = loadingComps || loadingReports || loadingModels || loadingTraining || loadingScrapes || loadingAuctions || loadingQuality;

  const stats: StatItem[] = [
    {
      label: t('stats.modelVersion', 'Model Version'),
      value: modelData?.version ? `v${modelData.version}` : '—',
      icon: Layers,
      route: '/model-hub?tab=analytics',
      color: 'text-primary bg-primary/10',
    },
    {
      label: t('models.accuracy', 'Accuracy'),
      value: modelData?.accuracy ?? '—',
      icon: Target,
      route: '/model-hub?tab=analytics',
      color: 'text-emerald-500 bg-emerald-500/10',
    },
    {
      label: t('models.mae', 'MAE'),
      value: modelData?.mae ?? '—',
      icon: TrendingDown,
      route: '/model-hub?tab=analytics',
      color: 'text-rose-500 bg-rose-500/10',
    },
    {
      label: t('stats.rSquared', 'R² Score'),
      value: modelData?.rSquared ?? '—',
      icon: Brain,
      route: '/model-hub?tab=analytics',
      color: 'text-violet-500 bg-violet-500/10',
    },
    {
      label: t('stats.trainingData', 'Training Data'),
      value: trainingCount ?? 0,
      icon: GraduationCap,
      route: '/model-hub?tab=training',
      color: 'text-amber-500 bg-amber-500/10',
    },
    {
      label: t('dashboard.dataQuality', 'Data Quality'),
      value: dataQualityAvg ?? '—',
      icon: Activity,
      route: '/comparables',
      color: 'text-cyan-500 bg-cyan-500/10',
    },
    {
      label: t('stats.comparables', 'Comparables'),
      value: comparablesCount ?? 0,
      icon: Database,
      route: '/comparables',
      color: 'text-blue-500 bg-blue-500/10',
    },
    {
      label: t('stats.valuations', 'Valuations'),
      value: reportsCount ?? 0,
      icon: FileText,
      route: '/reports?tab=valuations',
      color: 'text-indigo-500 bg-indigo-500/10',
    },
    {
      label: t('stats.auctionRecords', 'Auction Records'),
      value: auctionCount ?? 0,
      icon: BarChart3,
      route: '/model-hub?tab=analytics&subtab=vin-analytics',
      color: 'text-teal-500 bg-teal-500/10',
    },
    {
      label: t('stats.scrapeJobs', 'Scrape Jobs'),
      value: scrapeJobStats ?? 0,
      icon: Globe,
      route: '/comparables',
      color: 'text-orange-500 bg-orange-500/10',
    },
  ];

  const formatValue = (val: number | string) => {
    if (typeof val === 'string') return val;
    if (val >= 1000) return `${(val / 1000).toFixed(1)}k`;
    return val.toString();
  };

  return (
    <div className="stat-card p-4 h-full flex flex-col">
      <h3 className="text-sm font-semibold text-muted-foreground mb-3">{t('dashboard.platformOverview', 'Platform Overview')}</h3>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 flex-1 content-start">
        {stats.map((stat) => (
          <button
            key={stat.label}
            onClick={() => navigate(stat.route)}
            className="flex flex-col items-start gap-1.5 rounded-lg border bg-background/50 p-3 text-left transition-all hover:bg-muted/50 hover:ring-1 hover:ring-primary/20 group"
          >
            <div className={`p-1.5 rounded-md ${stat.color}`}>
              <stat.icon className="w-3.5 h-3.5" />
            </div>
            {isLoading ? (
              <Skeleton className="h-6 w-12" />
            ) : (
              <span className="text-lg font-bold leading-none">{formatValue(stat.value)}</span>
            )}
            <span className="text-[11px] text-muted-foreground leading-tight">{stat.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useTranslation } from '@/contexts/TranslationContext';
import { Bell, TrendingUp, Database, FileText, Globe, GraduationCap, BarChart3, X } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

interface ActivityItem {
  label: string;
  count: number;
  icon: React.ElementType;
  route: string;
}

export function ActivitySummaryBanner() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState(false);

  const { data: lastLogin } = useQuery({
    queryKey: ['last-login-time', user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('audit_logs')
        .select('created_at')
        .eq('user_id', user!.id)
        .eq('action', 'login')
        .order('created_at', { ascending: false })
        .limit(2);
      if (error) throw error;
      return data?.[1]?.created_at || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    },
    enabled: !!user?.id,
  });

  const since = lastLogin || new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data: activities, isLoading } = useQuery({
    queryKey: ['activity-since-login', since],
    queryFn: async () => {
      const [valuations, comparables, scrapes, training, auctions] = await Promise.all([
        supabase.from('valuation_logs').select('*', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('scraped_comparables').select('*', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('scrape_jobs').select('*', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('training_data').select('*', { count: 'exact', head: true }).gte('created_at', since),
        supabase.from('auction_history').select('*', { count: 'exact', head: true }).gte('created_at', since),
      ]);
      return {
        valuations: valuations.count || 0,
        comparables: comparables.count || 0,
        scrapes: scrapes.count || 0,
        training: training.count || 0,
        auctions: auctions.count || 0,
      };
    },
    enabled: !!since,
  });

  if (dismissed || isLoading) return null;

  const items: ActivityItem[] = [
    { label: t('stats.valuations', 'Valuations'), count: activities?.valuations || 0, icon: TrendingUp, route: '/reports?tab=valuations' },
    { label: t('stats.comparables', 'Comparables'), count: activities?.comparables || 0, icon: Database, route: '/comparables' },
    { label: t('stats.scrapeJobs', 'Scrape Jobs'), count: activities?.scrapes || 0, icon: Globe, route: '/comparables' },
    { label: t('stats.trainingData', 'Training Data'), count: activities?.training || 0, icon: GraduationCap, route: '/model-hub?tab=training' },
    { label: t('stats.auctionRecords', 'Auction Records'), count: activities?.auctions || 0, icon: BarChart3, route: '/model-hub?tab=analytics&subtab=vin-analytics' },
  ].filter(item => item.count > 0);

  if (items.length === 0) return null;

  const total = items.reduce((sum, i) => sum + i.count, 0);

  return (
    <div className="relative rounded-lg border bg-primary/5 border-primary/20 px-4 py-3 mb-6 animate-fade-in">
      <button
        onClick={() => setDismissed(true)}
        className="absolute top-2 right-2 p-1 rounded-md hover:bg-muted/50 text-muted-foreground hover:text-foreground transition-colors"
      >
        <X className="w-3.5 h-3.5" />
      </button>
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-sm font-medium text-primary shrink-0">
          <Bell className="w-4 h-4" />
          <span>{total} {t('dashboard.updatesSinceLogin', 'updates since last login')}</span>
        </div>
        <div className="h-4 w-px bg-border hidden sm:block" />
        <div className="flex items-center gap-3 flex-wrap">
          {items.map((item) => (
            <button
              key={item.label}
              onClick={() => navigate(item.route)}
              className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors group"
            >
              <item.icon className="w-3.5 h-3.5 text-primary/70 group-hover:text-primary" />
              <span className="font-semibold text-foreground">{item.count}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useState, useRef, Suspense, lazy, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { BarChart3, Brain, Clock, History } from 'lucide-react';
import { useTranslation } from '@/contexts/TranslationContext';

const AnalyticsReports = lazy(() => import('@/components/reports/AnalyticsReports').then(m => ({ default: m.AnalyticsReports })));
const MLPerformanceReports = lazy(() => import('@/components/reports/MLPerformanceReports').then(m => ({ default: m.MLPerformanceReports })));
const ScheduledReports = lazy(() => import('@/components/reports/ScheduledReports').then(m => ({ default: m.ScheduledReports })));

function TabSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-48 w-full" />
        ))}
      </div>
    </div>
  );
}

export default function Reports() {
  const [searchParams] = useSearchParams();
  const { t } = useTranslation();
  const tabParam = searchParams.get('tab');
  const subTabParam = searchParams.get('subtab');
  const [activeTab, setActiveTab] = useState(tabParam || 'analytics');

  useEffect(() => {
    if (tabParam) setActiveTab(tabParam);
  }, [tabParam]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="page-title">{t('reports.title', 'Reports Center')}</h1>
        <p className="page-description">
          {t('reports.description', 'Central hub for analytics, ML performance tracking, and scheduled reports.')}
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 h-auto gap-2 bg-transparent p-0">
          <TabsTrigger 
            value="analytics" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <BarChart3 className="w-4 h-4" />
            <span className="hidden sm:inline">{t('reports.dashboardAnalytics', 'Dashboard Analytics')}</span>
            <span className="sm:hidden">{t('nav.sub.analytics', 'Analytics')}</span>
          </TabsTrigger>
          <TabsTrigger 
            value="ml-performance" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <Brain className="w-4 h-4" />
            <span className="hidden sm:inline">{t('reports.mlPerformanceTab', 'ML Performance')}</span>
            <span className="sm:hidden">ML</span>
          </TabsTrigger>
          <TabsTrigger 
            value="scheduled" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <Clock className="w-4 h-4" />
            <span className="hidden sm:inline">{t('reports.scheduledReports', 'Scheduled Reports')}</span>
            <span className="sm:hidden">{t('nav.sub.scheduled', 'Scheduled')}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="analytics" className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            <AnalyticsReports />
          </Suspense>
        </TabsContent>

        <TabsContent value="ml-performance" className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            <MLPerformanceReports defaultSubTab={activeTab === 'ml-performance' ? subTabParam || undefined : undefined} />
          </Suspense>
        </TabsContent>

        <TabsContent value="scheduled" className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            <ScheduledReports />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}

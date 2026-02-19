import { useState, useRef, Suspense, lazy, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Skeleton } from '@/components/ui/skeleton';
import { FileText, BarChart3, Brain, Clock, GraduationCap, BookOpen } from 'lucide-react';
import { AlgorithmDocumentation } from '@/components/training/AlgorithmDocumentation';

const ValuationReports = lazy(() => import('@/components/reports/ValuationReports').then(m => ({ default: m.ValuationReports })));
const AnalyticsReports = lazy(() => import('@/components/reports/AnalyticsReports').then(m => ({ default: m.AnalyticsReports })));
const MLPerformanceReports = lazy(() => import('@/components/reports/MLPerformanceReports').then(m => ({ default: m.MLPerformanceReports })));
const ScheduledReports = lazy(() => import('@/components/reports/ScheduledReports').then(m => ({ default: m.ScheduledReports })));
const CapstoneReportExport = lazy(() => import('@/components/reports/CapstoneReportExport').then(m => ({ default: m.CapstoneReportExport })));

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
  const tabParam = searchParams.get('tab');
  const subTabParam = searchParams.get('subtab');
  const [activeTab, setActiveTab] = useState(tabParam || 'valuations');

  useEffect(() => {
    if (tabParam) setActiveTab(tabParam);
  }, [tabParam]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="page-title">Reports Center</h1>
        <p className="page-description">
          Central hub for all exportable reports. Each tab pulls live data from the database — nothing
          is duplicated or mocked. Use these views for stakeholder presentations, audit trails, and
          academic documentation.
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3 lg:grid-cols-6 h-auto gap-2 bg-transparent p-0">
          <TabsTrigger 
            value="valuations" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <FileText className="w-4 h-4" />
            <span className="hidden sm:inline">Valuation Reports</span>
            <span className="sm:hidden">Valuations</span>
          </TabsTrigger>
          <TabsTrigger 
            value="analytics" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <BarChart3 className="w-4 h-4" />
            <span className="hidden sm:inline">Dashboard Analytics</span>
            <span className="sm:hidden">Analytics</span>
          </TabsTrigger>
          <TabsTrigger 
            value="ml-performance" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <Brain className="w-4 h-4" />
            <span className="hidden sm:inline">ML Performance</span>
            <span className="sm:hidden">ML</span>
          </TabsTrigger>
          <TabsTrigger 
            value="algorithm" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <BookOpen className="w-4 h-4" />
            <span className="hidden sm:inline">Algorithm</span>
            <span className="sm:hidden">Algo</span>
          </TabsTrigger>
          <TabsTrigger 
            value="scheduled" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <Clock className="w-4 h-4" />
            <span className="hidden sm:inline">Scheduled Reports</span>
            <span className="sm:hidden">Scheduled</span>
          </TabsTrigger>
          <TabsTrigger 
            value="capstone" 
            className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground gap-2 py-3"
          >
            <GraduationCap className="w-4 h-4" />
            <span className="hidden sm:inline">Capstone Report</span>
            <span className="sm:hidden">Capstone</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="valuations" className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            <ValuationReports />
          </Suspense>
        </TabsContent>

        <TabsContent value="analytics" className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            <AnalyticsReports />
          </Suspense>
        </TabsContent>

        <TabsContent value="ml-performance" className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            <MLPerformanceReports />
          </Suspense>
        </TabsContent>

        <TabsContent value="algorithm" className="mt-6">
          <AlgorithmDocumentation defaultTab={activeTab === 'algorithm' ? subTabParam || undefined : undefined} />
        </TabsContent>

        <TabsContent value="scheduled" className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            <ScheduledReports />
          </Suspense>
        </TabsContent>

        <TabsContent value="capstone" className="mt-6">
          <Suspense fallback={<TabSkeleton />}>
            <CapstoneReportExport />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}

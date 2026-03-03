import { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Network, Route, Beaker, FlaskConical, FileText } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { AlgorithmDocumentation } from '@/components/training/AlgorithmDocumentation';
import { ResearchInsightsPanel } from '@/components/training/ResearchInsightsPanel';

const ArchitectureDiagram = lazy(() => import('@/components/docs/ArchitectureDiagram'));
const DemoWalkthrough = lazy(() => import('@/components/docs/DemoWalkthrough'));
const CapstoneReportExport = lazy(() => import('@/components/reports/CapstoneReportExport').then(m => ({ default: m.CapstoneReportExport })));

function LoadingFallback() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

export default function CapstoneHub({ defaultTab }: { defaultTab?: string }) {
  const [activeTab, setActiveTab] = useState(defaultTab || 'architecture');

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab);
  }, [defaultTab]);

  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="flex-wrap">
          <TabsTrigger value="architecture" className="gap-2">
            <Network className="h-4 w-4" />
            Architecture
          </TabsTrigger>
          <TabsTrigger value="walkthrough" className="gap-2">
            <Route className="h-4 w-4" />
            Walkthrough
          </TabsTrigger>
          <TabsTrigger value="academic" className="gap-2">
            <Beaker className="h-4 w-4" />
            Academic Reference
          </TabsTrigger>
          <TabsTrigger value="research" className="gap-2">
            <FlaskConical className="h-4 w-4" />
            Research
          </TabsTrigger>
          <TabsTrigger value="report" className="gap-2">
            <FileText className="h-4 w-4" />
            Report
          </TabsTrigger>
        </TabsList>

        <TabsContent value="architecture">
          <Suspense fallback={<LoadingFallback />}>
            <ArchitectureDiagram />
          </Suspense>
        </TabsContent>

        <TabsContent value="walkthrough">
          <Suspense fallback={<LoadingFallback />}>
            <DemoWalkthrough />
          </Suspense>
        </TabsContent>

        <TabsContent value="academic">
          <AlgorithmDocumentation />
        </TabsContent>

        <TabsContent value="research">
          <ResearchInsightsPanel />
        </TabsContent>

        <TabsContent value="report">
          <Suspense fallback={<LoadingFallback />}>
            <CapstoneReportExport />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}

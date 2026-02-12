import { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookOpen, Code, Network, Route } from 'lucide-react';

import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';

const ReasonCodesWiki = lazy(() => import('./ReasonCodesWiki'));
const ApiDocumentation = lazy(() => import('./ApiDocumentation'));
const ArchitectureDiagram = lazy(() => import('@/components/docs/ArchitectureDiagram'));
const DemoWalkthrough = lazy(() => import('@/components/docs/DemoWalkthrough'));

function LoadingFallback() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

export default function Documentation() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const subTabParam = searchParams.get('subtab');
  
  const getInitialTab = () => {
    if (tabParam) return tabParam;
    if (location.pathname === '/api-docs') return 'api';
    return 'reason-codes';
  };
  
  const [activeTab, setActiveTab] = useState(getInitialTab());

  useEffect(() => {
    if (tabParam) setActiveTab(tabParam);
  }, [tabParam]);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    if (value === 'api') {
      navigate('/api-docs', { replace: true });
    } else {
      navigate('/reason-codes', { replace: true });
    }
  };

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Documentation</h1>
        <p className="page-description">
          Reference guides for reason codes and API integration
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList>
          <TabsTrigger value="reason-codes" className="gap-2">
            <BookOpen className="h-4 w-4" />
            Reason Codes
          </TabsTrigger>
          <TabsTrigger value="api" className="gap-2">
            <Code className="h-4 w-4" />
            API Reference
          </TabsTrigger>
          <TabsTrigger value="architecture" className="gap-2">
            <Network className="h-4 w-4" />
            Architecture
          </TabsTrigger>
          <TabsTrigger value="walkthrough" className="gap-2">
            <Route className="h-4 w-4" />
            Walkthrough
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reason-codes">
          <Suspense fallback={<LoadingFallback />}>
            <ReasonCodesWiki defaultTab={activeTab === 'reason-codes' ? subTabParam || undefined : undefined} />
          </Suspense>
        </TabsContent>

        <TabsContent value="api">
          <Suspense fallback={<LoadingFallback />}>
            <ApiDocumentation />
          </Suspense>
        </TabsContent>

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
      </Tabs>
    </div>
  );
}

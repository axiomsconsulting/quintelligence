import { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookOpen, Code } from 'lucide-react';

// Lazy imports to avoid circular dependencies
import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';

const ReasonCodesWiki = lazy(() => import('./ReasonCodesWiki'));
const ApiDocumentation = lazy(() => import('./ApiDocumentation'));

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
    // Update URL for bookmarking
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
        </TabsList>

        <TabsContent value="reason-codes">
          <Suspense fallback={<LoadingFallback />}>
            <ReasonCodesWiki />
          </Suspense>
        </TabsContent>

        <TabsContent value="api">
          <Suspense fallback={<LoadingFallback />}>
            <ApiDocumentation />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}

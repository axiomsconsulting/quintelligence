import { useState, useEffect } from 'react';
import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { BookOpen, Code, GraduationCap } from 'lucide-react';
import { useTranslation } from '@/contexts/TranslationContext';

import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';

const ReasonCodesWiki = lazy(() => import('./ReasonCodesWiki'));
const ApiDocumentation = lazy(() => import('./ApiDocumentation'));
const CapstoneHub = lazy(() => import('@/components/docs/CapstoneHub'));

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
  const { t } = useTranslation();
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
    const params = new URLSearchParams();
    params.set('tab', value);
    navigate(`/documentation?${params.toString()}`, { replace: true });
  };

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">{t('docs.title', 'Documentation')}</h1>
        <p className="page-description">
          {t('docs.description', 'Reference guides for reason codes, API integration, and academic research')}
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList>
          <TabsTrigger value="reason-codes" className="gap-2">
            <BookOpen className="h-4 w-4" />
            {t('reasonCodes.title', 'Reason Codes')}
          </TabsTrigger>
          <TabsTrigger value="api" className="gap-2">
            <Code className="h-4 w-4" />
            {t('nav.sub.apiReference', 'API Reference')}
          </TabsTrigger>
          <TabsTrigger value="capstone" className="gap-2">
            <GraduationCap className="h-4 w-4" />
            {t('nav.sub.capstone', 'Capstone')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reason-codes">
          <Suspense fallback={<LoadingFallback />}>
            <ReasonCodesWiki defaultTab={activeTab === 'reason-codes' ? subTabParam || undefined : undefined} />
          </Suspense>
        </TabsContent>

        <TabsContent value="api">
          <Suspense fallback={<LoadingFallback />}>
            <ApiDocumentation defaultTab={activeTab === 'api' ? subTabParam || undefined : undefined} />
          </Suspense>
        </TabsContent>

        <TabsContent value="capstone">
          <Suspense fallback={<LoadingFallback />}>
            <CapstoneHub defaultTab={subTabParam || undefined} />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}

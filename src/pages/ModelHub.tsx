import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Brain, BarChart3, Upload, Calculator, BookOpen, LayoutGrid } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { BulkRecalculationPanel } from '@/components/admin/BulkRecalculationPanel';
import { AlgorithmDocumentation } from '@/components/training/AlgorithmDocumentation';
import { useDashboardConfig } from '@/hooks/useDashboardConfig';
import { DashboardGrid } from '@/components/home/DashboardGrid';
import { DashboardLayoutItem } from '@/lib/card-registry';

const ModelTraining = lazy(() => import('./ModelTraining'));
const MLDashboard = lazy(() => import('./MLDashboard'));
const UnifiedImport = lazy(() => import('./UnifiedImport'));

function LoadingFallback() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
    </div>
  );
}

export default function ModelHub() {
  const location = useLocation();
  const navigate = useNavigate();
  const { layout, saveLayout, isSaving } = useDashboardConfig("model-hub");
  
  const getInitialTab = () => {
    if (location.pathname === '/ml-dashboard') return 'analytics';
    if (location.pathname === '/import') return 'import';
    return 'overview';
  };
  
  const [activeTab, setActiveTab] = useState(getInitialTab());

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    if (value === 'analytics') {
      navigate('/ml-dashboard', { replace: true });
    } else if (value === 'import') {
      navigate('/import', { replace: true });
    } else if (value === 'recalc') {
      navigate('/model-hub', { replace: true });
    } else if (value === 'training') {
      navigate('/model-training', { replace: true });
    } else {
      navigate('/model-hub', { replace: true });
    }
  };

  const handleLayoutChange = (newLayout: DashboardLayoutItem[]) => {
    saveLayout(newLayout);
  };

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Model Hub</h1>
        <p className="page-description">
          Train, monitor, and improve your valuation model
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-6">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview" className="gap-2">
            <LayoutGrid className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="training" className="gap-2">
            <Brain className="h-4 w-4" />
            Training
          </TabsTrigger>
          <TabsTrigger value="analytics" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            Analytics
          </TabsTrigger>
          <TabsTrigger value="import" className="gap-2">
            <Upload className="h-4 w-4" />
            Import Data
          </TabsTrigger>
          <TabsTrigger value="recalc" className="gap-2">
            <Calculator className="h-4 w-4" />
            Recalculate
          </TabsTrigger>
          <TabsTrigger value="algorithm" className="gap-2">
            <BookOpen className="h-4 w-4" />
            Algorithm
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <DashboardGrid
            layout={layout}
            onLayoutChange={handleLayoutChange}
            isSaving={isSaving}
            section="model-hub"
          />
        </TabsContent>

        <TabsContent value="training">
          <Suspense fallback={<LoadingFallback />}>
            <ModelTraining />
          </Suspense>
        </TabsContent>

        <TabsContent value="analytics">
          <Suspense fallback={<LoadingFallback />}>
            <MLDashboard />
          </Suspense>
        </TabsContent>

        <TabsContent value="import">
          <Suspense fallback={<LoadingFallback />}>
            <UnifiedImport />
          </Suspense>
        </TabsContent>

        <TabsContent value="recalc">
          <BulkRecalculationPanel />
        </TabsContent>

        <TabsContent value="algorithm">
          <AlgorithmDocumentation />
        </TabsContent>
      </Tabs>
    </div>
  );
}

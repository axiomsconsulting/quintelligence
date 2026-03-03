import { useState, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { useTranslation } from '@/contexts/TranslationContext';
import { usePagination } from '@/hooks/usePagination';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { Download, Brain, TrendingUp, Database, Loader2, FileText, FileImage, Activity, Target, Percent, Info } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { format } from 'date-fns';

interface ModelVersion {
  id: string;
  name: string;
  version_number: number;
  accuracy_score: number | null;
  mae: number | null;
  rmse: number | null;
  r_squared: number | null;
  is_active: boolean;
  trained_at: string | null;
  training_data_count: number;
}

export function MLPerformanceReports({ defaultSubTab }: { defaultSubTab?: string }) {
  const [isExporting, setIsExporting] = useState<'pdf' | 'png' | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();

  useEffect(() => {
    if (defaultSubTab === 'history') {
      setTimeout(() => {
        historyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  }, [defaultSubTab]);

  const { data: modelVersions, isLoading: versionsLoading } = useQuery({
    queryKey: ['ml-performance-versions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('model_versions')
        .select('*')
        .order('version_number', { ascending: false });
      if (error) throw error;
      return data as ModelVersion[];
    },
  });

  const { data: trainingStats, isLoading: statsLoading } = useQuery({
    queryKey: ['training-data-stats-report'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('training_data')
        .select('data_type, source, created_at');
      if (error) throw error;
      
      const byType: Record<string, number> = {};
      const bySource: Record<string, number> = {};
      data?.forEach(d => {
        byType[d.data_type] = (byType[d.data_type] || 0) + 1;
        bySource[d.source || 'unknown'] = (bySource[d.source || 'unknown'] || 0) + 1;
      });
      
      return { total: data?.length || 0, byType, bySource };
    },
  });

  const activeModel = modelVersions?.find(m => m.is_active);
  const isLoading = versionsLoading || statsLoading;
  const versionPagination = usePagination<ModelVersion>({ items: modelVersions || [], pageSize: 8 });

  const exportReport = async (type: 'pdf' | 'png') => {
    if (!reportRef.current) return;
    setIsExporting(type);
    try {
      const canvas = await html2canvas(reportRef.current, { backgroundColor: '#ffffff', scale: 2, logging: false, useCORS: true });
      if (type === 'png') {
        const link = document.createElement('a');
        link.download = `ml-performance-report-${format(new Date(), 'yyyy-MM-dd')}.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
        toast.success(t('reports.exportPng', 'Report exported as PNG'));
      } else {
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();
        const ratio = Math.min((pdfWidth - 20) / canvas.width, (pdfHeight - 40) / canvas.height);
        pdf.setFontSize(16);
        pdf.text('ML Model Performance Report', pdfWidth / 2, 15, { align: 'center' });
        pdf.setFontSize(10);
        pdf.setTextColor(100);
        pdf.text(`Generated ${format(new Date(), 'PPpp')}`, pdfWidth / 2, 22, { align: 'center' });
        pdf.addImage(imgData, 'PNG', 10, 30, canvas.width * ratio, canvas.height * ratio);
        pdf.save(`ml-performance-report-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
        toast.success(t('reports.exportPdf', 'Report exported as PDF'));
      }
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export report');
    } finally {
      setIsExporting(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (<Skeleton key={i} className="h-32" />))}
        </div>
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section description */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50 border">
        <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
        <div className="text-sm text-muted-foreground">
          <p className="font-medium text-foreground">{t('reports.mlPerformanceTitle', 'ML Performance')}</p>
          <p className="mt-1">
            {t('reports.mlPerformanceDesc', 'Tracks the accuracy and reliability of the valuation model across training iterations. Metrics like MAE, R², and accuracy score help determine whether a model update improved predictions. The training data breakdown shows the volume and provenance of data feeding the model.')}
          </p>
        </div>
      </div>

      {/* Export buttons */}
      <div className="flex gap-2 justify-end">
        <Button variant="outline" onClick={() => exportReport('png')} disabled={!!isExporting} className="gap-2">
          {isExporting === 'png' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileImage className="w-4 h-4" />}
          {t('reports.exportPng', 'Export PNG')}
        </Button>
        <Button variant="outline" onClick={() => exportReport('pdf')} disabled={!!isExporting} className="gap-2">
          {isExporting === 'pdf' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />}
          {t('reports.exportPdf', 'Export PDF')}
        </Button>
      </div>

      {/* Report content */}
      <div ref={reportRef} className="space-y-6 p-4 bg-card rounded-lg border">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold">{t('reports.mlModelOverview', 'ML Model Performance Overview')}</h2>
            <p className="text-sm text-muted-foreground">{t('reports.currentModelMetrics', 'Current model metrics and training data summary')}</p>
          </div>
          {activeModel && (
            <Badge variant="default" className="gap-1">
              <Brain className="w-3 h-3" />
              v{activeModel.version_number} {t('common.active', 'Active')}
            </Badge>
          )}
        </div>

        {/* Active model stats */}
        {activeModel && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1">
                  <Target className="w-3 h-3" />
                  {t('reports.accuracyScore', 'Accuracy Score')}
                </CardDescription>
                <CardTitle className="text-3xl">
                  {activeModel.accuracy_score ? `${(activeModel.accuracy_score * 100).toFixed(1)}%` : 'N/A'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xs text-muted-foreground">
                  {t('reports.accuracyScoreDesc', 'Prediction accuracy — percentage of valuations within acceptable deviation of actual sale prices')}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1">
                  <Activity className="w-3 h-3" />
                  {t('reports.meanAbsoluteError', 'Mean Absolute Error')}
                </CardDescription>
                <CardTitle className="text-3xl">
                  {activeModel.mae ? `€${activeModel.mae.toLocaleString()}` : 'N/A'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xs text-muted-foreground">
                  {t('reports.maeDesc', 'Average deviation in euros between predicted and actual sale prices')}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1">
                  <Percent className="w-3 h-3" />
                  {t('reports.rSquaredScore', 'R² Score')}
                </CardDescription>
                <CardTitle className="text-3xl">
                  {activeModel.r_squared ? activeModel.r_squared.toFixed(3) : 'N/A'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xs text-muted-foreground">
                  {t('reports.varianceExplained', 'Variance explained')}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  {t('reports.trainingDataLabel', 'Training Data')}
                </CardDescription>
                <CardTitle className="text-3xl">
                  {activeModel.training_data_count.toLocaleString()}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-xs text-muted-foreground">
                  {t('reports.dataPointsUsed', 'Data points used')}
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Training data breakdown */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('reports.dataByType', 'Data by Type')}</CardTitle>
              <CardDescription>{t('reports.trainingDataDist', 'Training data distribution')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(trainingStats?.byType || {}).map(([type, count]) => (
                  <div key={type} className="flex items-center justify-between">
                    <span className="text-sm capitalize">{type.replace('_', ' ')}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-primary rounded-full" style={{ width: `${((count as number) / (trainingStats?.total || 1)) * 100}%` }} />
                      </div>
                      <span className="text-sm font-medium w-12 text-right">{(count as number).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('reports.dataBySource', 'Data by Source')}</CardTitle>
              <CardDescription>{t('reports.whereDataOriginated', 'Where training data originated')}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(trainingStats?.bySource || {}).map(([source, count]) => (
                  <div key={source} className="flex items-center justify-between">
                    <span className="text-sm capitalize">{source.replace('_', ' ')}</span>
                    <div className="flex items-center gap-2">
                      <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
                        <div className="h-full bg-secondary rounded-full" style={{ width: `${((count as number) / (trainingStats?.total || 1)) * 100}%` }} />
                      </div>
                      <span className="text-sm font-medium w-12 text-right">{(count as number).toLocaleString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Model version history */}
        <Card ref={historyRef}>
          <CardHeader>
            <CardTitle className="text-base">{t('reports.modelVersionHistory', 'Model Version History')}</CardTitle>
            <CardDescription>{t('reports.perfAcrossIterations', 'Performance across model iterations')}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-2 font-medium">{t('common.version', 'Version')}</th>
                    <th className="text-left py-2 font-medium">{t('common.name', 'Name')}</th>
                    <th className="text-right py-2 font-medium">{t('dashboard.accuracy', 'Accuracy')}</th>
                    <th className="text-right py-2 font-medium">MAE</th>
                    <th className="text-right py-2 font-medium">R²</th>
                    <th className="text-right py-2 font-medium">{t('reports.dataPointsUsed', 'Data Points')}</th>
                    <th className="text-left py-2 font-medium">{t('common.status', 'Status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {versionPagination.paginatedItems.map((version) => (
                    <tr key={version.id} className="border-b last:border-0">
                      <td className="py-2">v{version.version_number}</td>
                      <td className="py-2">{version.name}</td>
                      <td className="py-2 text-right">
                        {version.accuracy_score ? `${(version.accuracy_score * 100).toFixed(1)}%` : 'N/A'}
                      </td>
                      <td className="py-2 text-right">
                        {version.mae ? `€${version.mae.toLocaleString()}` : 'N/A'}
                      </td>
                      <td className="py-2 text-right">{version.r_squared?.toFixed(3) || 'N/A'}</td>
                      <td className="py-2 text-right">{version.training_data_count.toLocaleString()}</td>
                      <td className="py-2">
                        {version.is_active ? (
                          <Badge variant="default" className="text-xs">{t('common.active', 'Active')}</Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs">{t('reports.archived', 'Archived')}</Badge>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationControls
              currentPage={versionPagination.currentPage} totalPages={versionPagination.totalPages} totalItems={versionPagination.totalItems}
              startIndex={versionPagination.startIndex} endIndex={versionPagination.endIndex}
              onFirst={versionPagination.goFirst} onPrev={versionPagination.goPrev} onNext={versionPagination.goNext} onLast={versionPagination.goLast} onGoToPage={versionPagination.goToPage}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

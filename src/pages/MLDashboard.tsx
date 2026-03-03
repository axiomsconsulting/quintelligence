import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  Brain, 
  Target,
  AlertTriangle,
  CheckCircle2,
  TrendingUp, 
  Database, 
  Loader2,
  BarChart3,
  PieChart,
  Clock,
  Scale,
  Shield,
  Info,
  LineChart as LineChartIcon,
  History,
  Award,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { format, subDays, differenceInDays } from "date-fns";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  PieChart as RechartsPC,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend,
  ResponsiveContainer,
  LineChart,
  Line,
  Area,
  AreaChart,
} from "recharts";
import { DataQualityChart } from "@/components/dashboard/DataQualityChart";
import { DashboardExport } from "@/components/dashboard/DashboardExport";
import { VINAuctionQualityAnalytics } from "@/components/analytics/VINAuctionQualityAnalytics";
import { ModelAccuracyTracker } from "@/components/dashboard/ModelAccuracyTracker";
import { useTranslation } from '@/contexts/TranslationContext';

// Types
interface TrainingDataRow {
  id: string;
  data_type: string;
  make: string | null;
  model: string | null;
  year: number | null;
  mileage: number | null;
  condition_rating: number | null;
  actual_price: number | null;
  predicted_price: number | null;
  source: string | null;
  created_at: string;
}

interface ModelVersion {
  id: string;
  name: string;
  version_number: number;
  accuracy_score: number | null;
  mae: number | null;
  rmse: number | null;
  r_squared: number | null;
  training_data_count: number;
  is_active: boolean;
  trained_at: string | null;
}

interface BiasCheck {
  name: string;
  status: 'pass' | 'warning' | 'fail';
  message: string;
  value?: number;
}

// Colors
const CHART_COLORS = ['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];
const STATUS_COLORS = {
  pass: 'hsl(142, 71%, 45%)',
  warning: 'hsl(38, 92%, 50%)',
  fail: 'hsl(0, 84%, 60%)',
};

export default function MLDashboard({ defaultTab }: { defaultTab?: string }) {
  const [selectedTimeRange, setSelectedTimeRange] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const dashboardRef = useRef<HTMLDivElement>(null);
  const { t } = useTranslation();
  const [activeSubTab, setActiveSubTab] = useState(defaultTab || 'quality');

  useEffect(() => {
    if (defaultTab) setActiveSubTab(defaultTab);
  }, [defaultTab]);

  // Fetch training data
  const { data: trainingData, isLoading: dataLoading } = useQuery({
    queryKey: ["ml-dashboard-training-data"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("training_data")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as TrainingDataRow[];
    },
  });

  // Fetch model versions
  const { data: modelVersions, isLoading: versionsLoading } = useQuery({
    queryKey: ["ml-dashboard-model-versions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("model_versions")
        .select("*")
        .order("version_number", { ascending: false });
      if (error) throw error;
      return data as ModelVersion[];
    },
  });

  const activeModel = modelVersions?.find(v => v.is_active);

  // Filter data by time range
  const filteredData = useMemo(() => {
    if (!trainingData) return [];
    
    const now = new Date();
    const cutoffDate = selectedTimeRange === '7d' 
      ? subDays(now, 7)
      : selectedTimeRange === '30d'
        ? subDays(now, 30)
        : selectedTimeRange === '90d'
          ? subDays(now, 90)
          : new Date(0);
    
    return trainingData.filter(d => new Date(d.created_at) >= cutoffDate);
  }, [trainingData, selectedTimeRange]);

  // Calculate bias checks
  const biasChecks = useMemo((): BiasCheck[] => {
    if (!filteredData.length) return [];
    
    const checks: BiasCheck[] = [];
    
    // 1. Manufacturer Diversity
    const makeCounts: Record<string, number> = {};
    filteredData.forEach(row => {
      const make = row.make?.toUpperCase() || 'UNKNOWN';
      makeCounts[make] = (makeCounts[make] || 0) + 1;
    });
    const makeEntries = Object.entries(makeCounts);
    const maxMakeCount = Math.max(...makeEntries.map(([, count]) => count));
    const dominantMakePercent = (maxMakeCount / filteredData.length) * 100;
    
    checks.push({
      name: 'Manufacturer Diversity',
      status: dominantMakePercent > 70 ? 'fail' : dominantMakePercent > 50 ? 'warning' : 'pass',
      message: dominantMakePercent > 70
        ? `${dominantMakePercent.toFixed(0)}% from one manufacturer (heavily skewed)`
        : dominantMakePercent > 50
          ? `${dominantMakePercent.toFixed(0)}% from one manufacturer (moderate skew)`
          : `Good distribution across ${makeEntries.length} manufacturers`,
      value: dominantMakePercent,
    });
    
    // 2. Temporal Coverage
    const years = filteredData.map(row => row.year).filter((y): y is number => y !== null && y > 1990);
    const minYear = Math.min(...years);
    const maxYear = Math.max(...years);
    const yearRange = maxYear - minYear;
    
    checks.push({
      name: 'Temporal Coverage',
      status: yearRange < 3 ? 'warning' : 'pass',
      message: yearRange < 3
        ? `Data spans only ${yearRange} years (${minYear}-${maxYear})`
        : `Good coverage: ${yearRange} years (${minYear}-${maxYear})`,
      value: yearRange,
    });
    
    // 3. Price Distribution
    const prices = filteredData.map(row => row.actual_price).filter((p): p is number => p !== null && p > 0);
    const avgPrice = prices.reduce((a, b) => a + b, 0) / prices.length;
    const highPriceCount = prices.filter(p => p > avgPrice * 2).length;
    const lowPriceCount = prices.filter(p => p < avgPrice * 0.5).length;
    const extremePercent = ((highPriceCount + lowPriceCount) / prices.length) * 100;
    
    checks.push({
      name: 'Price Distribution',
      status: extremePercent > 40 ? 'warning' : 'pass',
      message: extremePercent > 40
        ? `${extremePercent.toFixed(0)}% of prices are extreme outliers`
        : `Balanced distribution around €${avgPrice.toLocaleString()}`,
      value: 100 - extremePercent,
    });
    
    // 4. Data Completeness
    const missingMake = filteredData.filter(row => !row.make).length;
    const missingModel = filteredData.filter(row => !row.model).length;
    const missingYear = filteredData.filter(row => !row.year).length;
    const missingPrice = filteredData.filter(row => !row.actual_price).length;
    const completenessPercent = 100 - ((missingMake + missingModel + missingYear + missingPrice) / (filteredData.length * 4)) * 100;
    
    checks.push({
      name: 'Data Completeness',
      status: completenessPercent < 80 ? 'fail' : completenessPercent < 95 ? 'warning' : 'pass',
      message: completenessPercent < 80
        ? `Only ${completenessPercent.toFixed(0)}% complete (critical gaps)`
        : completenessPercent < 95
          ? `${completenessPercent.toFixed(0)}% complete (minor gaps)`
          : `${completenessPercent.toFixed(0)}% complete`,
      value: completenessPercent,
    });
    
    // 5. Sample Size
    const sampleSize = filteredData.length;
    checks.push({
      name: 'Sample Size',
      status: sampleSize < 50 ? 'warning' : sampleSize < 200 ? 'pass' : 'pass',
      message: sampleSize < 50
        ? `Only ${sampleSize} records (limited reliability)`
        : sampleSize < 200
          ? `${sampleSize} records (adequate)`
          : `${sampleSize} records (good sample size)`,
      value: Math.min(100, (sampleSize / 200) * 100),
    });
    
    // 6. Source Diversity
    const sourceCounts: Record<string, number> = {};
    filteredData.forEach(row => {
      const source = row.source?.toLowerCase() || 'unknown';
      sourceCounts[source] = (sourceCounts[source] || 0) + 1;
    });
    const sourceCount = Object.keys(sourceCounts).length;
    
    checks.push({
      name: 'Source Diversity',
      status: sourceCount <= 1 ? 'warning' : 'pass',
      message: sourceCount <= 1
        ? 'Single data source (potential systematic bias)'
        : `${sourceCount} different sources`,
      value: Math.min(100, sourceCount * 25),
    });
    
    return checks;
  }, [filteredData]);

  // Calculate chart data
  const makeDistribution = useMemo(() => {
    if (!filteredData.length) return [];
    
    const counts: Record<string, number> = {};
    filteredData.forEach(row => {
      const make = row.make || 'Unknown';
      counts[make] = (counts[make] || 0) + 1;
    });
    
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);
  }, [filteredData]);

  const yearDistribution = useMemo(() => {
    if (!filteredData.length) return [];
    
    const counts: Record<number, number> = {};
    filteredData.forEach(row => {
      if (row.year && row.year > 1990) {
        counts[row.year] = (counts[row.year] || 0) + 1;
      }
    });
    
    return Object.entries(counts)
      .map(([year, count]) => ({ year: parseInt(year), count }))
      .sort((a, b) => a.year - b.year);
  }, [filteredData]);

  const priceByYear = useMemo(() => {
    if (!filteredData.length) return [];
    
    const yearData: Record<number, { total: number; count: number }> = {};
    filteredData.forEach(row => {
      if (row.year && row.year > 1990 && row.actual_price && row.actual_price > 0) {
        if (!yearData[row.year]) {
          yearData[row.year] = { total: 0, count: 0 };
        }
        yearData[row.year].total += row.actual_price;
        yearData[row.year].count += 1;
      }
    });
    
    return Object.entries(yearData)
      .map(([year, data]) => ({
        year: parseInt(year),
        avgPrice: Math.round(data.total / data.count),
      }))
      .sort((a, b) => a.year - b.year);
  }, [filteredData]);

  const temporalDistribution = useMemo(() => {
    if (!filteredData.length) return [];
    
    const now = new Date();
    const buckets = [
      { label: '0-30 days', min: 0, max: 30, count: 0, weight: 0.95 },
      { label: '31-60 days', min: 31, max: 60, count: 0, weight: 0.85 },
      { label: '61-90 days', min: 61, max: 90, count: 0, weight: 0.74 },
      { label: '91-180 days', min: 91, max: 180, count: 0, weight: 0.55 },
      { label: '181-365 days', min: 181, max: 365, count: 0, weight: 0.30 },
      { label: '365+ days', min: 366, max: Infinity, count: 0, weight: 0.10 },
    ];
    
    filteredData.forEach(row => {
      const daysAgo = differenceInDays(now, new Date(row.created_at));
      const bucket = buckets.find(b => daysAgo >= b.min && daysAgo <= b.max);
      if (bucket) bucket.count += 1;
    });
    
    return buckets.map(b => ({
      name: b.label,
      count: b.count,
      weight: (b.weight * 100).toFixed(0) + '%',
    }));
  }, [filteredData]);

  const modelPerformanceHistory = useMemo(() => {
    if (!modelVersions) return [];
    
    return modelVersions
      .filter(v => v.accuracy_score !== null)
      .map(v => ({
        version: `v${v.version_number}`,
        accuracy: Number(v.accuracy_score) * 100,
        mae: Number(v.mae) || 0,
        rmse: Number(v.rmse) || 0,
        rSquared: Number(v.r_squared) || 0,
        dataPoints: v.training_data_count,
      }))
      .reverse();
  }, [modelVersions]);

  const overallScore = useMemo(() => {
    if (!biasChecks.length) return 0;
    
    const passCount = biasChecks.filter(c => c.status === 'pass').length;
    const warningCount = biasChecks.filter(c => c.status === 'warning').length;
    
    return Math.round(((passCount * 100) + (warningCount * 50)) / biasChecks.length);
  }, [biasChecks]);

  const isLoading = dataLoading || versionsLoading;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title">ML Training Dashboard</h1>
            <p className="page-description">
              Visualize training data quality, bias analysis, and model performance metrics
            </p>
          </div>
          <DashboardExport targetRef={dashboardRef} filename="ml-dashboard-report" />
        </div>
      </header>

      <div ref={dashboardRef}>

      {/* Time Range Selector */}
      <div className="flex gap-2 mb-6">
        {(['7d', '30d', '90d', 'all'] as const).map(range => (
          <button
            key={range}
            onClick={() => setSelectedTimeRange(range)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              selectedTimeRange === range
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted hover:bg-muted/80 text-muted-foreground'
            }`}
          >
            {range === '7d' ? t('ml.last7Days', 'Last 7 Days') : range === '30d' ? t('ml.last30Days', 'Last 30 Days') : range === '90d' ? t('ml.last90Days', 'Last 90 Days') : t('ml.allTime', 'All Time')}
          </button>
        ))}
      </div>

      {/* Top Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-primary/10">
              <Database className="w-5 h-5 text-primary" />
            </div>
            <span className="text-sm text-muted-foreground">{t('models.trainingData', 'Training Data')}</span>
          </div>
          <p className="text-2xl font-bold font-mono">{filteredData.length.toLocaleString()}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {t('ml.recordsInSelection', 'records in selection')}
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-emerald-500/10">
              <Target className="w-5 h-5 text-emerald-500" />
            </div>
            <span className="text-sm text-muted-foreground">{t('dashboard.qualityScore', 'Data Quality Score')}</span>
          </div>
          <p className="text-2xl font-bold font-mono">{overallScore}%</p>
          <Progress value={overallScore} className="h-2 mt-2" />
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-amber-500/10">
              <BarChart3 className="w-5 h-5 text-amber-500" />
            </div>
            <span className="text-sm text-muted-foreground">{t('models.isActive', 'Active Model')}</span>
          </div>
          <p className="text-2xl font-bold">{activeModel?.name || t('common.none', 'None')}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {activeModel?.accuracy_score 
              ? `${(Number(activeModel.accuracy_score) * 100).toFixed(1)}% ${t('models.accuracy', 'accuracy')}`
              : t('ml.noModelTrained', 'No model trained')}
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-blue-500/10">
              <TrendingUp className="w-5 h-5 text-blue-500" />
            </div>
            <span className="text-sm text-muted-foreground">{t('ml.modelVersions', 'Model Versions')}</span>
          </div>
          <p className="text-2xl font-bold font-mono">{modelVersions?.length || 0}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {t('ml.trainedModels', 'trained models')}
          </p>
        </div>
      </div>

      <Tabs value={activeSubTab} onValueChange={setActiveSubTab} className="space-y-6">
        <TabsList className="flex-wrap">
          <TabsTrigger value="quality" className="gap-2">
            <Shield className="w-4 h-4" />
            {t('models.dataQuality', 'Data Quality')}
          </TabsTrigger>
          <TabsTrigger value="import-quality" className="gap-2">
            <LineChartIcon className="w-4 h-4" />
            {t('models.importQuality', 'Import Quality')}
          </TabsTrigger>
          <TabsTrigger value="auction-quality" className="gap-2">
            <Award className="w-4 h-4" />
            {t('models.vinQuality', 'VIN Quality')}
          </TabsTrigger>
          <TabsTrigger value="distribution" className="gap-2">
            <PieChart className="w-4 h-4" />
            {t('models.distribution', 'Distribution')}
          </TabsTrigger>
          <TabsTrigger value="temporal" className="gap-2">
            <Clock className="w-4 h-4" />
            {t('models.temporalBias', 'Temporal Bias')}
          </TabsTrigger>
          <TabsTrigger value="performance" className="gap-2">
            <Brain className="w-4 h-4" />
            {t('models.modelPerformance', 'Model Performance')}
          </TabsTrigger>
          <TabsTrigger value="accuracy-tracker" className="gap-2">
            <Target className="w-4 h-4" />
            {t('models.accuracyTracker', 'Accuracy Tracker')}
          </TabsTrigger>
        </TabsList>

        {/* Import Quality Tab */}
        <TabsContent value="import-quality">
          <DataQualityChart data={filteredData} timeRange={selectedTimeRange} />
        </TabsContent>

        {/* VIN Auction Quality Tab */}
        <TabsContent value="auction-quality">
          <VINAuctionQualityAnalytics />
        </TabsContent>

        {/* Data Quality Tab */}
        <TabsContent value="quality">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bias Checks */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Scale className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Bias & Quality Checks</h2>
              </div>
              
              <div className="space-y-4">
                {biasChecks.map((check, index) => (
                  <div key={index} className="p-4 rounded-lg bg-muted/50">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {check.status === 'pass' ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                        ) : check.status === 'warning' ? (
                          <AlertTriangle className="w-5 h-5 text-amber-500" />
                        ) : (
                          <AlertTriangle className="w-5 h-5 text-destructive" />
                        )}
                        <span className="font-medium">{check.name}</span>
                      </div>
                      <Badge variant={check.status === 'pass' ? 'default' : check.status === 'warning' ? 'secondary' : 'destructive'}>
                        {check.status.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{check.message}</p>
                    {check.value !== undefined && (
                      <Progress 
                        value={check.value} 
                        className="h-1.5 mt-2"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Ethics & Fairness */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-emerald-500/10">
                  <Shield className="w-5 h-5 text-emerald-500" />
                </div>
                <h2 className="text-lg font-semibold">Ethics & Fairness</h2>
              </div>
              
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <div className="flex items-center gap-2 mb-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    <span className="font-medium">No Demographic Identifiers</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Training data contains no geographic or demographic identifiers that could cause unfair discrimination.
                  </p>
                </div>
                
                <div className="p-4 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2 mb-2">
                    <Info className="w-5 h-5 text-blue-500" />
                    <span className="font-medium">Price Normalization</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    All bundle prices are normalized to price_per_unit before training to ensure fair comparison.
                  </p>
                </div>
                
                <div className="p-4 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2 mb-2">
                    <Info className="w-5 h-5 text-blue-500" />
                    <span className="font-medium">Scrap Regime Separation</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Scrap vehicles are treated as a separate pricing regime with flat-rate valuation to prevent model confusion.
                  </p>
                </div>
                
                <div className="p-4 rounded-lg bg-muted/50">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="w-5 h-5 text-blue-500" />
                    <span className="font-medium">Temporal Bias Applied</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Recent sales are weighted more heavily (exponential decay) to reflect current market conditions.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Distribution Tab */}
        <TabsContent value="distribution">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Make Distribution */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <PieChart className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Manufacturer Distribution</h2>
              </div>
              
              <ResponsiveContainer width="100%" height={300}>
                <RechartsPC>
                  <Pie
                    data={makeDistribution}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    outerRadius={100}
                    fill="hsl(var(--primary))"
                    dataKey="value"
                  >
                    {makeDistribution.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </RechartsPC>
              </ResponsiveContainer>
            </div>

            {/* Year Distribution */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-blue-500/10">
                  <BarChart3 className="w-5 h-5 text-blue-500" />
                </div>
                <h2 className="text-lg font-semibold">Year Distribution</h2>
              </div>
              
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={yearDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="year" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <RechartsTooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--background))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Average Price by Year */}
            <div className="stat-card col-span-full">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-emerald-500/10">
                  <TrendingUp className="w-5 h-5 text-emerald-500" />
                </div>
                <h2 className="text-lg font-semibold">Average Price by Year</h2>
                <Tooltip>
                  <TooltipTrigger>
                    <Info className="w-4 h-4 text-muted-foreground" />
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Shows depreciation curve - newer vehicles command higher prices</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={priceByYear}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="year" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis 
                    tick={{ fill: 'hsl(var(--muted-foreground))' }}
                    tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`}
                  />
                  <RechartsTooltip 
                    formatter={(value: number) => [`€${value.toLocaleString()}`, 'Avg Price']}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--background))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="avgPrice" 
                    stroke="hsl(var(--primary))" 
                    fill="hsl(var(--primary))"
                    fillOpacity={0.2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </TabsContent>

        {/* Temporal Bias Tab */}
        <TabsContent value="temporal">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Temporal Distribution */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Clock className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Data Age Distribution</h2>
              </div>
              
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={temporalDistribution} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis dataKey="name" type="category" tick={{ fill: 'hsl(var(--muted-foreground))' }} width={100} />
                  <RechartsTooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--background))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Temporal Weights Explanation */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-amber-500/10">
                  <Scale className="w-5 h-5 text-amber-500" />
                </div>
                <h2 className="text-lg font-semibold">Temporal Weighting Applied</h2>
              </div>
              
              <div className="space-y-3">
                {temporalDistribution.map((bucket, index) => (
                  <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                    <div>
                      <span className="font-medium">{bucket.name}</span>
                      <span className="text-sm text-muted-foreground ml-2">({bucket.count} records)</span>
                    </div>
                    <Badge variant={index < 2 ? 'default' : index < 4 ? 'secondary' : 'outline'}>
                      {bucket.weight} weight
                    </Badge>
                  </div>
                ))}
              </div>
              
              <div className="mt-6 p-4 rounded-lg bg-blue-500/10 border border-blue-500/20">
                <h4 className="font-medium text-blue-600 dark:text-blue-400 mb-2">How Temporal Bias Works</h4>
                <p className="text-sm text-muted-foreground">
                  The valuation engine applies exponential decay weighting (e^(-0.003 × days_ago)) to give more importance to recent sales. 
                  This ensures predictions reflect current market conditions rather than outdated historical data.
                </p>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Model Performance Tab */}
        <TabsContent value="performance">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Accuracy Over Versions */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-emerald-500/10">
                  <Target className="w-5 h-5 text-emerald-500" />
                </div>
                <h2 className="text-lg font-semibold">Accuracy Over Versions</h2>
              </div>
              
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={modelPerformanceHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="version" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis 
                    domain={[0, 100]} 
                    tick={{ fill: 'hsl(var(--muted-foreground))' }}
                    tickFormatter={(value) => `${value}%`}
                  />
                  <RechartsTooltip 
                    formatter={(value: number) => [`${value.toFixed(1)}%`, 'Accuracy']}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--background))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Line 
                    type="monotone" 
                    dataKey="accuracy" 
                    stroke="hsl(142, 71%, 45%)" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(142, 71%, 45%)', strokeWidth: 2 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Error Metrics */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-amber-500/10">
                  <BarChart3 className="w-5 h-5 text-amber-500" />
                </div>
                <h2 className="text-lg font-semibold">Error Metrics (MAE)</h2>
              </div>
              
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={modelPerformanceHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="version" tick={{ fill: 'hsl(var(--muted-foreground))' }} />
                  <YAxis 
                    tick={{ fill: 'hsl(var(--muted-foreground))' }}
                    tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`}
                  />
                  <RechartsTooltip 
                    formatter={(value: number) => [`€${value.toLocaleString()}`, 'MAE']}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--background))', 
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px'
                    }} 
                  />
                  <Bar dataKey="mae" fill="hsl(38, 92%, 50%)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Current Model Details */}
            {activeModel && (
              <div className="stat-card col-span-full">
                <div className="flex items-center gap-3 mb-6">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Brain className="w-5 h-5 text-primary" />
                  </div>
                  <h2 className="text-lg font-semibold">Active Model Details</h2>
                  <Badge variant="default">Active</Badge>
                </div>
                
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div className="p-4 rounded-lg bg-muted/50 text-center">
                    <p className="text-sm text-muted-foreground mb-1">Accuracy</p>
                    <p className="text-2xl font-bold font-mono text-emerald-500">
                      {activeModel.accuracy_score 
                        ? `${(Number(activeModel.accuracy_score) * 100).toFixed(1)}%`
                        : '-'}
                    </p>
                  </div>
                  
                  <div className="p-4 rounded-lg bg-muted/50 text-center">
                    <p className="text-sm text-muted-foreground mb-1">MAE</p>
                    <p className="text-2xl font-bold font-mono">
                      €{activeModel.mae ? Number(activeModel.mae).toLocaleString() : '-'}
                    </p>
                  </div>
                  
                  <div className="p-4 rounded-lg bg-muted/50 text-center">
                    <p className="text-sm text-muted-foreground mb-1">RMSE</p>
                    <p className="text-2xl font-bold font-mono">
                      €{activeModel.rmse ? Number(activeModel.rmse).toLocaleString() : '-'}
                    </p>
                  </div>
                  
                  <div className="p-4 rounded-lg bg-muted/50 text-center">
                    <p className="text-sm text-muted-foreground mb-1">R²</p>
                    <p className="text-2xl font-bold font-mono">
                      {activeModel.r_squared ? Number(activeModel.r_squared).toFixed(4) : '-'}
                    </p>
                  </div>
                </div>
                
                <div className="mt-6 flex items-center gap-4 text-sm text-muted-foreground">
                  <span>Trained on {activeModel.training_data_count} data points</span>
                  <span>•</span>
                  <span>
                    {activeModel.trained_at 
                      ? format(new Date(activeModel.trained_at), "MMMM d, yyyy 'at' HH:mm")
                      : 'Not trained yet'}
                  </span>
                </div>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Accuracy Tracker Tab */}
        <TabsContent value="accuracy-tracker">
          <ModelAccuracyTracker />
        </TabsContent>
      </Tabs>
      </div>
    </div>
  );
}

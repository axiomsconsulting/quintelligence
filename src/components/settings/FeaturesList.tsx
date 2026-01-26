import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  LayoutDashboard,
  Calculator,
  Database,
  Upload,
  BookOpen,
  Code,
  Brain,
  BarChart3,
  Users,
  Settings,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  Clock,
  Layers
} from 'lucide-react';

interface Feature {
  id: string;
  name: string;
  description: string;
  category: 'core' | 'analytics' | 'admin' | 'integration';
  status: 'stable' | 'beta' | 'new';
  icon: React.ReactNode;
  subFeatures?: string[];
}

const FEATURES: Feature[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    description: 'Overview of fleet statistics, recent valuations, and key metrics',
    category: 'core',
    status: 'stable',
    icon: <LayoutDashboard className="h-5 w-5" />,
    subFeatures: [
      'Total fleet overview',
      'Recent valuation cards',
      'Data quality chart',
      'Export capabilities'
    ]
  },
  {
    id: 'valuation',
    name: 'Valuation Engine',
    description: 'ML-powered bus valuation with real-time price calculations',
    category: 'core',
    status: 'stable',
    icon: <Calculator className="h-5 w-5" />,
    subFeatures: [
      'Real-time valuation with ML factors',
      'Price waterfall visualization',
      'Inline what-if scenarios',
      'Feature influence panel',
      'Predictor bubble chart analytics',
      'PDF export with full report',
      'Valuation history tracking',
      'Auto-save to history'
    ]
  },
  {
    id: 'comparables',
    name: 'Comparables Database',
    description: 'Scraped bus listings from EU auction sites for market comparison',
    category: 'core',
    status: 'stable',
    icon: <Database className="h-5 w-5" />,
    subFeatures: [
      'EU bus auction site integration',
      'Automated weekly scraping',
      'Firecrawl-powered data extraction',
      'Deduplication panel',
      'Schedule settings'
    ]
  },
  {
    id: 'import',
    name: 'Data Import',
    description: 'Unified import system for CSV, JSON, and bulk uploads',
    category: 'core',
    status: 'stable',
    icon: <Upload className="h-5 w-5" />,
    subFeatures: [
      'CSV/JSON file support',
      'Batch progress tracking',
      'Validation preview',
      'Import history with revert',
      'ML-relevant rows preview'
    ]
  },
  {
    id: 'reason-codes',
    name: 'Reason Codes Wiki',
    description: 'Reference documentation for valuation adjustment factors',
    category: 'core',
    status: 'stable',
    icon: <BookOpen className="h-5 w-5" />,
    subFeatures: [
      'Categorized reason codes',
      'Price impact ranges',
      'ML weight indicators',
      'Searchable documentation'
    ]
  },
  {
    id: 'api-docs',
    name: 'API Documentation',
    description: 'Developer reference for REST API endpoints',
    category: 'integration',
    status: 'stable',
    icon: <Code className="h-5 w-5" />,
    subFeatures: [
      'Endpoint documentation',
      'Request/response examples',
      'Authentication guide'
    ]
  },
  {
    id: 'model-training',
    name: 'Model Training',
    description: 'Train and manage ML model versions with quality checks',
    category: 'analytics',
    status: 'stable',
    icon: <Brain className="h-5 w-5" />,
    subFeatures: [
      'Actual sale outcomes input',
      'New comparable sales',
      'Manual adjustments',
      'AI-powered bias checks',
      'Bulk training upload',
      'Data quality filters'
    ]
  },
  {
    id: 'ml-dashboard',
    name: 'ML Dashboard',
    description: 'Comprehensive analytics for model performance and data quality',
    category: 'analytics',
    status: 'stable',
    icon: <BarChart3 className="h-5 w-5" />,
    subFeatures: [
      'Data quality scoring',
      'Import quality metrics',
      'VIN auction quality',
      'Manufacturer distribution',
      'Temporal bias analysis',
      'Model performance charts',
      'Accuracy tracker (MAE, R²)'
    ]
  },
  {
    id: 'user-management',
    name: 'User Management',
    description: 'Role-based access control and user administration',
    category: 'admin',
    status: 'stable',
    icon: <Users className="h-5 w-5" />,
    subFeatures: [
      'Admin/User roles',
      'Profile management',
      'Audit logging',
      'Protected routes'
    ]
  },
  {
    id: 'settings',
    name: 'Settings',
    description: 'Application configuration and customization',
    category: 'admin',
    status: 'stable',
    icon: <Settings className="h-5 w-5" />,
    subFeatures: [
      'Branding customization',
      'Theme management',
      'Multi-language support',
      'Notification preferences',
      'Data export',
      'Version history'
    ]
  }
];

const getCategoryBadge = (category: Feature['category']) => {
  switch (category) {
    case 'core': return <Badge variant="default">Core</Badge>;
    case 'analytics': return <Badge variant="secondary">Analytics</Badge>;
    case 'admin': return <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20">Admin</Badge>;
    case 'integration': return <Badge variant="outline">Integration</Badge>;
  }
};

const getStatusIcon = (status: Feature['status']) => {
  switch (status) {
    case 'stable': return <CheckCircle2 className="h-4 w-4 text-green-500" />;
    case 'beta': return <Clock className="h-4 w-4 text-amber-500" />;
    case 'new': return <Sparkles className="h-4 w-4 text-primary" />;
  }
};

interface FeaturesListProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function FeaturesList({ onRefresh, isRefreshing }: FeaturesListProps) {
  const totalSubFeatures = FEATURES.reduce((acc, f) => acc + (f.subFeatures?.length || 0), 0);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Layers className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Application Features</CardTitle>
              <CardDescription>
                {FEATURES.length} modules • {totalSubFeatures} capabilities
              </CardDescription>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] pr-4">
          <div className="grid gap-4">
            {FEATURES.map((feature) => (
              <div
                key={feature.id}
                className="rounded-lg border bg-card p-4 hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      {feature.icon}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{feature.name}</h3>
                        {getStatusIcon(feature.status)}
                      </div>
                      <p className="text-sm text-muted-foreground">{feature.description}</p>
                    </div>
                  </div>
                  {getCategoryBadge(feature.category)}
                </div>
                {feature.subFeatures && feature.subFeatures.length > 0 && (
                  <div className="pl-12">
                    <div className="flex flex-wrap gap-2">
                      {feature.subFeatures.map((sub, idx) => (
                        <Badge key={idx} variant="outline" className="text-xs font-normal">
                          {sub}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

export { FEATURES };

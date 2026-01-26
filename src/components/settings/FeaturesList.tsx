import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  LayoutDashboard,
  Calculator,
  Database,
  BookOpen,
  Brain,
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
      'Academic reserve pricing strategies',
      'Strategy explainer with research citations',
      'Interactive U-shaped outcome curve',
      'Sale probability visualization',
      'PDF export with full report',
      'Valuation history tracking',
      'Auto-save to history'
    ]
  },
  {
    id: 'reserve-pricing',
    name: 'Reserve Pricing Advisor',
    description: 'Academic research-backed reserve price optimization',
    category: 'analytics',
    status: 'new',
    icon: <Sparkles className="h-5 w-5" />,
    subFeatures: [
      'Competition strategy (70% reserve)',
      'Balanced strategy (85% reserve)',
      'Reference strategy (100% reserve)',
      'Premium strategy (110% reserve)',
      'U-shaped relationship visualization',
      'Sale probability vs reserve chart',
      'Clickable strategy navigation',
      'Han et al. 2021 research integration'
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
    id: 'reports',
    name: 'Reports Center',
    description: 'Consolidated reporting hub with export and email scheduling',
    category: 'core',
    status: 'new',
    icon: <Layers className="h-5 w-5" />,
    subFeatures: [
      'Valuation reports with search and filters',
      'Dashboard analytics export',
      'ML performance reports',
      'Scheduled email delivery',
      'Bulk PDF export'
    ]
  },
  {
    id: 'documentation',
    name: 'Documentation',
    description: 'Consolidated reference for reason codes and API integration',
    category: 'core',
    status: 'stable',
    icon: <BookOpen className="h-5 w-5" />,
    subFeatures: [
      'Reason codes wiki',
      'Price impact ranges',
      'ML weight indicators',
      'API endpoint documentation',
      'Request/response examples',
      'Authentication guide'
    ]
  },
  {
    id: 'model-hub',
    name: 'Model Hub',
    description: 'Unified training, analytics, and import for ML model management',
    category: 'analytics',
    status: 'stable',
    icon: <Brain className="h-5 w-5" />,
    subFeatures: [
      'Model training with quality checks',
      'Actual sale outcomes input',
      'ML Dashboard analytics',
      'Data quality scoring',
      'Import quality metrics',
      'Accuracy tracker (MAE, R²)',
      'Data import system',
      'Batch progress tracking'
    ]
  },
  {
    id: 'settings',
    name: 'Settings',
    description: 'Application configuration, user management, and customization',
    category: 'admin',
    status: 'stable',
    icon: <Settings className="h-5 w-5" />,
    subFeatures: [
      'Branding customization',
      'Theme management',
      'Layout toggle (sidebar/top nav)',
      'Mobile responsive design',
      'User management (admin)',
      'Role-based access control',
      'Audit logging',
      'Multi-language support',
      'Notification preferences',
      'Data export',
      'Version history & features'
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

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  LayoutDashboard,
  Calculator,
  Database,
  BookOpen,
  Brain,
  Settings,
  Sparkles,
  CheckCircle2,
  Clock,
  Layers,
  Info,
  PanelLeft,
  Palette,
  Globe,
  Wifi,
  ExternalLink
} from 'lucide-react';
import { useBranding } from '@/contexts/BrandingContext';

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
    description: 'Personalised command centre with customisable card layout, quick-action bar, and key metrics',
    category: 'core',
    status: 'stable',
    icon: <LayoutDashboard className="h-5 w-5" />,
    subFeatures: [
      'Customisable card-based layout (drag & drop)',
      'Quick-action header (New Valuation, Import Data)',
      'Data quality chart',
      'Model accuracy tracker',
      'Export capabilities',
      'Role-based onboarding templates'
    ]
  },
  {
    id: 'valuation',
    name: 'Valuation Engine',
    description: 'Champion-Challenger multi-strategy valuation with MSRP, comparable market, and AI estimates shown side-by-side',
    category: 'core',
    status: 'stable',
    icon: <Calculator className="h-5 w-5" />,
    subFeatures: [
      'Champion-Challenger: 3 strategies (MSRP, Comparable, AI) run in parallel',
      'Consensus selection with 25% agreement threshold',
      'All strategy prices shown side-by-side with winner badge',
      'Comparable market pricing from auction history & scraped data',
      'AI market estimate via Gemini (European bus market context)',
      'Fuzzy MSRP matching (exact, partial, token-overlap similarity)',
      'Inspector Override for manual price adjustment',
      'Scrap vehicle detection with visual SCRAP stamp',
      'Grouped form with progress tracker',
      'Price waterfall visualisation',
      'What-if scenario comparison',
      'Feature influence panel',
      'Academic reserve pricing strategies',
      'Fleet valuation mode',
      'PDF export with full report',
      'Valuation history tracking'
    ]
  },
  {
    id: 'reserve-pricing',
    name: 'Reserve Pricing Advisor',
    description: 'Academic research-backed reserve price optimisation with interactive strategy matrix',
    category: 'analytics',
    status: 'stable',
    icon: <Sparkles className="h-5 w-5" />,
    subFeatures: [
      'Competition, Balanced, Reference & Premium strategies',
      'U-shaped relationship visualisation',
      'Sale probability vs reserve chart',
      'Han et al. 2021 research integration'
    ]
  },
  {
    id: 'comparables',
    name: 'Comparables Database',
    description: 'Scraped bus listings from 9 EU auction sites with advanced filtering, sorting, and data quality scoring',
    category: 'core',
    status: 'stable',
    icon: <Database className="h-5 w-5" />,
    subFeatures: [
      'EU bus auction site integration (Fleequid, TruckScout24, etc.)',
      'Automated weekly scraping via Firecrawl',
      'Advanced multi-filter browsing with pagination',
      'Deduplication panel',
      'Schedule settings',
      'Export to ML training data',
      'MSRP Reference Database with AI-populated pricing and images',
      'Tab icons matching navigation'
    ]
  },
  {
    id: 'reports',
    name: 'Reports Centre',
    description: 'Consolidated reporting hub with valuation, analytics, ML performance, and scheduled reports',
    category: 'core',
    status: 'stable',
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
    description: 'Consolidated reference for reason codes, API integration, and branded endpoint display',
    category: 'core',
    status: 'stable',
    icon: <BookOpen className="h-5 w-5" />,
    subFeatures: [
      'Reason codes wiki with impact ranges',
      'ML weight indicators',
      'API endpoint documentation with live tester',
      'Branded API URL display',
      'Authentication guide'
    ]
  },
  {
    id: 'model-hub',
    name: 'Model Hub',
    description: 'Unified training, analytics, import, bulk recalculation with champion-challenger, and algorithm docs',
    category: 'analytics',
    status: 'stable',
    icon: <Brain className="h-5 w-5" />,
    subFeatures: [
      'Model training with quality checks',
      'ML Dashboard analytics (MAE, R², RMSE)',
      'Unified data import system',
      'Bulk recalculation with champion-challenger engine',
      'Algorithm documentation',
      'Training data management'
    ]
  },
  {
    id: 'navigation',
    name: 'Adaptive Navigation',
    description: 'Three layout modes with transparent sidebar, bottom nav, and top nav — all with sub-menu support',
    category: 'core',
    status: 'new',
    icon: <PanelLeft className="h-5 w-5" />,
    subFeatures: [
      'Transparent glass sidebar with pin-to-lock',
      'Mobile-style bottom navigation with upward sub-menus',
      'Horizontal top navigation with desktop text labels',
      'Route transition progress bar',
      'Sub-menu toggle setting',
      'Layout mode persisted to database'
    ]
  },
  {
    id: 'branding',
    name: 'White-Label Branding',
    description: 'Complete white-labelling with dynamic theming, logo, favicon, and Firecrawl-powered theme extraction',
    category: 'admin',
    status: 'stable',
    icon: <Palette className="h-5 w-5" />,
    subFeatures: [
      'App name, client name, tagline customisation',
      'Logo and favicon upload',
      'Multi-theme management with one-click activation',
      'Firecrawl website theme extraction',
      'Dynamic Google Fonts loading',
      'HSL colour system with dark mode support'
    ]
  },
  {
    id: 'i18n',
    name: 'Multi-Language Support',
    description: 'Database-driven translation engine with configurable default language',
    category: 'integration',
    status: 'stable',
    icon: <Globe className="h-5 w-5" />,
    subFeatures: [
      'English and Italian support',
      'Database-managed translation keys',
      'Admin-configurable default language',
      'Fallback to English for missing keys'
    ]
  },
  {
    id: 'settings',
    name: 'Settings & Admin',
    description: 'Application configuration, user management, role-based access, and audit logging',
    category: 'admin',
    status: 'stable',
    icon: <Settings className="h-5 w-5" />,
    subFeatures: [
      'User management with invitation system',
      'Role-based access control (Admin, Superuser, User)',
      'Audit logging',
      'Notification preferences',
      'Data export & management',
      'Sortable development log',
      'Version history with credit tracking'
    ]
  },
  {
    id: 'air-control',
    name: 'Speaker Air Control',
    description: 'Remote-control any active demo from another device using a 4-digit PIN — no login required',
    category: 'integration',
    status: 'new',
    icon: <Wifi className="h-5 w-5" />,
    subFeatures: [
      '4-digit PIN code pairing',
      'Cross-device realtime control',
      'Full speaker controls (steps, timer, notes)',
      'No authentication required',
      'Auto-shrink popup when remotely controlled'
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

export function FeaturesList() {
  const { branding } = useBranding();
  const totalSubFeatures = FEATURES.reduce((acc, f) => acc + (f.subFeatures?.length || 0), 0);
  const appName = branding?.app_name || 'BusValue';

  return (
    <div className="space-y-6">
      {/* About Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Info className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">About {appName}</CardTitle>
              <CardDescription>
                v4.1.0 • Built with Lovable
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground leading-relaxed mb-4">
            <strong>{appName}</strong> is an intelligent bus valuation platform powered by a Champion-Challenger 
            engine that runs three independent pricing strategies — MSRP depreciation anchored to a curated 
            2025/2026 reference database, comparable market analysis, and AI-driven market estimates — 
            selecting the most accurate result automatically.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed mb-4">
            Designed for fleet operators, auction houses, and asset managers, the platform ingests data from 
            9 European auction sites, trains pricing models on real sale outcomes, and provides detailed 
            valuations with all strategy prices shown side-by-side, confidence scores, and reason codes 
            explaining every price adjustment.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed mb-4">
            The application is fully white-labelled with dynamic theming, role-based access control, and 
            pre-populated AI translations across 18 international languages — making it suitable for 
            deployment as a branded tool for any organisation in the vehicle remarketing space.
          </p>
          <p className="text-sm text-muted-foreground leading-relaxed mb-4">
            A 54-step Feature Discovery system provides an automated guided journey through every capability, 
            organised into five proficiency tiers from Newcomer to Master, with smart navigation, 
            modal auto-dismiss, and user-interaction-aware pause/resume.
          </p>
          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-xs font-medium text-foreground mb-1">Contributors</p>
            <p className="text-xs text-muted-foreground">
              Swapnil Kashyap · Louis Volschenk · Anneke Heckroodt · Tusar Patel · Georgio Celestre
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Air Control Quick Link */}
      <Card>
        <CardContent className="py-4">
          <a
            href="/air"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 p-3 rounded-lg border border-primary/20 bg-primary/5 hover:bg-primary/10 transition-colors"
          >
            <div className="p-2 rounded-lg bg-primary/10">
              <Wifi className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-foreground">Speaker Air Control</p>
              <p className="text-xs text-muted-foreground">Remote-control any active demo from another device — open /air and enter the 4-digit PIN</p>
            </div>
            <ExternalLink className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          </a>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Layers className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Feature Catalogue</CardTitle>
              <CardDescription>
                {FEATURES.length} modules • {totalSubFeatures} capabilities
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[500px] pr-4">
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
    </div>
  );
}

export { FEATURES };
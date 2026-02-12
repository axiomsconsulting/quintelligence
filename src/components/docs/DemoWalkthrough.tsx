import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Calculator, Upload, Database, Target, Brain,
  FileText, Palette, ArrowRight
} from 'lucide-react';

interface Workflow {
  step: number;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  route: string;
  routeLabel: string;
  description: string;
  steps: string[];
  category: 'core' | 'analytics' | 'admin';
}

const WORKFLOWS: Workflow[] = [
  {
    step: 1,
    title: 'Single Bus Valuation',
    icon: Calculator,
    route: '/valuation',
    routeLabel: 'Valuate',
    description: 'Enter bus specifications through a guided multi-section form. The valuation engine applies a multiplicative factor model against a dynamic MSRP baseline, producing a reserve price with confidence scoring and a full waterfall breakdown of every pricing adjustment.',
    steps: [
      'Select make, model, and year from validated dropdowns',
      'Enter mileage, Euro norm, seating capacity, and condition',
      'Review real-time price waterfall showing each factor\'s contribution',
      'Compare Competition, Balanced, and Premium reserve strategies',
      'Export a branded PDF report with full reasoning'
    ],
    category: 'core',
  },
  {
    step: 2,
    title: 'Bulk Fleet Valuation',
    icon: Upload,
    route: '/valuation',
    routeLabel: 'Valuate',
    description: 'Process entire fleets by uploading a CSV file or pasting listing URLs. The system uses AI-powered field mapping to automatically match columns to the valuation schema, then runs batch pricing with progress tracking.',
    steps: [
      'Upload CSV or paste URLs from bus listing sites',
      'AI auto-maps CSV columns to required fields (make, model, year, mileage…)',
      'Review and correct mappings before processing',
      'Monitor batch progress with real-time status updates',
      'Download consolidated fleet valuation summary as PDF'
    ],
    category: 'core',
  },
  {
    step: 3,
    title: 'Comparables Scraping',
    icon: Database,
    route: '/comparables',
    routeLabel: 'Comps',
    description: 'Collect market pricing data from 9 European bus auction and marketplace sites using Firecrawl-powered web scraping. Results are deduplicated, quality-scored, and stored for use in ML training and market calibration.',
    steps: [
      'Configure target source sites (Fleequid, TruckScout24, AutoScout24…)',
      'Launch scrape job with page limit and filters',
      'Monitor progress with live page count and item extraction',
      'Browse results with advanced filtering (make, price range, year)',
      'Export high-quality records to ML training data'
    ],
    category: 'core',
  },
  {
    step: 4,
    title: 'Reserve Price Strategy',
    icon: Target,
    route: '/valuation',
    routeLabel: 'Valuate',
    description: 'Academic research-backed reserve pricing based on Han et al. (2021). The strategy matrix visualises the U-shaped relationship between reserve prices and seller revenue, offering four distinct strategies with sale probability estimates.',
    steps: [
      'Complete a valuation to generate the base price',
      'View the strategy matrix comparing four approaches',
      'Examine the U-shaped reserve-to-revenue relationship chart',
      'Compare sale probability vs. expected revenue trade-offs',
      'Select optimal strategy based on seller urgency and market conditions'
    ],
    category: 'analytics',
  },
  {
    step: 5,
    title: 'Model Training & Analytics',
    icon: Brain,
    route: '/model-hub',
    routeLabel: 'Models',
    description: 'The Model Hub centralises ML lifecycle management: import training data from multiple sources, run quality checks, train new model versions, and track performance metrics (MAE, RMSE, R²) across versions.',
    steps: [
      'Import training data from CSV, comparables, or manual entry',
      'Run automated data quality validation with error flagging',
      'Configure and launch model training with data point selection',
      'Review performance metrics and version comparison charts',
      'Activate the best-performing model version for production use'
    ],
    category: 'analytics',
  },
  {
    step: 6,
    title: 'Reporting & Scheduling',
    icon: FileText,
    route: '/reports',
    routeLabel: 'Reports',
    description: 'Generate, export, and schedule reports for valuations, analytics, and ML performance. Supports PDF export for individual or bulk reports, dashboard analytics snapshots, and automated email delivery on configurable schedules.',
    steps: [
      'Browse valuation reports with search and date filters',
      'Expand any report row to see full technical details and AI reasoning',
      'Export individual or bulk PDF reports',
      'Configure scheduled reports with recipient lists',
      'Set delivery frequency (daily, weekly, monthly)'
    ],
    category: 'core',
  },
  {
    step: 7,
    title: 'White-Label Branding',
    icon: Palette,
    route: '/settings?tab=branding',
    routeLabel: 'Settings',
    description: 'Transform the platform\'s appearance for any client. Upload logos, set custom app names, and extract complete colour themes from any website URL using Firecrawl. Multiple themes can be saved and switched with one click.',
    steps: [
      'Set client name, app name, tagline, and login description',
      'Upload logo and favicon images',
      'Paste a website URL to auto-extract its colour theme',
      'Fine-tune HSL colours with live preview in light and dark modes',
      'Save and activate themes with one click'
    ],
    category: 'admin',
  },
];

const categoryColors = {
  core: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  analytics: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  admin: 'bg-purple-500/10 text-purple-700 dark:text-purple-400',
};

export default function DemoWalkthrough() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Step-by-step walkthrough of the seven core user workflows in QuIntellIgence. 
        Each card describes the workflow, lists the key interaction steps, and links to the relevant page.
      </p>

      <div className="grid gap-4">
        {WORKFLOWS.map(w => (
          <Card key={w.step} className="overflow-hidden">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary font-bold text-sm">
                    {w.step}
                  </div>
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <w.icon className="h-4 w-4" />
                      {w.title}
                    </CardTitle>
                    <Badge variant="secondary" className={`mt-1 text-[10px] ${categoryColors[w.category]}`}>
                      {w.category}
                    </Badge>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="shrink-0 gap-1"
                  onClick={() => navigate(w.route)}
                >
                  {w.routeLabel}
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <CardDescription className="text-sm leading-relaxed">
                {w.description}
              </CardDescription>
              <ol className="space-y-1.5 pl-4">
                {w.steps.map((s, i) => (
                  <li key={i} className="text-xs text-muted-foreground list-decimal">
                    {s}
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

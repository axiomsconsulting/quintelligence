import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  History, 
  ChevronDown, 
  ChevronUp, 
  RefreshCw, 
  Sparkles,
  Wrench,
  Bug,
  Zap,
  Calendar
} from 'lucide-react';
import { format } from 'date-fns';

interface VersionEntry {
  version: string;
  date: string;
  type: 'major' | 'minor' | 'patch';
  title: string;
  changes: string[];
}

// Version history derived from conversation/development history
const VERSION_HISTORY: VersionEntry[] = [
  {
    version: '2.6.4',
    date: '2026-01-26',
    type: 'patch',
    title: 'Predictor Matrix Data Fix',
    changes: [
      'Fixed Predictor Performance Matrix not displaying for historical valuations',
      'Added currencyContribution to fallback factors in ValuationDetail',
      'Fixed scrap asset factor to include currency contribution tracking',
      'Made PredictorBubbleChart resilient with weight-based fallback influence',
      'Historical valuations now show synthetic predictor bubbles based on weights'
    ]
  },
  {
    version: '2.6.3',
    date: '2026-01-26',
    type: 'patch',
    title: 'Data Integrity & Navigation Fixes',
    changes: [
      'Fixed Valuation History "View Details" navigation using correct valuation ID',
      'Removed mock scheduled reports initialization (empty state until user creates)',
      'Replaced synthetic comparables with real database queries in valuation detail',
      'Removed AI enhancement fallback mock data (shows proper error state)',
      'Made predictor metrics deterministic (removed randomness)',
      'Added empty state for predictor chart when no data available',
      'Deprecated findComps() in favor of fetchRealComparables()'
    ]
  },
  {
    version: '2.6.2',
    date: '2026-01-26',
    type: 'minor',
    title: 'Enhanced Asset Inventory Filters',
    changes: [
      'Added Make, Model, Year, Mileage, Euro Norm, and Condition filters',
      'Collapsible advanced filter panel with responsive grid layout',
      'Active filter count badge on toggle button',
      'Dynamic filter options derived from loaded data',
      'Model dropdown filters based on selected Make',
      'Condition rating slider with range selection'
    ]
  },
  {
    version: '2.6.1',
    date: '2026-01-26',
    type: 'patch',
    title: 'Dashboard UX Simplification',
    changes: [
      'Stat cards now filter Asset Inventory directly instead of opening popup',
      'Removed redundant drill-down dialog',
      'Added smooth scroll to filtered results',
      'Streamlined drill-down interaction'
    ]
  },
  {
    version: '2.6.0',
    date: '2026-01-26',
    type: 'minor',
    title: 'Reports Center',
    changes: [
      'Added dedicated Reports section in navigation',
      'Valuation Reports tab with search, filtering, and PDF export',
      'Analytics Reports tab with fleet overview and daily activity',
      'ML Performance Reports tab with model metrics and training stats',
      'Scheduled Reports tab with email delivery configuration',
      'Support for daily, weekly, and monthly report scheduling',
      'Bulk export of valuation summaries'
    ]
  },
  {
    version: '2.5.0',
    date: '2026-01-26',
    type: 'minor',
    title: 'Responsive Layout System',
    changes: [
      'Added layout toggle: sidebar vs top navigation',
      'Mobile burger menu with slide-out drawer',
      'Automatic mobile detection for optimal UX',
      'Layout preference persisted to localStorage',
      'Settings → General now includes layout selector',
      'All pages optimized for mobile viewports'
    ]
  },
  {
    version: '2.4.0',
    date: '2026-01-26',
    type: 'minor',
    title: 'Navigation Consolidation',
    changes: [
      'Merged Reason Codes + API Docs → Documentation section',
      'Merged ML Dashboard + Model Training + Import → Model Hub',
      'Moved User Management under Settings as a tab',
      'Removed redundant Bulk Upload (use Import Data instead)',
      'Cleaner sidebar with grouped navigation',
      'Added separators between nav sections'
    ]
  },
  {
    version: '2.3.0',
    date: '2026-01-26',
    type: 'minor',
    title: 'Version History & Features Dashboard',
    changes: [
      'Added version history section with semantic versioning',
      'Created features overview dashboard',
      'Added manual refresh option for version tracking'
    ]
  },
  {
    version: '2.2.0',
    date: '2026-01-26',
    type: 'minor',
    title: 'Valuation History & Filtering',
    changes: [
      'Auto-save valuations to history',
      'Added ValuationHistory component with filters',
      'Enhanced bus selector with advanced filtering',
      'Removed redundant Scenario Analysis page',
      'Store-to-inventory vs history-only save options'
    ]
  },
  {
    version: '2.1.0',
    date: '2026-01-26',
    type: 'minor',
    title: 'ML Model Accuracy Tracking',
    changes: [
      'Created ModelAccuracyTracker component',
      'Added Accuracy, MAE, R² metrics visualization',
      'Training Data Impact correlation chart',
      'Integrated into ML Dashboard'
    ]
  },
  {
    version: '2.0.0',
    date: '2026-01-26',
    type: 'major',
    title: 'Unified Valuation Experience',
    changes: [
      'Renamed List My Bus to Valuation',
      'Integrated inline What-If scenario panel',
      'Added Price Waterfall visualization',
      'Created Predictor Bubble Chart analytics',
      'Implemented Feature Influence Panel with filters',
      'Added PDF export with full valuation report',
      'Removed standalone Quick Scenario button'
    ]
  },
  {
    version: '1.9.0',
    date: '2026-01-25',
    type: 'minor',
    title: 'Monetary Valuation Transparency',
    changes: [
      'ML-Powered monetary breakdown display',
      'Currency contribution per factor (e.g., +€12,000)',
      'Sequential calculation from €150,000 base',
      'Percentage weight alongside monetary values'
    ]
  },
  {
    version: '1.8.0',
    date: '2026-01-25',
    type: 'minor',
    title: 'Extended Pricing Logic',
    changes: [
      'Recommended Reserve Price calculation',
      'Recommended Starting Price (70-80% of reserve)',
      'Reasonableness Score with color coding',
      'Comparable Evidence with similarity scoring',
      'Exponential temporal bias weighting'
    ]
  },
  {
    version: '1.7.0',
    date: '2026-01-24',
    type: 'minor',
    title: 'ML Training Pipeline',
    changes: [
      'Supabase Edge Function for analyze-training-data',
      'Support for Actual Sale Outcomes data type',
      'New Comparable Sales ingestion',
      'Manual Adjustments support',
      'AI-powered bias and ethics checks'
    ]
  },
  {
    version: '1.6.0',
    date: '2026-01-24',
    type: 'minor',
    title: 'ML Dashboard & Quality Tracking',
    changes: [
      'Weighted quality scores (60% completeness, 40% bias)',
      'Manufacturer distribution visualization',
      'Temporal bias with exponential decay',
      'Model performance metrics display',
      'PDF/PNG report export'
    ]
  },
  {
    version: '1.5.0',
    date: '2026-01-23',
    type: 'minor',
    title: 'Comparables Database',
    changes: [
      'EU bus auction site scraping',
      'Firecrawl integration for web scraping',
      'Schedule settings panel for auto-scrapes',
      'Deduplication panel for data quality'
    ]
  },
  {
    version: '1.4.0',
    date: '2026-01-22',
    type: 'minor',
    title: 'VIN Auction History',
    changes: [
      'VIN-based auction lookup',
      'Historical price tracking per VIN',
      'Quality analytics for auction data',
      'Integration with valuation workflow'
    ]
  },
  {
    version: '1.3.0',
    date: '2026-01-21',
    type: 'minor',
    title: 'Branding & Theming',
    changes: [
      'Custom branding settings (logo, name, tagline)',
      'Theme manager with color customization',
      'Multi-language support infrastructure',
      'Translation context provider'
    ]
  },
  {
    version: '1.2.0',
    date: '2026-01-20',
    type: 'minor',
    title: 'User Management',
    changes: [
      'Role-based access control (admin/user)',
      'User profiles with avatar support',
      'Audit logging for actions',
      'Protected routes implementation'
    ]
  },
  {
    version: '1.1.0',
    date: '2026-01-19',
    type: 'minor',
    title: 'Import & Data Management',
    changes: [
      'Unified import page for CSV/JSON',
      'Bulk upload with progress tracking',
      'Data validation preview',
      'Import history with revert capability'
    ]
  },
  {
    version: '1.0.0',
    date: '2026-01-18',
    type: 'major',
    title: 'Initial Release',
    changes: [
      'Core valuation engine with ML factors',
      'Bus inventory management',
      'Dashboard with key metrics',
      'Reason codes wiki',
      'API documentation',
      'Authentication system'
    ]
  }
];

const getVersionBadgeVariant = (type: 'major' | 'minor' | 'patch') => {
  switch (type) {
    case 'major': return 'default';
    case 'minor': return 'secondary';
    case 'patch': return 'outline';
  }
};

const getVersionIcon = (type: 'major' | 'minor' | 'patch') => {
  switch (type) {
    case 'major': return <Sparkles className="h-4 w-4" />;
    case 'minor': return <Zap className="h-4 w-4" />;
    case 'patch': return <Bug className="h-4 w-4" />;
  }
};

interface VersionHistoryProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function VersionHistory({ onRefresh, isRefreshing }: VersionHistoryProps) {
  const [expandedVersions, setExpandedVersions] = useState<Set<string>>(new Set(['2.6.4', '2.6.3', '2.6.2']));

  const toggleVersion = (version: string) => {
    setExpandedVersions(prev => {
      const next = new Set(prev);
      if (next.has(version)) {
        next.delete(version);
      } else {
        next.add(version);
      }
      return next;
    });
  };

  const currentVersion = VERSION_HISTORY[0];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <History className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Version History</CardTitle>
              <CardDescription>
                Current: v{currentVersion.version} • {VERSION_HISTORY.length} releases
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
          <div className="space-y-3">
            {VERSION_HISTORY.map((entry) => (
              <Collapsible
                key={entry.version}
                open={expandedVersions.has(entry.version)}
                onOpenChange={() => toggleVersion(entry.version)}
              >
                <div className="rounded-lg border bg-card">
                  <CollapsibleTrigger asChild>
                    <button className="w-full p-4 flex items-center justify-between hover:bg-muted/50 transition-colors rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          {getVersionIcon(entry.type)}
                          <span className="font-mono font-semibold">v{entry.version}</span>
                        </div>
                        <Badge variant={getVersionBadgeVariant(entry.type)}>
                          {entry.type}
                        </Badge>
                        <span className="text-sm font-medium">{entry.title}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(entry.date), 'MMM d, yyyy')}
                        </span>
                        {expandedVersions.has(entry.version) ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="px-4 pb-4 pt-0">
                      <ul className="space-y-1.5 text-sm text-muted-foreground">
                        {entry.changes.map((change, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Wrench className="h-3 w-3 mt-1 shrink-0 text-primary/60" />
                            <span>{change}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CollapsibleContent>
                </div>
              </Collapsible>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}

export { VERSION_HISTORY };

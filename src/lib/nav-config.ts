import {
  LayoutDashboard,
  ListPlus,
  Database,
  FileText,
  Layers,
  Brain,
  Settings,
  Code,
  BookOpen,
  BarChart3,
  Upload,
  Calculator,
  Palette,
  Bell,
  Shield,
  Users,
  History,
  Clock,
  SlidersHorizontal,
  Globe,
  Info,
  Filter,
  FlaskConical,
  PieChart,
  Target,
  LineChart,
  Award,
  Braces,
  Beaker,
  FolderOpen,
  FileSpreadsheet,
  Sparkles,
  Link,
  Truck,
  PenLine,
  RefreshCw,
  GraduationCap,
  Network,
  Route,
  PlayCircle,
  Zap,
  Webhook,
  Search,
} from "lucide-react";

export interface SubMenuItem {
  label: string;
  /** Translation key for label — used by t() at render time */
  labelKey?: string;
  tabValue: string;
  /** Optional sub-tab within the parent tab (for 2nd-level navigation) */
  subTab?: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

/** A group of sub-items sharing the same parent tabValue */
export interface SubMenuGroup {
  /** The parent item (no subTab) — acts as group header */
  parent: SubMenuItem;
  /** Child items (with subTab) nested under the parent */
  children: SubMenuItem[];
}

export interface NavItemConfig {
  titleKey: string;
  fallback: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  separator?: boolean;
  subItems?: SubMenuItem[];
}

/**
 * Groups flat subItems by tabValue. Items without a subTab become group headers.
 * Items with unique tabValues (no children) are standalone.
 */
export function groupSubItems(subItems: SubMenuItem[]): SubMenuGroup[] {
  const groups: SubMenuGroup[] = [];
  const tabMap = new Map<string, { parent?: SubMenuItem; children: SubMenuItem[] }>();

  for (const item of subItems) {
    if (!tabMap.has(item.tabValue)) {
      tabMap.set(item.tabValue, { children: [] });
    }
    const entry = tabMap.get(item.tabValue)!;
    if (!item.subTab) {
      entry.parent = item;
    } else {
      entry.children.push(item);
    }
  }

  for (const [, entry] of tabMap) {
    if (entry.parent) {
      groups.push({ parent: entry.parent, children: entry.children });
    } else if (entry.children.length > 0) {
      // Orphan children without a parent — treat first as parent
      const [first, ...rest] = entry.children;
      groups.push({ parent: first, children: rest });
    }
  }

  return groups;
}

export const navItemsConfig: NavItemConfig[] = [
  {
    titleKey: "nav.dashboard",
    fallback: "Home",
    url: "/",
    icon: LayoutDashboard,
    subItems: [
      { label: "Overview", labelKey: "nav.sub.overview", tabValue: "overview", icon: LayoutDashboard },
      { label: "Asset Inventory", labelKey: "nav.sub.assetInventory", tabValue: "inventory", icon: Truck },
    ],
  },
  {
    titleKey: "nav.valuation",
    fallback: "Valuate",
    url: "/valuation",
    icon: ListPlus,
    subItems: [
      { label: "Fetch from URL", labelKey: "nav.sub.fetchFromUrl", tabValue: "fetch", icon: Link },
      { label: "Bulk Valuation", labelKey: "nav.sub.bulkValuation", tabValue: "bulk", icon: Upload },
      { label: "Manually Enter", labelKey: "nav.sub.manuallyEnter", tabValue: "manual", icon: PenLine },
      { label: "Fleet Mode", labelKey: "nav.sub.fleetMode", tabValue: "fleet", icon: Layers },
      { label: "Revalue", labelKey: "nav.sub.revalue", tabValue: "revalue", icon: RefreshCw },
      { label: "History", labelKey: "nav.sub.history", tabValue: "history", icon: History },
    ],
  },
  {
    titleKey: "nav.comparables",
    fallback: "Comps",
    url: "/comparables",
    icon: Database,
    subItems: [
      { label: "Browse", labelKey: "nav.sub.browse", tabValue: "browse", icon: Database },
      { label: "MSRP", labelKey: "nav.sub.msrp", tabValue: "msrp", icon: Calculator },
      { label: "Scraper", labelKey: "nav.sub.scraper", tabValue: "scrape", icon: Globe },
      { label: "History", labelKey: "nav.sub.scrapeHistory", tabValue: "jobs", icon: Clock },
    ],
  },
  {
    titleKey: "nav.docs",
    fallback: "Docs",
    url: "/documentation",
    icon: FileText,
    separator: true,
    subItems: [
      { label: "Reason Codes", labelKey: "nav.sub.reasonCodes", tabValue: "reason-codes", icon: BookOpen },
      { label: "API Response", labelKey: "nav.sub.apiResponse", tabValue: "reason-codes", subTab: "api", icon: Braces },
      { label: "Categories", labelKey: "nav.sub.categories", tabValue: "reason-codes", subTab: "categories", icon: Layers },
      { label: "API Reference", labelKey: "nav.sub.apiReference", tabValue: "api", icon: Code },
      { label: "API Tester", labelKey: "nav.sub.apiTester", tabValue: "api", subTab: "tester", icon: PlayCircle },
      { label: "Code Snippets", labelKey: "nav.sub.codeSnippets", tabValue: "api", subTab: "snippets", icon: Braces },
      { label: "Endpoints", labelKey: "nav.sub.endpoints", tabValue: "api", subTab: "endpoints", icon: Zap },
      { label: "Rate Limits", labelKey: "nav.sub.rateLimits", tabValue: "api", subTab: "limits", icon: Shield },
      { label: "Webhooks", labelKey: "nav.sub.webhooks", tabValue: "api", subTab: "webhooks", icon: Bell },
      { label: "Capstone", labelKey: "nav.sub.capstone", tabValue: "capstone", icon: GraduationCap },
      { label: "Architecture", labelKey: "nav.sub.architecture", tabValue: "capstone", subTab: "architecture", icon: Network },
      { label: "Walkthrough", labelKey: "nav.sub.walkthrough", tabValue: "capstone", subTab: "walkthrough", icon: Route },
      { label: "Academic Ref", labelKey: "nav.sub.academicRef", tabValue: "capstone", subTab: "academic", icon: Beaker },
      { label: "Research", labelKey: "nav.sub.research", tabValue: "capstone", subTab: "research", icon: FlaskConical },
      { label: "Report", labelKey: "nav.sub.report", tabValue: "capstone", subTab: "report", icon: FileText },
    ],
  },
  {
    titleKey: "nav.reports",
    fallback: "Reports",
    url: "/reports",
    icon: Layers,
    subItems: [
      { label: "Analytics", labelKey: "nav.sub.analytics", tabValue: "analytics", icon: BarChart3 },
      { label: "ML Perf", labelKey: "nav.sub.mlPerf", tabValue: "ml-performance", icon: Brain },
      { label: "Model History", labelKey: "nav.sub.modelHistory", tabValue: "ml-performance", subTab: "history", icon: History },
      { label: "Scheduled", labelKey: "nav.sub.scheduled", tabValue: "scheduled", icon: Clock },
    ],
  },
  {
    titleKey: "nav.model",
    fallback: "Models",
    url: "/model-hub",
    icon: Brain,
    adminOnly: true,
    separator: true,
    subItems: [
      { label: "Train", labelKey: "nav.sub.train", tabValue: "training", icon: Brain },
      { label: "Training Data", labelKey: "nav.sub.trainingData", tabValue: "training", subTab: "data", icon: Database },
      { label: "Data Quality", labelKey: "nav.sub.dataQuality", tabValue: "training", subTab: "quality", icon: Filter },
      { label: "Training History", labelKey: "nav.sub.trainingHistory", tabValue: "training", subTab: "history", icon: Clock },
      { label: "Analytics", labelKey: "nav.sub.analytics", tabValue: "analytics", icon: BarChart3 },
      { label: "Data Quality", labelKey: "nav.sub.dataQuality", tabValue: "analytics", subTab: "quality", icon: Shield },
      { label: "Import Quality", labelKey: "nav.sub.importQuality", tabValue: "analytics", subTab: "import-quality", icon: LineChart },
      { label: "VIN Quality", labelKey: "nav.sub.vinQuality", tabValue: "analytics", subTab: "auction-quality", icon: Award },
      { label: "Distribution", labelKey: "nav.sub.distribution", tabValue: "analytics", subTab: "distribution", icon: PieChart },
      { label: "Temporal Bias", labelKey: "nav.sub.temporalBias", tabValue: "analytics", subTab: "temporal", icon: Clock },
      { label: "Model Perf", labelKey: "nav.sub.modelPerf", tabValue: "analytics", subTab: "performance", icon: Target },
      { label: "Accuracy", labelKey: "nav.sub.accuracy", tabValue: "analytics", subTab: "accuracy-tracker", icon: Target },
      { label: "Import", labelKey: "nav.sub.import", tabValue: "import", icon: Upload },
      { label: "Manage", labelKey: "nav.sub.manage", tabValue: "import", subTab: "manage", icon: FolderOpen },
      { label: "History", labelKey: "nav.sub.history", tabValue: "import", subTab: "history", icon: FileSpreadsheet },
    ],
  },
  {
    titleKey: "nav.settings",
    fallback: "Settings",
    url: "/settings",
    icon: Settings,
    separator: true,
    subItems: [
      { label: "Branding", labelKey: "nav.sub.branding", tabValue: "branding", icon: Palette, adminOnly: true },
      { label: "General", labelKey: "nav.sub.general", tabValue: "general", icon: SlidersHorizontal },
      { label: "Alerts", labelKey: "nav.sub.alerts", tabValue: "notifications", icon: Bell },
      { label: "Users", labelKey: "nav.sub.users", tabValue: "users", icon: Users, adminOnly: true },
      { label: "Features", labelKey: "nav.sub.features", tabValue: "features", icon: Sparkles, adminOnly: true },
      { label: "Versions", labelKey: "nav.sub.versions", tabValue: "versions", icon: History },
      { label: "About", labelKey: "nav.sub.about", tabValue: "about", icon: Info },
    ],
  },
];

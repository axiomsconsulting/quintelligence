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
      { label: "Overview", tabValue: "overview", icon: LayoutDashboard },
      { label: "Asset Inventory", tabValue: "inventory", icon: Truck },
    ],
  },
  {
    titleKey: "nav.valuation",
    fallback: "Valuate",
    url: "/valuation",
    icon: ListPlus,
    subItems: [
      { label: "Fetch from URL", tabValue: "fetch", icon: Link },
      { label: "Bulk Valuation", tabValue: "bulk", icon: Upload },
      { label: "Manually Enter", tabValue: "manual", icon: PenLine },
      { label: "Fleet Mode", tabValue: "fleet", icon: Layers },
      { label: "Revalue", tabValue: "revalue", icon: RefreshCw },
      { label: "History", tabValue: "history", icon: History },
    ],
  },
  {
    titleKey: "nav.comparables",
    fallback: "Comps",
    url: "/comparables",
    icon: Database,
    subItems: [
      { label: "Browse", tabValue: "browse", icon: Database },
      { label: "MSRP", tabValue: "msrp", icon: Calculator },
      { label: "Scraper", tabValue: "scrape", icon: Globe },
      { label: "History", tabValue: "jobs", icon: Clock },
    ],
  },
  {
    titleKey: "nav.docs",
    fallback: "Docs",
    url: "/documentation",
    icon: FileText,
    separator: true,
    subItems: [
      { label: "Reason Codes", tabValue: "reason-codes", icon: BookOpen },
      { label: "API Response", tabValue: "reason-codes", subTab: "api", icon: Braces },
      { label: "Categories", tabValue: "reason-codes", subTab: "categories", icon: Layers },
      { label: "API Reference", tabValue: "api", icon: Code },
      { label: "API Tester", tabValue: "api", subTab: "tester", icon: PlayCircle },
      { label: "Code Snippets", tabValue: "api", subTab: "snippets", icon: Braces },
      { label: "Endpoints", tabValue: "api", subTab: "endpoints", icon: Zap },
      { label: "Rate Limits", tabValue: "api", subTab: "limits", icon: Shield },
      { label: "Webhooks", tabValue: "api", subTab: "webhooks", icon: Bell },
      { label: "Capstone", tabValue: "capstone", icon: GraduationCap },
      { label: "Architecture", tabValue: "capstone", subTab: "architecture", icon: Network },
      { label: "Walkthrough", tabValue: "capstone", subTab: "walkthrough", icon: Route },
      { label: "Academic Ref", tabValue: "capstone", subTab: "academic", icon: Beaker },
      { label: "Research", tabValue: "capstone", subTab: "research", icon: FlaskConical },
      { label: "Report", tabValue: "capstone", subTab: "report", icon: FileText },
    ],
  },
  {
    titleKey: "nav.reports",
    fallback: "Reports",
    url: "/reports",
    icon: Layers,
    subItems: [
      { label: "Analytics", tabValue: "analytics", icon: BarChart3 },
      { label: "ML Perf", tabValue: "ml-performance", icon: Brain },
      { label: "Model History", tabValue: "ml-performance", subTab: "history", icon: History },
      { label: "Scheduled", tabValue: "scheduled", icon: Clock },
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
      { label: "Train", tabValue: "training", icon: Brain },
      { label: "Training Data", tabValue: "training", subTab: "data", icon: Database },
      { label: "Data Quality", tabValue: "training", subTab: "quality", icon: Filter },
      { label: "Training History", tabValue: "training", subTab: "history", icon: Clock },
      { label: "Analytics", tabValue: "analytics", icon: BarChart3 },
      { label: "Data Quality", tabValue: "analytics", subTab: "quality", icon: Shield },
      { label: "Import Quality", tabValue: "analytics", subTab: "import-quality", icon: LineChart },
      { label: "VIN Quality", tabValue: "analytics", subTab: "auction-quality", icon: Award },
      { label: "Distribution", tabValue: "analytics", subTab: "distribution", icon: PieChart },
      { label: "Temporal Bias", tabValue: "analytics", subTab: "temporal", icon: Clock },
      { label: "Model Perf", tabValue: "analytics", subTab: "performance", icon: Target },
      { label: "Accuracy", tabValue: "analytics", subTab: "accuracy-tracker", icon: Target },
      { label: "Import", tabValue: "import", icon: Upload },
      { label: "Manage", tabValue: "import", subTab: "manage", icon: FolderOpen },
      { label: "History", tabValue: "import", subTab: "history", icon: FileSpreadsheet },
    ],
  },
  {
    titleKey: "nav.settings",
    fallback: "Settings",
    url: "/settings",
    icon: Settings,
    separator: true,
    subItems: [
      { label: "Branding", tabValue: "branding", icon: Palette, adminOnly: true },
      { label: "General", tabValue: "general", icon: SlidersHorizontal },
      { label: "Alerts", tabValue: "notifications", icon: Bell },
      { label: "Users", tabValue: "users", icon: Users, adminOnly: true },
      { label: "Features", tabValue: "features", icon: Sparkles, adminOnly: true },
      { label: "Versions", tabValue: "versions", icon: History },
      { label: "About", tabValue: "about", icon: Info },
    ],
  },
];

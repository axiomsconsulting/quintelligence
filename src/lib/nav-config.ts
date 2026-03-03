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
  { titleKey: "nav.dashboard", fallback: "Home", url: "/", icon: LayoutDashboard },
  { titleKey: "nav.valuation", fallback: "Valuate", url: "/valuation", icon: ListPlus },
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
      { label: "Codes", tabValue: "reason-codes", icon: BookOpen },
      { label: "API Response", tabValue: "reason-codes", subTab: "api", icon: Braces },
      { label: "Categories", tabValue: "reason-codes", subTab: "categories", icon: Layers },
      { label: "API Docs", tabValue: "api", icon: Code },
      { label: "Architecture", tabValue: "architecture", icon: Database },
      { label: "Walkthrough", tabValue: "walkthrough", icon: BookOpen },
    ],
  },
  {
    titleKey: "nav.reports",
    fallback: "Reports",
    url: "/reports",
    icon: Layers,
    subItems: [
      { label: "Valuations", tabValue: "valuations", icon: FileText },
      { label: "Analytics", tabValue: "analytics", icon: BarChart3 },
      { label: "ML Perf", tabValue: "ml-performance", icon: Brain },
      { label: "Algorithm", tabValue: "algorithm", icon: BookOpen },
      { label: "Factors", tabValue: "algorithm", subTab: "factors", icon: Calculator },
      { label: "Research", tabValue: "algorithm", subTab: "research", icon: Beaker },
      { label: "Scheduled", tabValue: "scheduled", icon: Clock },
      { label: "Capstone", tabValue: "capstone", icon: BookOpen },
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
      { label: "Versions", tabValue: "training", subTab: "versions", icon: History },
      { label: "Training Data", tabValue: "training", subTab: "data", icon: Database },
      { label: "Data Quality", tabValue: "training", subTab: "quality", icon: Filter },
      { label: "Training History", tabValue: "training", subTab: "history", icon: Clock },
      { label: "Research", tabValue: "training", subTab: "research", icon: FlaskConical },
      { label: "Analytics", tabValue: "analytics", icon: BarChart3 },
      { label: "Distribution", tabValue: "analytics", subTab: "distribution", icon: PieChart },
      { label: "Performance", tabValue: "analytics", subTab: "performance", icon: Target },
      { label: "Import", tabValue: "import", icon: Upload },
      { label: "Manage Data", tabValue: "import", subTab: "manage", icon: FolderOpen },
      { label: "Import History", tabValue: "import", subTab: "history", icon: FileSpreadsheet },
      { label: "Recalc", tabValue: "recalc", icon: Calculator },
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

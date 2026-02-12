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
} from "lucide-react";

export interface SubMenuItem {
  label: string;
  tabValue: string;
  /** Optional sub-tab within the parent tab (for 2nd-level navigation) */
  subTab?: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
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
      { label: "Algorithm", tabValue: "algorithm", icon: BookOpen },
      { label: "Factors", tabValue: "algorithm", subTab: "factors", icon: Calculator },
      { label: "Algo Research", tabValue: "algorithm", subTab: "research", icon: Beaker },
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
      { label: "Data", tabValue: "data", icon: Shield },
      { label: "Users", tabValue: "users", icon: Users, adminOnly: true },
      { label: "Versions", tabValue: "versions", icon: History },
      { label: "About", tabValue: "about", icon: Info },
    ],
  },
];

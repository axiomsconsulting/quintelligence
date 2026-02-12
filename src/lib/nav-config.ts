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
} from "lucide-react";

export interface SubMenuItem {
  label: string;
  tabValue: string;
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
      { label: "API", tabValue: "api", icon: Code },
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
      { label: "Analytics", tabValue: "analytics", icon: BarChart3 },
      { label: "Import", tabValue: "import", icon: Upload },
      { label: "Recalc", tabValue: "recalc", icon: Calculator },
      { label: "Algorithm", tabValue: "algorithm", icon: BookOpen },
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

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
  { titleKey: "nav.dashboard", fallback: "Dashboard", url: "/", icon: LayoutDashboard },
  { titleKey: "nav.valuation", fallback: "New Valuation", url: "/valuation", icon: ListPlus },
  {
    titleKey: "nav.comparables",
    fallback: "Comparables",
    url: "/comparables",
    icon: Database,
    subItems: [
      { label: "Browse Data", tabValue: "browse", icon: Database },
      { label: "Site Scraper", tabValue: "scrape", icon: Globe },
      { label: "Scrape History", tabValue: "jobs", icon: Clock },
    ],
  },
  {
    titleKey: "nav.docs",
    fallback: "Documentation",
    url: "/documentation",
    icon: FileText,
    separator: true,
    subItems: [
      { label: "Reason Codes", tabValue: "reason-codes", icon: BookOpen },
      { label: "API Reference", tabValue: "api", icon: Code },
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
      { label: "ML Performance", tabValue: "ml-performance", icon: Brain },
      { label: "Scheduled", tabValue: "scheduled", icon: Clock },
    ],
  },
  {
    titleKey: "nav.model",
    fallback: "Model Hub",
    url: "/model-hub",
    icon: Brain,
    adminOnly: true,
    separator: true,
    subItems: [
      { label: "Training", tabValue: "training", icon: Brain },
      { label: "Analytics", tabValue: "analytics", icon: BarChart3 },
      { label: "Import Data", tabValue: "import", icon: Upload },
      { label: "Recalculate", tabValue: "recalc", icon: Calculator },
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
      { label: "Notifications", tabValue: "notifications", icon: Bell },
      { label: "Data", tabValue: "data", icon: Shield },
      { label: "Users", tabValue: "users", icon: Users, adminOnly: true },
      { label: "Versions", tabValue: "versions", icon: History },
    ],
  },
];

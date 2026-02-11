import { lazy, ComponentType } from "react";

export interface CardDefinition {
  id: string;
  title: string;
  description: string;
  category: CardCategory;
  icon: string; // lucide icon name
  defaultSize: { w: number; h: number };
  minSize?: { w: number; h: number };
  route?: string; // page this card links to for "full view"
  adminOnly?: boolean;
  /** Which section pages this card can appear on (empty = home only) */
  sections?: SectionPage[];
}

export type SectionPage = "dashboard" | "reports" | "model-hub";

export type CardCategory =
  | "overview"
  | "valuation"
  | "data"
  | "model"
  | "reports"
  | "settings";

export const CARD_CATEGORIES: Record<CardCategory, { label: string; color: string }> = {
  overview: { label: "Overview & Analytics", color: "bg-blue-500" },
  valuation: { label: "Valuation Tools", color: "bg-emerald-500" },
  data: { label: "Data & Imports", color: "bg-amber-500" },
  model: { label: "Model & Training", color: "bg-purple-500" },
  reports: { label: "Reports", color: "bg-rose-500" },
  settings: { label: "Settings & Admin", color: "bg-slate-500" },
};

/**
 * Central registry of all cards available in the application.
 * When adding a new feature, add an entry here and it will automatically
 * appear in the Card Picker for users to add to their dashboard.
 */
export const CARD_REGISTRY: CardDefinition[] = [
  // === Overview ===
  {
    id: "fleet-summary",
    title: "Fleet Summary",
    description: "Total fleet size, pending valuations, and completed count",
    category: "overview",
    icon: "BarChart3",
    defaultSize: { w: 4, h: 2 },
    route: "/dashboard",
    sections: ["dashboard"],
  },
  {
    id: "data-quality",
    title: "Data Quality Overview",
    description: "Visual breakdown of data quality across your fleet",
    category: "overview",
    icon: "PieChart",
    defaultSize: { w: 4, h: 3 },
    route: "/dashboard",
    sections: ["dashboard"],
  },
  {
    id: "recent-valuations",
    title: "Recent Valuations",
    description: "Latest valuation results with prices and confidence",
    category: "overview",
    icon: "Clock",
    defaultSize: { w: 6, h: 3 },
    route: "/dashboard",
    sections: ["dashboard"],
  },
  {
    id: "model-accuracy",
    title: "Model Accuracy Tracker",
    description: "Track prediction accuracy and R² score over time",
    category: "overview",
    icon: "Target",
    defaultSize: { w: 6, h: 3 },
    route: "/model-hub",
    adminOnly: true,
    sections: ["model-hub"],
  },

  // === Valuation ===
  {
    id: "quick-valuation",
    title: "Quick Valuation",
    description: "Start a new bus valuation with the bus selector",
    category: "valuation",
    icon: "Calculator",
    defaultSize: { w: 6, h: 3 },
    route: "/valuation",
  },
  {
    id: "market-position",
    title: "Market Position",
    description: "See where your valuations sit in the market",
    category: "valuation",
    icon: "TrendingUp",
    defaultSize: { w: 4, h: 3 },
    route: "/valuation",
    sections: ["dashboard"],
  },
  {
    id: "reserve-pricing",
    title: "Reserve Pricing Strategy",
    description: "Academic reserve pricing recommendations",
    category: "valuation",
    icon: "BookOpen",
    defaultSize: { w: 4, h: 3 },
    route: "/valuation",
  },
  {
    id: "fleet-valuation",
    title: "Fleet Valuation Summary",
    description: "Aggregate valuation stats for your entire fleet",
    category: "valuation",
    icon: "Truck",
    defaultSize: { w: 8, h: 2 },
    route: "/valuation",
    sections: ["dashboard"],
  },

  // === Data ===
  {
    id: "comparables-overview",
    title: "Comparables Database",
    description: "Browse and search comparable sales data",
    category: "data",
    icon: "Database",
    defaultSize: { w: 6, h: 3 },
    route: "/comparables",
    sections: ["dashboard"],
  },
  {
    id: "import-data",
    title: "Data Import",
    description: "Import auction data, comparables, or training data",
    category: "data",
    icon: "Upload",
    defaultSize: { w: 4, h: 2 },
    route: "/import",
    adminOnly: true,
    sections: ["model-hub"],
  },
  {
    id: "auction-history",
    title: "Auction History",
    description: "View past auction results and price trends",
    category: "data",
    icon: "History",
    defaultSize: { w: 6, h: 3 },
    route: "/comparables",
    sections: ["dashboard"],
  },

  // === Model ===
  {
    id: "active-model",
    title: "Active Model Status",
    description: "Current model version, accuracy, and error metrics",
    category: "model",
    icon: "Brain",
    defaultSize: { w: 4, h: 2 },
    route: "/model-hub",
    adminOnly: true,
    sections: ["model-hub"],
  },
  {
    id: "training-data-stats",
    title: "Training Data Stats",
    description: "ML-ready data points and quality breakdown",
    category: "model",
    icon: "Layers",
    defaultSize: { w: 4, h: 2 },
    route: "/model-hub",
    adminOnly: true,
    sections: ["model-hub"],
  },
  {
    id: "research-insights",
    title: "Research Insights",
    description: "External ML research findings and feature gap analysis",
    category: "model",
    icon: "FlaskConical",
    defaultSize: { w: 6, h: 3 },
    route: "/model-hub",
    adminOnly: true,
    sections: ["model-hub"],
  },
  {
    id: "feature-influence",
    title: "Feature Influence",
    description: "Which factors most affect valuations",
    category: "model",
    icon: "Sparkles",
    defaultSize: { w: 4, h: 3 },
    route: "/model-hub",
    adminOnly: true,
    sections: ["model-hub"],
  },

  // === Reports ===
  {
    id: "valuation-reports",
    title: "Valuation Reports",
    description: "Generate and export valuation reports",
    category: "reports",
    icon: "FileText",
    defaultSize: { w: 4, h: 2 },
    route: "/reports",
    sections: ["reports"],
  },
  {
    id: "scheduled-reports",
    title: "Scheduled Reports",
    description: "Manage automated report delivery",
    category: "reports",
    icon: "CalendarClock",
    defaultSize: { w: 4, h: 2 },
    route: "/reports",
    sections: ["reports"],
  },
  {
    id: "analytics-reports",
    title: "Analytics & Trends",
    description: "Market trends and pricing analytics",
    category: "reports",
    icon: "LineChart",
    defaultSize: { w: 6, h: 3 },
    route: "/reports",
    sections: ["reports"],
  },

  // === Settings ===
  {
    id: "branding",
    title: "Branding & Theme",
    description: "Customize app appearance and branding",
    category: "settings",
    icon: "Palette",
    defaultSize: { w: 4, h: 2 },
    route: "/settings",
    adminOnly: true,
  },
  {
    id: "user-management",
    title: "User Management",
    description: "Manage users, roles, and permissions",
    category: "settings",
    icon: "Users",
    defaultSize: { w: 4, h: 2 },
    route: "/settings",
    adminOnly: true,
  },
];

export interface DashboardLayoutItem {
  cardId: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Default layouts for different user roles.
 * The onboarding wizard can offer these as templates.
 */
export const DEFAULT_LAYOUTS: Record<string, DashboardLayoutItem[]> = {
  analyst: [
    { cardId: "fleet-summary", x: 0, y: 0, w: 4, h: 2 },
    { cardId: "recent-valuations", x: 4, y: 0, w: 8, h: 3 },
    { cardId: "data-quality", x: 0, y: 2, w: 4, h: 3 },
    { cardId: "quick-valuation", x: 0, y: 5, w: 6, h: 3 },
    { cardId: "market-position", x: 6, y: 5, w: 6, h: 3 },
    { cardId: "comparables-overview", x: 0, y: 8, w: 6, h: 3 },
    { cardId: "valuation-reports", x: 6, y: 8, w: 6, h: 2 },
  ],
  manager: [
    { cardId: "fleet-summary", x: 0, y: 0, w: 4, h: 2 },
    { cardId: "fleet-valuation", x: 4, y: 0, w: 8, h: 2 },
    { cardId: "recent-valuations", x: 0, y: 2, w: 6, h: 3 },
    { cardId: "analytics-reports", x: 6, y: 2, w: 6, h: 3 },
    { cardId: "scheduled-reports", x: 0, y: 5, w: 4, h: 2 },
    { cardId: "data-quality", x: 4, y: 5, w: 4, h: 3 },
  ],
  admin: [
    { cardId: "fleet-summary", x: 0, y: 0, w: 4, h: 2 },
    { cardId: "active-model", x: 4, y: 0, w: 4, h: 2 },
    { cardId: "training-data-stats", x: 8, y: 0, w: 4, h: 2 },
    { cardId: "recent-valuations", x: 0, y: 2, w: 6, h: 3 },
    { cardId: "model-accuracy", x: 6, y: 2, w: 6, h: 3 },
    { cardId: "quick-valuation", x: 0, y: 5, w: 6, h: 3 },
    { cardId: "data-quality", x: 6, y: 5, w: 6, h: 3 },
    { cardId: "import-data", x: 0, y: 8, w: 4, h: 2 },
    { cardId: "research-insights", x: 4, y: 8, w: 8, h: 3 },
  ],
};

/**
 * Default layouts for section pages.
 */
export const SECTION_DEFAULT_LAYOUTS: Record<SectionPage, DashboardLayoutItem[]> = {
  dashboard: [
    { cardId: "fleet-summary", x: 0, y: 0, w: 4, h: 2 },
    { cardId: "market-position", x: 4, y: 0, w: 4, h: 3 },
    { cardId: "recent-valuations", x: 0, y: 2, w: 6, h: 3 },
    { cardId: "fleet-valuation", x: 0, y: 5, w: 8, h: 2 },
    { cardId: "data-quality", x: 8, y: 0, w: 4, h: 3 },
    { cardId: "comparables-overview", x: 0, y: 7, w: 6, h: 3 },
    { cardId: "auction-history", x: 6, y: 7, w: 6, h: 3 },
  ],
  reports: [
    { cardId: "valuation-reports", x: 0, y: 0, w: 4, h: 2 },
    { cardId: "analytics-reports", x: 4, y: 0, w: 6, h: 3 },
    { cardId: "scheduled-reports", x: 0, y: 2, w: 4, h: 2 },
  ],
  "model-hub": [
    { cardId: "active-model", x: 0, y: 0, w: 4, h: 2 },
    { cardId: "training-data-stats", x: 4, y: 0, w: 4, h: 2 },
    { cardId: "model-accuracy", x: 8, y: 0, w: 4, h: 3 },
    { cardId: "feature-influence", x: 0, y: 2, w: 4, h: 3 },
    { cardId: "research-insights", x: 4, y: 2, w: 6, h: 3 },
    { cardId: "import-data", x: 0, y: 5, w: 4, h: 2 },
  ],
};

/**
 * Get a card definition by ID
 */
export function getCardById(id: string): CardDefinition | undefined {
  return CARD_REGISTRY.find((c) => c.id === id);
}

/**
 * Get available cards filtered by admin status
 */
export function getAvailableCards(isAdmin: boolean): CardDefinition[] {
  return CARD_REGISTRY.filter((c) => !c.adminOnly || isAdmin);
}

/**
 * Get cards available for a specific section page
 */
export function getCardsForSection(section: SectionPage, isAdmin: boolean): CardDefinition[] {
  return CARD_REGISTRY.filter((c) => {
    if (c.adminOnly && !isAdmin) return false;
    return c.sections?.includes(section);
  });
}

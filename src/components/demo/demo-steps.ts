export interface DemoAction {
  type: 'fill' | 'click' | 'wait' | 'navigate-tab';
  target: string;
  value?: string;
  delay?: number;
}

export interface DemoStep {
  id: string;
  title: string;
  route: string;
  explanation: string;
  scrollBehavior: 'short' | 'long';
  actions: DemoAction[];
  waitForProcess?: boolean;
  waitTimeout?: number;
  adminOnly?: boolean;
  /** Per-step delay override (seconds). null = use global */
  stepDelay?: number | null;
  /** Per-step scroll speed override (px/s). null = use global */
  stepScrollSpeed?: number | null;
}

/** All known internal routes for validation */
export const VALID_INTERNAL_ROUTES = [
  '/',
  '/valuation',
  '/comparables',
  '/comparables?tab=browse',
  '/comparables?tab=scraper',
  '/comparables?tab=history',
  '/comparables?tab=msrp',
  '/bulk-upload',
  '/bulk-valuation',
  '/documentation',
  '/documentation?tab=reason-codes',
  '/documentation?tab=api',
  '/documentation?tab=architecture',
  '/documentation?tab=walkthrough',
  '/reports',
  '/reports?tab=valuations',
  '/reports?tab=analytics',
  '/reports?tab=ml-performance',
  '/reports?tab=algorithm',
  '/reports?tab=scheduled',
  '/reports?tab=capstone',
  '/settings',
  '/settings?tab=branding',
  '/settings?tab=general',
  '/settings?tab=demo',
  '/settings?tab=storage',
  '/profile',
  '/model-hub',
  '/model-hub?tab=training',
  '/model-hub?tab=analytics',
  '/model-hub?tab=import',
  '/model-hub?tab=recalculate',
  '/model-training',
  '/ml-dashboard',
  '/import',
];

// Ordered by RUBRIC: Business-critical (valuation, reserve pricing, results) first,
// then market data & comparables, then reporting & analytics, then technical/mechanical last.
export const DEMO_STEPS: DemoStep[] = [
  // === TIER 1: Core Business — Valuation & Reserve Pricing ===
  {
    id: 'dashboard',
    title: '1. Dashboard Overview',
    route: '/',
    explanation: 'The Dashboard provides a real-time summary of valuation activity, data quality metrics, and model performance.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'valuation-form',
    title: '2. Valuation — Data Entry',
    route: '/valuation',
    explanation: 'The valuation form captures structured bus attributes.',
    scrollBehavior: 'short',
    actions: [
      { type: 'fill', target: 'input[name="make"], [data-testid="make-input"]', value: 'Mercedes-Benz', delay: 300 },
      { type: 'fill', target: 'input[name="model"], [data-testid="model-input"]', value: 'Tourismo', delay: 300 },
      { type: 'fill', target: 'input[name="year"], [data-testid="year-input"]', value: '2019', delay: 200 },
      { type: 'fill', target: 'input[name="mileage"], [data-testid="mileage-input"]', value: '185000', delay: 200 },
      { type: 'fill', target: 'input[name="vin"], [data-testid="vin-input"]', value: 'WDB9076572P123456', delay: 300 },
    ],
  },
  {
    id: 'valuation-results',
    title: '3. Valuation Results & Reserve Price',
    route: '/valuation',
    explanation: 'The valuation engine applies the multi-factor pricing model.',
    scrollBehavior: 'long',
    actions: [
      { type: 'click', target: 'button[type="submit"], [data-testid="valuate-button"]', delay: 500 },
    ],
    waitForProcess: true,
    waitTimeout: 10000,
  },
  // Remaining steps are seeded into DB via migration
];

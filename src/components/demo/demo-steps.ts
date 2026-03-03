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
  '/valuation?tab=fetch',
  '/valuation?tab=manual',
  '/valuation?tab=bulk',
  '/valuation?tab=fleet',
  '/valuation?tab=revalue',
  '/valuation?tab=history',
  '/comparables',
  '/comparables?tab=browse',
  '/comparables?tab=msrp',
  '/comparables?tab=scrape',
  '/comparables?tab=jobs',
  '/documentation',
  '/documentation?tab=reason-codes',
  '/documentation?tab=api',
  '/documentation?tab=capstone',
  '/reports',
  '/reports?tab=analytics',
  '/reports?tab=ml-performance',
  '/reports?tab=scheduled',
  '/model-hub',
  '/model-hub?tab=training',
  '/model-hub?tab=analytics',
  '/model-hub?tab=import',
  '/settings',
  '/settings?tab=branding',
  '/settings?tab=general',
  '/settings?tab=notifications',
  '/settings?tab=users',
  '/settings?tab=features',
  '/settings?tab=versions',
  '/settings?tab=about',
  '/profile',
];

// All steps are seeded into the DB via migration.
export const DEMO_STEPS: DemoStep[] = [];


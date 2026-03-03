export interface DemoAction {
  type: 'fill' | 'click' | 'wait' | 'navigate-tab' | 'dismiss-modals' | 'scroll-to' | 'open-dropdown' | 'click-list-item';
  target: string;
  value?: string;
  delay?: number;
}

export interface DemoStep {
  id: string;
  title: string;
  route: string;
  explanation: string;
  scrollBehavior: 'short' | 'long' | 'none' | 'slow';
  actions: DemoAction[];
  waitForProcess?: boolean;
  waitTimeout?: number;
  adminOnly?: boolean;
  /** Per-step delay override (seconds). null = use global */
  stepDelay?: number | null;
  /** Per-step scroll speed override (px/s). null = use global */
  stepScrollSpeed?: number | null;
  /** Selector to scroll to instead of general page scroll */
  scrollTarget?: string | null;
  /** If true, skip scrolling to top on step start (for same-page continuation) */
  skipScrollToTop?: boolean;
}

/** All known internal routes for validation */
export const VALID_INTERNAL_ROUTES = [
  '/',
  '/?tab=overview',
  '/?tab=inventory',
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
  '/documentation?tab=reason-codes&subtab=api',
  '/documentation?tab=reason-codes&subtab=categories',
  '/documentation?tab=api',
  '/documentation?tab=api&subtab=tester',
  '/documentation?tab=api&subtab=snippets',
  '/documentation?tab=api&subtab=endpoints',
  '/documentation?tab=api&subtab=limits',
  '/documentation?tab=api&subtab=webhooks',
  '/documentation?tab=capstone',
  '/documentation?tab=capstone&subtab=architecture',
  '/documentation?tab=capstone&subtab=walkthrough',
  '/documentation?tab=capstone&subtab=academic',
  '/documentation?tab=capstone&subtab=research',
  '/documentation?tab=capstone&subtab=report',
  '/reports',
  '/reports?tab=analytics',
  '/reports?tab=ml-performance',
  '/reports?tab=ml-performance&subtab=history',
  '/reports?tab=scheduled',
  '/model-hub',
  '/model-hub?tab=training',
  '/model-hub?tab=training&subtab=data',
  '/model-hub?tab=training&subtab=quality',
  '/model-hub?tab=training&subtab=history',
  '/model-hub?tab=analytics',
  '/model-hub?tab=analytics&subtab=quality',
  '/model-hub?tab=analytics&subtab=import-quality',
  '/model-hub?tab=analytics&subtab=auction-quality',
  '/model-hub?tab=analytics&subtab=distribution',
  '/model-hub?tab=analytics&subtab=temporal',
  '/model-hub?tab=analytics&subtab=performance',
  '/model-hub?tab=analytics&subtab=accuracy-tracker',
  '/model-hub?tab=import',
  '/model-hub?tab=import&subtab=manage',
  '/model-hub?tab=import&subtab=history',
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

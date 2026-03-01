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
}

// Ordered by RUBRIC: Business-critical (valuation, reserve pricing, results) first,
// then market data & comparables, then reporting & analytics, then technical/mechanical last.
export const DEMO_STEPS: DemoStep[] = [
  // === TIER 1: Core Business — Valuation & Reserve Pricing ===
  {
    id: 'dashboard',
    title: '1. Dashboard Overview',
    route: '/',
    explanation: 'The Dashboard provides a real-time summary of valuation activity, data quality metrics, and model performance. It aggregates KPIs across all buses in the system, giving fleet managers and analysts an at-a-glance view of system health. The activity banner and stats grid reflect the capstone\'s emphasis on actionable, transparent analytics.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'valuation-form',
    title: '2. Valuation — Data Entry',
    route: '/valuation',
    explanation: 'The valuation form captures structured bus attributes as defined in the capstone\'s feature engineering framework: make, model, year, mileage, Euro norm, condition rating, and optional VIN for auction history lookup. This step demonstrates auto-filling a Mercedes-Benz Tourismo 2019 — one of the most common coach types in the EU secondary market.',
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
    explanation: 'The valuation engine applies the multi-factor pricing model described in the capstone: baseline MSRP depreciation, mileage adjustment, condition modifiers, Euro norm impact, and market calibration from scraped comparables. The results page displays the recommended reserve price, confidence score, reason codes explaining each adjustment, and a market position chart.',
    scrollBehavior: 'long',
    actions: [
      { type: 'click', target: 'button[type="submit"], [data-testid="valuate-button"]', delay: 500 },
    ],
    waitForProcess: true,
    waitTimeout: 10000,
  },

  // === TIER 2: Market Data & Comparables ===
  {
    id: 'comparables-browse',
    title: '4. Comparables — Browse Market Data',
    route: '/comparables?tab=browse',
    explanation: 'The Comparables Database stores scraped listings from major EU bus marketplaces (BusStore, Mascus, TruckScout24). Browsing allows analysts to verify market prices against the model\'s predictions, supporting the capstone\'s emphasis on transparent, evidence-based valuations. Each listing includes price, mileage, year, and data quality score.',
    scrollBehavior: 'long',
    actions: [],
  },
  {
    id: 'comparables-msrp',
    title: '5. Comparables — MSRP Database',
    route: '/comparables?tab=msrp',
    explanation: 'The MSRP Database captures original manufacturer selling prices for bus models, forming the depreciation baseline in the valuation engine. As described in the capstone, knowing the original price enables percentage-based depreciation curves rather than absolute price guessing. Data is sourced from manufacturer catalogs and verified dealer records.',
    scrollBehavior: 'short',
    actions: [],
  },

  // === TIER 3: Reporting & Analytics (Business Insights) ===
  {
    id: 'reports-valuations',
    title: '6. Reports — Valuation History',
    route: '/reports?tab=valuations',
    explanation: 'Valuation Reports aggregate historical pricing outputs with filtering by date range, make/model, and confidence level. They support the capstone\'s validation framework by enabling retrospective accuracy analysis — comparing predicted reserve prices against actual auction outcomes when available.',
    scrollBehavior: 'long',
    actions: [],
  },
  {
    id: 'reports-analytics',
    title: '7. Reports — Market Analytics',
    route: '/reports?tab=analytics',
    explanation: 'Analytics Reports provide statistical insights into valuation distributions, price trends over time, and market segment analysis. These visualizations support the capstone\'s research methodology by enabling quantitative evaluation of the model\'s behavior across different bus categories and market conditions.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'reports-algorithm',
    title: '8. Reports — Algorithm Documentation',
    route: '/reports?tab=algorithm',
    explanation: 'The Algorithm Documentation details the mathematical foundations of the valuation engine: depreciation curves, mileage adjustment functions, condition multipliers, and market calibration formulas. This section directly supports the capstone\'s requirement for methodological transparency and academic rigor.',
    scrollBehavior: 'long',
    actions: [],
  },
  {
    id: 'reports-ml-performance',
    title: '9. Reports — ML Performance',
    route: '/reports?tab=ml-performance',
    explanation: 'ML Performance Reports track model accuracy metrics (RMSE, MAE, R²) across versions, implementing the capstone\'s champion-challenger evaluation framework. They show how each model iteration performs relative to its predecessor, supporting evidence-based decisions about model promotion to production.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'reports-capstone',
    title: '10. Reports — Capstone Export',
    route: '/reports?tab=capstone',
    explanation: 'The Capstone Report Export generates a comprehensive PDF covering all sections of the academic document: methodology, data strategy, model architecture, explainability framework, validation results, and governance controls. It pulls live data from the system to create an evidence-backed, auto-generated capstone document.',
    scrollBehavior: 'short',
    actions: [],
  },

  // === TIER 4: Explainability & Documentation ===
  {
    id: 'docs-reason-codes',
    title: '11. Documentation — Reason Codes (XAI)',
    route: '/documentation?tab=reason-codes',
    explanation: 'Reason Codes are the explainability backbone of the valuation system, directly implementing the capstone\'s XAI (Explainable AI) requirements. Each code maps to a specific price adjustment factor (e.g., RC-AGE-001 for age depreciation, RC-MIL-002 for excess mileage), with defined impact ranges, confidence contributions, and ML weights.',
    scrollBehavior: 'long',
    actions: [],
  },
  {
    id: 'docs-api',
    title: '12. Documentation — API Reference',
    route: '/documentation?tab=api',
    explanation: 'The API Documentation provides a complete reference for the valuation engine\'s programmatic interface, enabling third-party integration with fleet management and auction platforms. It covers authentication, request/response schemas, rate limits, and error handling — supporting the capstone\'s goal of building an interoperable, production-ready system.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'docs-architecture',
    title: '13. Documentation — Architecture',
    route: '/documentation?tab=architecture',
    explanation: 'The Architecture Diagram visualizes the full system stack: React frontend, Lovable Cloud backend (PostgreSQL + Edge Functions), AI model gateway, Firecrawl scraping pipeline, and Resend email service. This maps directly to the capstone\'s Section 7 on prototype development and technology selection rationale.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'docs-walkthrough',
    title: '14. Documentation — Walkthrough',
    route: '/documentation?tab=walkthrough',
    explanation: 'The interactive Walkthrough provides step-by-step guidance through core user journeys: performing a valuation, interpreting results, running comparables analysis, and generating reports. It embodies the capstone\'s user-centered design principles, ensuring the system is accessible to non-technical fleet managers.',
    scrollBehavior: 'short',
    actions: [],
  },

  // === TIER 5: Data Pipeline & ML Operations (Technical/Mechanical) ===
  {
    id: 'comparables-scraper',
    title: '15. Comparables — Scraper Pipeline',
    route: '/comparables?tab=scraper',
    explanation: 'The web scraper uses Firecrawl to extract structured bus listing data from marketplace websites. It supports credential-based access for authenticated sites and configurable scraping schedules. This automated data collection pipeline is central to the capstone\'s strategy for maintaining an up-to-date market comparables database without manual data entry.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'comparables-history',
    title: '16. Comparables — Scrape History',
    route: '/comparables?tab=history',
    explanation: 'Scrape History provides an audit trail of all data collection jobs, including pages scraped, items found, errors encountered, and completion timestamps. This supports the capstone\'s data governance requirements by ensuring traceability of all training and reference data back to their original sources.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'reports-scheduled',
    title: '17. Reports — Scheduled Reports',
    route: '/reports?tab=scheduled',
    explanation: 'Scheduled Reports automate recurring report generation and email distribution via the Resend integration. Fleet managers can configure weekly valuation summaries or monthly accuracy reports, reducing manual effort and supporting the capstone\'s emphasis on operational efficiency in production deployments.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'model-hub-training',
    title: '18. Model Hub — Training',
    route: '/model-hub?tab=training',
    explanation: 'The Model Training interface manages the ML pipeline: uploading training data, configuring hyperparameters, launching training jobs, and reviewing model metrics. It implements the capstone\'s iterative model improvement cycle, where each training run produces a versioned model with tracked performance metrics.',
    scrollBehavior: 'long',
    actions: [],
    adminOnly: true,
  },
  {
    id: 'model-hub-analytics',
    title: '19. Model Hub — Analytics',
    route: '/model-hub?tab=analytics',
    explanation: 'Model Analytics provides deep-dive visualizations into feature importance, correlation heatmaps, and prediction error distributions. These tools support the capstone\'s research analysis by revealing which bus attributes most influence valuations and where the model\'s predictions diverge from market reality.',
    scrollBehavior: 'short',
    actions: [],
    adminOnly: true,
  },
  {
    id: 'model-hub-import',
    title: '20. Model Hub — Data Import',
    route: '/model-hub?tab=import',
    explanation: 'The unified import pipeline supports CSV, JSON, and API-based data ingestion with validation, deduplication, and quality scoring. It implements the capstone\'s data strategy requirements: ensuring all training data meets minimum quality thresholds before entering the ML pipeline.',
    scrollBehavior: 'short',
    actions: [],
    adminOnly: true,
  },
  {
    id: 'model-hub-recalculate',
    title: '21. Model Hub — Recalculate',
    route: '/model-hub?tab=recalculate',
    explanation: 'Bulk Recalculation re-runs the valuation engine across all buses in the fleet using the latest model version and updated market data. This supports the capstone\'s champion-challenger framework by enabling before/after comparison when a new model is promoted to production.',
    scrollBehavior: 'short',
    actions: [],
    adminOnly: true,
  },

  // === TIER 6: Platform Configuration ===
  {
    id: 'settings-branding',
    title: '22. Settings — Branding',
    route: '/settings?tab=branding',
    explanation: 'White-label branding settings allow the platform to be customized for different auction houses or fleet management companies. The capstone identifies multi-tenant configurability as a key enterprise requirement: logo, app name, tagline, and login messaging can all be personalized without code changes.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'settings-general',
    title: '23. Settings — General',
    route: '/settings?tab=general',
    explanation: 'General Settings control system-wide configuration including navigation layout preferences, theme management, user roles and permissions, and development logging. The RBAC system implements role-based access control as described in the capstone\'s governance framework, with admin, user, and superuser tiers.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'settings-storage',
    title: '24. Settings — Storage & About',
    route: '/settings?tab=storage',
    explanation: 'Storage monitoring tracks database usage, table row counts, and storage consumption — critical for the capstone\'s scalability analysis. The version history panel provides a complete audit trail of platform evolution, mapping each release to specific capstone requirements and academic milestones.',
    scrollBehavior: 'short',
    actions: [],
  },
  {
    id: 'profile',
    title: '25. Profile Settings',
    route: '/profile',
    explanation: 'User Profile settings manage personal information, notification preferences, and accessibility options. The profile system integrates with the capstone\'s authentication and audit logging framework, ensuring all user actions are traceable and preferences persist across sessions via the cloud backend.',
    scrollBehavior: 'short',
    actions: [],
  },
];

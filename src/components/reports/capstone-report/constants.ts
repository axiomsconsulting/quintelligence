/**
 * Capstone Report Constants
 * 
 * All static content for the academic capstone PDF report.
 */

export const TECH_STACK = [
  ['Frontend Framework', 'React 18 with TypeScript'],
  ['Build Tool', 'Vite 5'],
  ['Styling', 'Tailwind CSS + shadcn/ui component library'],
  ['State Management', 'TanStack React Query v5'],
  ['Routing', 'React Router v6'],
  ['Charts', 'Recharts'],
  ['PDF Generation', 'jsPDF'],
  ['Backend', 'Supabase (PostgreSQL + Edge Functions on Deno)'],
  ['Authentication', 'Supabase Auth with JWT + RLS'],
  ['AI Services', 'Google Gemini 2.5 Flash / Pro / Image Generation'],
  ['Web Scraping', 'Firecrawl API'],
  ['Email', 'Resend SMTP'],
];

export const FEATURES_LIST = [
  'ML-powered bus valuation engine with multiplicative factor model',
  'Champion-Challenger parallel strategy framework (MSRP / Comparable / AI)',
  'Reserve pricing advisor based on Han et al. (2021) auction research',
  'Bulk fleet valuation via CSV upload or URL scraping',
  'Comparables database with EU marketplace integrations',
  'Model Hub with training, versioning, and performance tracking',
  'Reports Centre with PDF export and scheduled email delivery',
  'White-label branding with Firecrawl theme extraction',
  'Multi-language support with database-driven translations',
  'Role-based access control (Admin / User / Superuser)',
  'Guided tour system with draggable overlay',
  'Full audit logging and data quality monitoring',
  'Curated MSRP Reference Database with AI-populated 2025/2026 pricing and fuzzy model matching',
];

export const EURO_NORM_TABLE = [
  ['Euro 6', '1.40', '+40%', 'Unrestricted city zone access; avg market price ~€96k'],
  ['Euro 5', '1.00', '0% (base)', 'Baseline standard; avg market price ~€12k'],
  ['Euro 4', '0.75', '-25%', 'Restricted in many Western EU cities'],
  ['Euro 3', '0.55', '-45%', 'Banned in most low-emission zones'],
  ['Euro 2', '0.40', '-60%', 'Limited to export/rural markets'],
  ['Euro 1', '0.30', '-70%', 'Minimal residual value'],
  ['Euro 0', '0.25', '-75%', 'Scrap candidate in most jurisdictions'],
];

export const CONDITION_TABLE = [
  ['10/10', '1.15', '+15%', 'Showroom condition — maximum premium'],
  ['7/10', '1.06', '+6%', 'Good operational condition (default)'],
  ['5/10', '1.00', '0%', 'Neutral baseline — average wear'],
  ['3/10', '0.94', '-6%', 'Below average — visible wear'],
  ['1/10', '0.88', '-12%', 'Near-scrap — significant damage'],
];

export const FEATURE_ITEMS = [
  'WiFi', 'Toilet', 'Refrigerator', 'USB Player', 'Passenger A/C',
  'CCTV', 'Leather Seats', 'Coffee Machine', 'Monitors',
];

export const RESERVE_STRATEGIES = [
  ['Competition', '80-85%', '85-92%', '3-10 days', 'Fleet liquidation, high urgency'],
  ['Balanced', '88-92%', '65-78%', '14-35 days', 'Standard auctions, moderate urgency'],
  ['Reference', '100%', '50-60%', '30-60 days', 'Value preservation, low urgency'],
  ['Premium', '105-112%', '20-35%', '45-90+ days', 'Rare/premium vehicles, no urgency'],
];

export const TABLE_DESCRIPTIONS: Record<string, string> = {
  buses: 'Fleet inventory with 20+ attributes per vehicle',
  valuation_logs: 'Pricing results with full input/output JSON',
  scraped_comparables: 'Market listings from EU marketplace sites',
  training_data: 'ML training records with actual vs predicted prices',
  model_versions: 'Model registry with accuracy metrics',
  auction_history: 'Historical sale outcomes from Fleequid',
  reason_codes: 'Explainability codes with impact ranges',
  profiles: 'User profile and notification preferences',
  original_selling_prices: 'Curated 2025/2026 MSRP reference with AI-generated images and fuzzy matching',
  buyer_personas: 'Buyer profiles with budget and regional preferences',
  seller_profiles: 'Seller profiles with urgency and storage costs',
};

export const REFERENCES = [
  'Han, Y., Zhang, W., Chen, J. et al. (2021). An Empirical Study of Reserve Price Optimisation in Real-Time Bidding. KDD \'21.',
  'Kelley Blue Book (2024). Vehicle Valuation Methodology. https://www.kbb.com',
  'European Automobile Manufacturers Association (ACEA). EU Bus & Coach Registration Statistics, 2020-2024.',
  'Fleequid S.r.l. (2024). Fleequid.com — Italy\'s first online bus auction platform.',
  'React Documentation (2024). https://react.dev',
  'Supabase Documentation (2024). https://supabase.com/docs',
  'Google Gemini API (2025). https://ai.google.dev',
  'Firecrawl API (2024). https://firecrawl.dev/docs',
  'European Parliament (2007). Regulation (EC) No 715/2007 — Euro emission standards.',
  'Myerson, R. B. (1981). Optimal Auction Design. Mathematics of Operations Research, 6(1), 58-73.',
];

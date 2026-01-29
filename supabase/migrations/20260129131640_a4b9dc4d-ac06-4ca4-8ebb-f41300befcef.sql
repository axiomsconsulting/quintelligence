-- Add new columns to version_history for prompt and credits tracking
ALTER TABLE version_history 
ADD COLUMN IF NOT EXISTS prompt_summary text,
ADD COLUMN IF NOT EXISTS credits_used integer DEFAULT 1,
ADD COLUMN IF NOT EXISTS cumulative_credits integer DEFAULT 0;

-- Insert complete version history from v1.0.0 onwards with placeholder prompts
-- First clear existing and reinsert with full data
DELETE FROM version_history;

INSERT INTO version_history (version, title, release_date, changes, is_current, prompt_summary, credits_used, cumulative_credits) VALUES
('1.0.0', 'Initial Project Setup', '2025-01-15', 
  ARRAY['Basic React + Vite + Tailwind project scaffolding', 'Initial routing structure with React Router', 'Supabase Cloud integration enabled', 'Authentication system with login/signup forms'],
  false,
  'Create a bus valuation application for Fleequid with authentication, dashboard, and basic CRUD for bus listings. Use React, Tailwind, and connect to Supabase for backend.',
  3, 3),

('1.1.0', 'Bus Data Model & Input Form', '2025-01-16',
  ARRAY['Created buses table with core fields (make, model, year, mileage)', 'Bus input form with validation', 'Euro norm selection dropdown', 'VIN field for unique identification'],
  false,
  'Add a bus input form with fields for make, model, year, mileage, VIN, and Euro emission standard. Store data in Supabase.',
  2, 5),

('1.2.0', 'Basic Valuation Engine', '2025-01-17',
  ARRAY['Implemented core valuation calculator', 'Base price with age depreciation formula', 'Euro norm pricing adjustments', 'Mileage impact calculations'],
  false,
  'Build a valuation engine that calculates bus prices based on age (depreciation), mileage, and Euro emission standard. Show reserve and starting prices.',
  4, 9),

('1.3.0', 'Dashboard & Analytics', '2025-01-18',
  ARRAY['Main dashboard with summary statistics', 'Recent valuations list', 'Data quality indicators', 'Charts for valuation trends'],
  false,
  'Create a dashboard showing total valuations, average prices, recent activity, and basic charts using Recharts.',
  3, 12),

('1.4.0', 'Comparables Database', '2025-01-19',
  ARRAY['Scraped comparables table for market data', 'Auction history tracking', 'Price comparison logic', 'Market position indicators'],
  false,
  'Add a comparables database that stores scraped bus listings from various sources. Show how the valued bus compares to market.',
  4, 16),

('1.5.0', 'ML Training Infrastructure', '2025-01-20',
  ARRAY['Training data table for model calibration', 'Model versions tracking', 'Training jobs management', 'Basic accuracy metrics'],
  false,
  'Set up ML training infrastructure with training_data and model_versions tables. Allow training new models from historical data.',
  3, 19),

('2.0.0', 'Advanced Valuation Features', '2025-01-21',
  ARRAY['Multi-factor pricing model (brand premium, height, fuel type)', 'Scrap asset detection and flat-rate pricing', 'Failed auction discount logic', 'Confidence scoring system'],
  false,
  'Enhance the valuation engine with brand premiums (Van Hool, Neoplan +20%), height bonus for luxury coaches, fuel type adjustments, and scrap asset detection.',
  5, 24),

('2.1.0', 'Import & Data Management', '2025-01-21',
  ARRAY['CSV import for bulk bus data', 'Auction history import', 'Data validation and error handling', 'Import history tracking with revert capability'],
  false,
  'Build a unified import system for CSV files. Support importing buses, auction history, and comparables. Track import history and allow reverting imports.',
  4, 28),

('2.2.0', 'User Roles & Permissions', '2025-01-22',
  ARRAY['Admin/User role system', 'Role-based access control', 'User management panel', 'Audit logging for sensitive actions'],
  false,
  'Implement user roles (admin, user) with RLS policies. Create admin panel for user management and add audit logging.',
  3, 31),

('2.3.0', 'Branding & Theming', '2025-01-22',
  ARRAY['Custom branding settings (logo, colors, app name)', 'Theme extraction from website URL', 'Dark/light mode support', 'Multi-language foundation'],
  false,
  'Add white-label branding: custom logo upload, app name, tagline. Include a feature to parse colors from any website URL for theme matching.',
  4, 35),

('2.4.0', 'Reports & Export', '2025-01-23',
  ARRAY['Valuation PDF export', 'Scheduled reports system', 'Email report delivery', 'Analytics reports with charts'],
  false,
  'Create PDF export for valuation reports. Add scheduled reports that can be emailed weekly/monthly with analytics summaries.',
  3, 38),

('2.5.0', 'API & External Integration', '2025-01-23',
  ARRAY['REST API for valuations', 'API documentation page', 'Web scraping for comparables', 'Firecrawl integration'],
  false,
  'Build a REST API endpoint for external valuation requests. Add API documentation with examples. Integrate Firecrawl for web scraping bus listings.',
  4, 42),

('2.6.0', 'Real Comparables Engine', '2025-01-23',
  ARRAY['Replaced synthetic comparables with factual database records', 'Implemented weighted similarity scoring (Make 40%, Model 20%, Year 20%, Mileage 15%, Euro 5%)', 'Added match quality badges (Excellent, Good, Fair, Weak)', 'Integrated auction_history and scraped_comparables data sources'],
  false,
  'Replace mock comparables with real database queries. Use weighted similarity scoring across multiple fields. Show match quality indicators.',
  3, 45),

('2.6.1', 'Price Waterfall Chart', '2025-01-24',
  ARRAY['Added detailed price waterfall chart showing factor contributions', 'Visualized cumulative price impact from base price to final', 'Implemented interactive tooltips with monetary values'],
  false,
  'Add a waterfall chart visualization showing how each pricing factor (age, mileage, brand, etc.) contributes to the final price step by step.',
  2, 47),

('2.6.2', 'Predictor Performance Matrix', '2025-01-25',
  ARRAY['Added interactive bubble chart for predictor performance', 'Implemented success rate and influence metrics per factor', 'Added color-coded impact visualization (positive/negative/neutral)'],
  false,
  'Create a bubble chart showing predictor performance: X-axis = success rate, Y-axis = influence, bubble size = data points. Color by impact direction.',
  2, 49),

('2.6.3', 'Data Integrity & Navigation Fixes', '2025-01-26',
  ARRAY['Fixed Valuation History "View Details" navigation error', 'Removed mock scheduled reports initialization', 'Replaced synthetic comparables with real database queries', 'Removed AI enhancement fallback mock data', 'Added empty states for components without data'],
  false,
  'Fix the View Details button in valuation history - navigation is broken. Remove all mock/synthetic data fallbacks. Show proper empty states instead.',
  2, 51),

('2.6.4', 'Predictor Matrix Data Fix', '2025-01-26',
  ARRAY['Added fallback currency contributions for legacy valuations', 'Fixed scrap asset factor tracking in waterfall charts', 'Improved empty state handling in predictor bubble chart', 'Made predictor metrics deterministic (removed randomness)'],
  false,
  'Fix the predictor matrix showing random data. Make calculations deterministic. Handle missing currencyContribution in older valuations.',
  2, 53),

('2.6.5', 'Valuation Page Cleanup', '2025-01-26',
  ARRAY['Removed misleading Seller Ask Reasonableness section', 'Removed duplicate Valuation Factors Summary card', 'Streamlined valuation report layout', 'Feature Influence Analysis is now the primary factor view'],
  false,
  'Clean up the valuation page - remove duplicate sections and the misleading Seller Ask Reasonableness. Keep Feature Influence as primary view.',
  1, 54),

('2.7.0', 'Strategy Explainer Modal & Interactive Charts', '2025-01-26',
  ARRAY['Added academic basis modal for reserve pricing strategies', 'Interactive U-shaped curve chart showing expected outcome vs reserve ratio', 'Sale probability chart with declining curve visualization', 'Clickable strategy markers with smooth scroll navigation', 'Highlight animation when scrolling to strategy sections', 'Based on Han, Popkowski Leszczyc & Zhang (2021) research'],
  false,
  'Add an academic explainer modal for reserve pricing. Show the U-shaped expected outcome curve and sale probability chart from the Han et al. 2021 paper. Make strategies clickable.',
  4, 58),

('2.7.1', 'User Invitation System', '2025-01-26',
  ARRAY['Added Invite User button to User Management panel', 'Branded invitation emails with client logo and details', 'Application feature bullet points in welcome email', 'Role-based invitation (Admin/User) with role descriptions', 'New users set their own password via email link', 'Audit logging for user invitation events'],
  false,
  'Add user invitation functionality. Admin can invite users by email with role selection. Send branded emails using Resend. New users set their password via magic link.',
  3, 61),

('2.7.2', 'Fleet Valuation Mode', '2025-01-28',
  ARRAY['Multi-bus fleet selection with quantity discounts', 'Fleet summary with aggregated pricing', 'Scrap asset detection and pricing adjustments', 'Enhanced bus selector with search and filters'],
  false,
  'Add fleet valuation mode: select multiple buses, apply quantity discounts (3-5: 3%, 6-10: 5%, 10+: 8%). Show combined totals and per-unit averages.',
  3, 64),

('2.8.0', 'Unified API & Reports Overhaul', '2025-01-29',
  ARRAY['New valuate-bus API with single, fleet, and batch modes', 'API authentication via Bearer token or x-api-key header', 'Fleet discount tiers: 2% (2-5 buses), 5% (6-9), 8% (10+)', 'Interactive API Tester with live response preview', 'Valuation Reports redesigned as sortable/filterable table', 'Collapsible row details with AI analysis', 'Fixed data extraction from nested input_data structure', 'PDF export with proper vehicle details'],
  false,
  'Overhaul the API: support single/fleet/batch modes with proper auth. Redesign Valuation Reports as a sortable table with collapsible details. Fix PDF export.',
  5, 69),

('2.8.1', 'Navigation & Version Tracking', '2025-01-29',
  ARRAY['Shortened top navigation labels for responsiveness', 'Icon-only mode on medium screens', 'Added Model Hub Algorithm documentation tab', 'Model version badge on all valuations', 'Cache invalidation after model training'],
  true,
  'Optimize top nav: shorter labels, collapse to icons on mobile. Add Algorithm tab to Model Hub with full documentation. Show model version on every valuation.',
  3, 72);
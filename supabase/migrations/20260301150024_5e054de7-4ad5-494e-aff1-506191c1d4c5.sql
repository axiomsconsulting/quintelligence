
-- demo_settings: single-row config table
CREATE TABLE public.demo_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enabled boolean NOT NULL DEFAULT true,
  mode text NOT NULL DEFAULT 'automatic',
  default_delay integer NOT NULL DEFAULT 3,
  default_scroll_speed integer NOT NULL DEFAULT 400,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.demo_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read demo_settings" ON public.demo_settings
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can update demo_settings" ON public.demo_settings
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Seed single row
INSERT INTO public.demo_settings (enabled, mode, default_delay, default_scroll_speed)
VALUES (true, 'automatic', 3, 400);

-- demo_steps: one row per configurable step
CREATE TABLE public.demo_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  step_key text UNIQUE NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  route text NOT NULL,
  scroll_behavior text NOT NULL DEFAULT 'short',
  actions jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_selected boolean NOT NULL DEFAULT false,
  sort_order integer NOT NULL DEFAULT 0,
  admin_only boolean NOT NULL DEFAULT false,
  wait_for_process boolean NOT NULL DEFAULT false,
  wait_timeout integer NOT NULL DEFAULT 10000,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.demo_steps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can read demo_steps" ON public.demo_steps
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins can insert demo_steps" ON public.demo_steps
  FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update demo_steps" ON public.demo_steps
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete demo_steps" ON public.demo_steps
  FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Trigger for updated_at
CREATE TRIGGER demo_steps_updated_at
  BEFORE UPDATE ON public.demo_steps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER demo_settings_updated_at
  BEFORE UPDATE ON public.demo_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed all ~46 steps. First 25 are is_selected=true (business-first rubric).
INSERT INTO public.demo_steps (step_key, title, description, route, scroll_behavior, actions, is_selected, sort_order, admin_only, wait_for_process, wait_timeout) VALUES
-- TIER 1: Core Business
('dashboard', '1. Dashboard Overview', 'The Dashboard provides a real-time summary of valuation activity, data quality metrics, and model performance.', '/', 'short', '[]', true, 1, false, false, 10000),
('valuation-form', '2. Valuation — Data Entry', 'The valuation form captures structured bus attributes: make, model, year, mileage, Euro norm, condition rating, and optional VIN.', '/valuation', 'short', '[{"type":"fill","target":"input[name=\"make\"], [data-testid=\"make-input\"]","value":"Mercedes-Benz","delay":300},{"type":"fill","target":"input[name=\"model\"], [data-testid=\"model-input\"]","value":"Tourismo","delay":300},{"type":"fill","target":"input[name=\"year\"], [data-testid=\"year-input\"]","value":"2019","delay":200},{"type":"fill","target":"input[name=\"mileage\"], [data-testid=\"mileage-input\"]","value":"185000","delay":200},{"type":"fill","target":"input[name=\"vin\"], [data-testid=\"vin-input\"]","value":"WDB9076572P123456","delay":300}]', true, 2, false, false, 10000),
('valuation-results', '3. Valuation Results & Reserve Price', 'The valuation engine applies the multi-factor pricing model: baseline MSRP depreciation, mileage adjustment, condition modifiers, Euro norm impact, and market calibration.', '/valuation', 'long', '[{"type":"click","target":"button[type=\"submit\"], [data-testid=\"valuate-button\"]","delay":500}]', true, 3, false, true, 10000),

-- TIER 2: Market Data & Comparables
('comparables-browse', '4. Comparables — Browse Market Data', 'The Comparables Database stores scraped listings from major EU bus marketplaces.', '/comparables?tab=browse', 'long', '[]', true, 4, false, false, 10000),
('comparables-msrp', '5. Comparables — MSRP Database', 'The MSRP Database captures original manufacturer selling prices for bus models.', '/comparables?tab=msrp', 'short', '[]', true, 5, false, false, 10000),

-- TIER 3: Reporting & Analytics
('reports-valuations', '6. Reports — Valuation History', 'Valuation Reports aggregate historical pricing outputs with filtering by date range, make/model, and confidence level.', '/reports?tab=valuations', 'long', '[]', true, 6, false, false, 10000),
('reports-analytics', '7. Reports — Market Analytics', 'Analytics Reports provide statistical insights into valuation distributions, price trends over time, and market segment analysis.', '/reports?tab=analytics', 'short', '[]', true, 7, false, false, 10000),
('reports-algorithm', '8. Reports — Algorithm Documentation', 'The Algorithm Documentation details the mathematical foundations of the valuation engine.', '/reports?tab=algorithm', 'long', '[]', true, 8, false, false, 10000),
('reports-ml-performance', '9. Reports — ML Performance', 'ML Performance Reports track model accuracy metrics (RMSE, MAE, R²) across versions.', '/reports?tab=ml-performance', 'short', '[]', true, 9, false, false, 10000),
('reports-capstone', '10. Reports — Capstone Export', 'The Capstone Report Export generates a comprehensive PDF covering all sections of the academic document.', '/reports?tab=capstone', 'short', '[]', true, 10, false, false, 10000),

-- TIER 4: Explainability & Documentation
('docs-reason-codes', '11. Documentation — Reason Codes (XAI)', 'Reason Codes are the explainability backbone of the valuation system.', '/documentation?tab=reason-codes', 'long', '[]', true, 11, false, false, 10000),
('docs-api', '12. Documentation — API Reference', 'The API Documentation provides a complete reference for the valuation engine programmatic interface.', '/documentation?tab=api', 'short', '[]', true, 12, false, false, 10000),
('docs-architecture', '13. Documentation — Architecture', 'The Architecture Diagram visualizes the full system stack.', '/documentation?tab=architecture', 'short', '[]', true, 13, false, false, 10000),
('docs-walkthrough', '14. Documentation — Walkthrough', 'The interactive Walkthrough provides step-by-step guidance through core user journeys.', '/documentation?tab=walkthrough', 'short', '[]', true, 14, false, false, 10000),

-- TIER 5: Data Pipeline & ML Operations
('comparables-scraper', '15. Comparables — Scraper Pipeline', 'The web scraper uses Firecrawl to extract structured bus listing data from marketplace websites.', '/comparables?tab=scraper', 'short', '[]', true, 15, false, false, 10000),
('comparables-history', '16. Comparables — Scrape History', 'Scrape History provides an audit trail of all data collection jobs.', '/comparables?tab=history', 'short', '[]', true, 16, false, false, 10000),
('reports-scheduled', '17. Reports — Scheduled Reports', 'Scheduled Reports automate recurring report generation and email distribution.', '/reports?tab=scheduled', 'short', '[]', true, 17, false, false, 10000),
('model-hub-training', '18. Model Hub — Training', 'The Model Training interface manages the ML pipeline.', '/model-hub?tab=training', 'long', '[]', true, 18, true, false, 10000),
('model-hub-analytics', '19. Model Hub — Analytics', 'Model Analytics provides deep-dive visualizations into feature importance and correlation heatmaps.', '/model-hub?tab=analytics', 'short', '[]', true, 19, true, false, 10000),
('model-hub-import', '20. Model Hub — Data Import', 'The unified import pipeline supports CSV, JSON, and API-based data ingestion.', '/model-hub?tab=import', 'short', '[]', true, 20, true, false, 10000),
('model-hub-recalculate', '21. Model Hub — Recalculate', 'Bulk Recalculation re-runs the valuation engine across all buses in the fleet.', '/model-hub?tab=recalculate', 'short', '[]', true, 21, true, false, 10000),

-- TIER 6: Platform Configuration
('settings-branding', '22. Settings — Branding', 'White-label branding settings allow the platform to be customized for different auction houses.', '/settings?tab=branding', 'short', '[]', true, 22, false, false, 10000),
('settings-general', '23. Settings — General', 'General Settings control system-wide configuration including navigation layout preferences and theme management.', '/settings?tab=general', 'short', '[]', true, 23, false, false, 10000),
('settings-storage', '24. Settings — Storage & About', 'Storage monitoring tracks database usage, table row counts, and storage consumption.', '/settings?tab=storage', 'short', '[]', true, 24, false, false, 10000),
('profile', '25. Profile Settings', 'User Profile settings manage personal information, notification preferences, and accessibility options.', '/profile', 'short', '[]', true, 25, false, false, 10000),

-- ADDITIONAL STEPS (not selected by default)
('bulk-valuation-urls', '26. Bulk Valuation — URLs', 'Submit multiple bus listing URLs for batch valuation processing.', '/bulk-valuation?tab=urls', 'short', '[]', false, 26, false, false, 10000),
('bulk-valuation-csv', '27. Bulk Valuation — CSV Upload', 'Upload a CSV file with bus data for bulk valuation.', '/bulk-valuation?tab=csv', 'short', '[]', false, 27, false, false, 10000),
('bulk-valuation-paste', '28. Bulk Valuation — Paste Data', 'Paste bus data directly for quick batch valuation.', '/bulk-valuation?tab=paste', 'short', '[]', false, 28, false, false, 10000),
('ml-dashboard-quality', '29. ML Dashboard — Data Quality', 'Overview of data quality metrics across the training dataset.', '/ml-dashboard?tab=data-quality', 'short', '[]', false, 29, false, false, 10000),
('ml-dashboard-import', '30. ML Dashboard — Import Quality', 'Quality assessment of imported data batches.', '/ml-dashboard?tab=import-quality', 'short', '[]', false, 30, false, false, 10000),
('ml-dashboard-vin', '31. ML Dashboard — VIN Quality', 'VIN-level quality analysis and auction history validation.', '/ml-dashboard?tab=vin-quality', 'short', '[]', false, 31, false, false, 10000),
('ml-dashboard-distribution', '32. ML Dashboard — Distribution', 'Statistical distribution analysis of key features.', '/ml-dashboard?tab=distribution', 'short', '[]', false, 32, false, false, 10000),
('ml-dashboard-temporal', '33. ML Dashboard — Temporal Bias', 'Analysis of temporal bias in training data and predictions.', '/ml-dashboard?tab=temporal-bias', 'short', '[]', false, 33, false, false, 10000),
('ml-dashboard-performance', '34. ML Dashboard — Model Performance', 'Detailed model performance metrics and error analysis.', '/ml-dashboard?tab=model-performance', 'short', '[]', false, 34, false, false, 10000),
('ml-dashboard-accuracy', '35. ML Dashboard — Accuracy Tracker', 'Track prediction accuracy over time with trend analysis.', '/ml-dashboard?tab=accuracy-tracker', 'short', '[]', false, 35, false, false, 10000),
('model-training-versions', '36. Model Training — Versions', 'View and manage model version history.', '/model-training?tab=versions', 'short', '[]', false, 36, true, false, 10000),
('model-training-data', '37. Model Training — Data', 'Browse and manage training data records.', '/model-training?tab=data', 'short', '[]', false, 37, true, false, 10000),
('model-training-quality', '38. Model Training — Data Quality', 'Quality filters and validation for training data.', '/model-training?tab=data-quality', 'short', '[]', false, 38, true, false, 10000),
('model-training-history', '39. Model Training — History', 'Training job history with metrics and status tracking.', '/model-training?tab=history', 'short', '[]', false, 39, true, false, 10000),
('model-training-research', '40. Model Training — Research', 'Research insights and academic analysis tools.', '/model-training?tab=research', 'short', '[]', false, 40, true, false, 10000),
('unified-import', '41. Unified Import — Import', 'Import data from various sources with validation.', '/import?tab=import', 'short', '[]', false, 41, false, false, 10000),
('unified-import-manage', '42. Unified Import — Manage', 'Manage imported data records and batches.', '/import?tab=manage', 'short', '[]', false, 42, false, false, 10000),
('unified-import-history', '43. Unified Import — History', 'View import history with success/error details.', '/import?tab=history', 'short', '[]', false, 43, false, false, 10000),
('settings-notifications', '44. Settings — Notifications', 'Configure email alerts, weekly digests, and price change notifications.', '/settings?tab=notifications', 'short', '[]', false, 44, false, false, 10000),
('settings-users', '45. Settings — Users', 'User management panel for role assignment and invitations.', '/settings?tab=users', 'short', '[]', false, 45, true, false, 10000),
('settings-versions', '46. Settings — Versions', 'Platform version history and changelog.', '/settings?tab=versions', 'short', '[]', false, 46, false, false, 10000);

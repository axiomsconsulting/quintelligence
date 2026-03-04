-- Resize speaker notes to match step durations
-- Default 3s: 1-2 sentences. 5s: 2-3 sentences. 6s+: 3-5 sentences. 10s: 4-5 sentences.

UPDATE demo_steps SET speaker_notes = 'Dashboard — the command center. KPI cards show fleet value, valuations performed, data quality, and active model version.' WHERE step_key = 'dashboard-overview';

UPDATE demo_steps SET speaker_notes = 'Inventory tab — every registered bus with make, model, year, mileage, and valuation status.' WHERE step_key = 'dashboard-inventory';

UPDATE demo_steps SET speaker_notes = 'URL Fetch — paste a listing URL and the system extracts vehicle details automatically using AI parsing. Watch the extraction progress in real-time. Once complete, a full valuation is generated instantly — no manual data entry required. This is our fastest path from listing to price.' WHERE step_key = 'valuation-fetch';

UPDATE demo_steps SET speaker_notes = 'Manual Entry — fill in vehicle details by hand. Sample data auto-populates a Mercedes-Benz Tourismo. The pricing engine runs on submission.' WHERE step_key = 'valuation-manual';

UPDATE demo_steps SET speaker_notes = 'Bulk Upload — valuate an entire fleet from a single CSV. Results are batched and downloadable.' WHERE step_key = 'valuation-bulk';

UPDATE demo_steps SET speaker_notes = 'Fleet Mode — portfolio-level view with aggregate fleet value and value composition. Select multiple buses for group valuation with quantity-based discounts.' WHERE step_key = 'valuation-fleet';

UPDATE demo_steps SET actions = '[{"type":"click","delay":600,"target":"table tbody tr:nth-child(1) input[type=checkbox], table tbody tr:nth-child(1) td:first-child"},{"type":"click","delay":600,"target":"table tbody tr:nth-child(2) input[type=checkbox], table tbody tr:nth-child(2) td:first-child"},{"type":"click","delay":600,"target":"table tbody tr:nth-child(3) input[type=checkbox], table tbody tr:nth-child(3) td:first-child"}]'::jsonb, step_delay = 5 WHERE step_key = 'valuation-fleet';

UPDATE demo_steps SET speaker_notes = 'Revalue — re-run valuations with updated market data to track depreciation over time.' WHERE step_key = 'valuation-revalue';

UPDATE demo_steps SET speaker_notes = 'History — complete audit trail of every valuation with timestamp, method, and confidence score.' WHERE step_key = 'valuation-history';

UPDATE demo_steps SET speaker_notes = 'Comparables Database — market intelligence engine powering our pricing algorithms.' WHERE step_key = 'comparables-browse';

UPDATE demo_steps SET speaker_notes = 'MSRP Database — original manufacturer prices used to calculate depreciation curves.' WHERE step_key = 'comparables-msrp';

UPDATE demo_steps SET speaker_notes = 'Scraper — collect fresh market data from supported listing sites with configurable schedules.' WHERE step_key = 'comparables-scraper';

UPDATE demo_steps SET speaker_notes = 'Scrape History — job tracking with pages scraped, items found, and API usage monitoring.' WHERE step_key = 'comparables-jobs';

UPDATE demo_steps SET speaker_notes = 'Reason Codes — pricing adjustment factors. Each code has direction, weight range, and required data fields.' WHERE step_key = 'docs-reason-codes';

UPDATE demo_steps SET speaker_notes = 'API sub-tab — reason codes exposed programmatically for external integration.' WHERE step_key = 'docs-reason-api';

UPDATE demo_steps SET speaker_notes = 'Categories — Vehicle, Market, Condition, and Regulatory groupings for pricing factors.' WHERE step_key = 'docs-reason-categories';

UPDATE demo_steps SET speaker_notes = 'API Reference — comprehensive developer docs covering auth, endpoints, schemas, and rate limits. Every endpoint has a live tester. Code snippets in multiple languages. Webhook configuration for event-driven integrations.' WHERE step_key = 'docs-api';

UPDATE demo_steps SET speaker_notes = 'Architecture Diagram — complete data flow from ingestion through ML training to price prediction.' WHERE step_key = 'docs-capstone-arch';

UPDATE demo_steps SET speaker_notes = 'Walkthrough — step-by-step methodology from raw data through comparable matching to calibration.' WHERE step_key = 'docs-capstone-walkthrough';

UPDATE demo_steps SET speaker_notes = 'Academic References — research papers underpinning our algorithms, including Han et al. on reserve pricing.' WHERE step_key = 'docs-capstone-academic';

UPDATE demo_steps SET speaker_notes = 'Research Insights — feature importance rankings, correlation heatmaps, and model comparison studies.' WHERE step_key = 'docs-capstone-research';

UPDATE demo_steps SET speaker_notes = 'Full Capstone Report — 17+ section document covering methodology, validation, and roadmap. Exportable as branded PDF with live data tables. The deliverable for academic review or investor due diligence.' WHERE step_key = 'docs-capstone-report';

UPDATE demo_steps SET speaker_notes = 'Valuation Reports — per-vehicle reporting with date filters. Export to CSV or PDF.' WHERE step_key = 'reports-valuations';

UPDATE demo_steps SET speaker_notes = 'Analytics — market trend charts showing price movements, volume, and seasonal patterns.' WHERE step_key = 'reports-analytics';

UPDATE demo_steps SET speaker_notes = 'ML Performance — R-squared, MAE, RMSE metrics comparing model versions for accuracy.' WHERE step_key = 'reports-ml-perf';

UPDATE demo_steps SET speaker_notes = 'Version History — every training run logged with data points and resulting metrics.' WHERE step_key = 'reports-ml-history';

UPDATE demo_steps SET speaker_notes = 'Scheduled Reports — automated daily, weekly, or monthly deliveries to email recipients.' WHERE step_key = 'reports-scheduled';

UPDATE demo_steps SET speaker_notes = 'Training Data — individual records with actual vs predicted prices. Correct outliers here.' WHERE step_key = 'modelhub-training-data';

UPDATE demo_steps SET speaker_notes = 'Data Quality — completeness, accuracy, and consistency scores for dataset health.' WHERE step_key = 'modelhub-training-quality';

UPDATE demo_steps SET speaker_notes = 'Training History — complete log of all training jobs with metrics and error details.' WHERE step_key = 'modelhub-training-history';

UPDATE demo_steps SET speaker_notes = 'Quality Analytics — field-by-field completeness heatmap to guide data collection.' WHERE step_key = 'modelhub-analytics-quality';

UPDATE demo_steps SET speaker_notes = 'Import Quality — per-batch quality scores compared to overall dataset baseline.' WHERE step_key = 'modelhub-analytics-import';

UPDATE demo_steps SET speaker_notes = 'Auction Quality — sale events, hammer prices, lot sizes, and VIN coverage metrics.' WHERE step_key = 'modelhub-analytics-auction';

UPDATE demo_steps SET speaker_notes = 'Distribution charts — statistical shape of price, mileage, and age with outlier detection.' WHERE step_key = 'modelhub-analytics-dist';

UPDATE demo_steps SET speaker_notes = 'Temporal Analysis — time-based bias detection and seasonal drift in predictions.' WHERE step_key = 'modelhub-analytics-temporal';

UPDATE demo_steps SET speaker_notes = 'Live Performance — real-time accuracy monitoring as actual sale prices become known.' WHERE step_key = 'modelhub-analytics-perf';

UPDATE demo_steps SET speaker_notes = 'Accuracy Tracker — R-squared, MAE, RMSE evolution across model versions over time.' WHERE step_key = 'modelhub-analytics-tracker';

UPDATE demo_steps SET speaker_notes = 'Import tab — CSV upload, web scraping, or API push with intelligent column mapping.' WHERE step_key = 'modelhub-import';

UPDATE demo_steps SET speaker_notes = 'Data Management — export, deduplication, and storage monitoring tools.' WHERE step_key = 'modelhub-import-manage';

UPDATE demo_steps SET speaker_notes = 'Import History — every import logged with row counts, errors, and revert capability.' WHERE step_key = 'modelhub-import-history';

UPDATE demo_steps SET speaker_notes = 'Branding — white-label the application with custom logo, name, and favicon.' WHERE step_key = 'settings-branding';

UPDATE demo_steps SET speaker_notes = 'General Settings — currency, region, units, and navigation layout preferences.' WHERE step_key = 'settings-general';

UPDATE demo_steps SET speaker_notes = 'Notifications — toggle email alerts, price changes, and weekly digest per channel.' WHERE step_key = 'settings-notifications';

UPDATE demo_steps SET speaker_notes = 'User Management — invite users, assign roles, and manage accounts.' WHERE step_key = 'settings-users';

UPDATE demo_steps SET speaker_notes = 'Feature Steps — customise the guided tour ordering, timing, and content.' WHERE step_key = 'settings-features';

UPDATE demo_steps SET speaker_notes = 'Version History — development changelog with release dates and credit usage.' WHERE step_key = 'settings-versions';

UPDATE demo_steps SET speaker_notes = 'About — complete feature catalogue, storage usage, and system health.' WHERE step_key = 'settings-about';

UPDATE demo_steps SET speaker_notes = 'Profile — personalise your account with display name, avatar, and preferences.' WHERE step_key = 'profile';
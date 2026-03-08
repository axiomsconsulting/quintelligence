

# Fix: Complete i18n Coverage Across All UI Components

## Root Cause Analysis

The translation system architecture is correct — 600 keys exist per language (en, it, es, de, nl, fr) and the `TranslationContext` properly fetches and applies them. The problem is **most component code never calls `t()`**. Strings are hardcoded in English directly in JSX. When Italian is selected, only the ~30% of strings that were wrapped in `t()` translate; the rest stay English.

### Evidence from Screenshots

| Page | What's Italian | What's still English |
|------|---------------|---------------------|
| Dashboard | "Nuova valutazione", "Inventario" (nav) | "Welcome back", "Feature Explorer", "Platform Overview", table headers "Vehicle/Year/Mileage/Condition/Status/Reserve Price", filter dropdowns "All Status/Recently Added", "Filters", "Export CSV", pagination "Previous/Next/Showing" |
| Settings | Tab labels translated | "Branding Settings", "Customize your application's…", "Application Name", "Client Name", "Language Settings", "Save Branding Settings", "Preview", "How your branding will appear", layout labels "Sidebar/Top Nav/Bottom", notification labels "Email Alerts/Weekly Digest" |
| Reports | Title translated | "Dashboard Analytics", "ML Performance", "Scheduled Reports" tab labels, "Analytics Overview", all stat card titles "Total Fleet/Pending Valuation/Valued Assets/Average Price", descriptions, "Export PNG/PDF", "Daily Valuation Activity" |
| Profile | Some labels translated | "Profile Picture", "Upload a photo to…", "Personal Information", "Change Password", helper text |
| Comparables | Title/subtitle translated | "Schedule Settings", "Deduplication", tab labels "Browse/Scraper/History/MSRP", "Export CSV", "Export to Training", "Search by make, model…", sort labels |
| Models | Some translated | "Trained Feb 12, 2026", table column headers "Type/Vehicle/Predicted/Actual/Difference/Source" |
| Documentation | Tab labels translated | Table content headers "Code/Impact/Description/Examples", "All Categories", "Add Code", "Search codes…" |

## Plan

### Phase 1: Wrap all remaining hardcoded strings with `t()` calls

**Files to modify** (~25 components, grouped by page):

**Dashboard ecosystem:**
- `src/pages/Dashboard.tsx` — Status filter options (lines 415-419), sort dropdown options (428-441), "Filters" button (450), "Export CSV" (467), "Clear all" (477), advanced filter labels "Make/Model/Euro Norm/Condition/Year From/Year To/Mileage Min/Max" (490-598), "Showing X of Y assets" (604, 719), table headers "Vehicle/Year/Mileage/Condition/Status/Reserve Price/Starting Price" (622-628), pagination "Previous/Next" (729, 759), empty state text (769-778), detail dialog labels (820-861)
- `src/components/dashboard/DashboardStatsGrid.tsx` — All stat labels: "Model Version", "Accuracy", "MAE", "R² Score", "Training Data", "Data Quality", "Comparables", "Valuations", "Auction Records", "Scrape Jobs", "Platform Overview"
- `src/components/dashboard/FeatureExplorerCard.tsx` — "Feature Explorer", badge level names, "Explore"/"Resume" buttons, "discovered" text
- `src/components/dashboard/ActivitySummaryBanner.tsx` — Check for hardcoded strings

**Reports ecosystem:**
- `src/components/reports/AnalyticsReports.tsx` — "Analytics Overview", description paragraph, "Export PNG/PDF", "Fleet Analytics Overview", "Last 30 days performance summary", "Uptrend/Downtrend/Stable", card titles "Total Fleet/Pending Valuation/Valued Assets/Average Price", card descriptions, "Daily Valuation Activity", "30 days ago/Today"
- `src/components/reports/MLPerformanceReports.tsx` — Check all labels
- `src/components/reports/ScheduledReports.tsx` — Check all labels
- `src/pages/Reports.tsx` — Tab labels "Dashboard Analytics/ML Performance/Scheduled Reports"

**Settings ecosystem:**
- `src/components/settings/BrandingSettings.tsx` — "Branding Settings", "Customize your application's…", all field labels, "Language Settings", "Save Branding Settings", "Preview", "How your branding will appear"
- `src/pages/Settings.tsx` — Layout option labels "Sidebar/Top Nav/Bottom", descriptions, notification labels "Email Alerts/Weekly Digest/Price Change Alerts" and their descriptions, theme labels "Light/Dark", "Enable Sub-Menus" text, mobile notice text, region options
- `src/components/settings/ThemeManager.tsx` — Check labels
- `src/components/settings/StorageUsagePanel.tsx` — Check labels
- `src/components/settings/DemoSettingsPanel.tsx` — Check labels
- `src/components/settings/DemoStepsManager.tsx` — Check labels
- `src/components/settings/UserManagementPanel.tsx` — Check labels

**Valuation ecosystem:**
- `src/components/valuation/ValuationResult.tsx` — Check remaining hardcoded strings
- `src/components/valuation/ValuationExport.tsx` — Check labels
- `src/components/valuation/ValuationHistory.tsx` — Check labels
- `src/components/valuation/BusDetailsSummaryCard.tsx` — Field labels
- `src/components/valuation/AIValuationEnhancer.tsx` — Check labels
- `src/components/valuation/MultiScenarioComparison.tsx` — Check labels
- `src/components/valuation/ReserveStrategyMatrix.tsx` — Check labels

**Other:**
- `src/components/layout/UserProfileDropdown.tsx` — Menu items
- `src/components/comparables/IntegratedSiteList.tsx` — Tab labels, buttons
- `src/components/comparables/ScheduleSettingsPanel.tsx` — Labels
- `src/components/comparables/DeduplicationPanel.tsx` — Labels
- `src/components/comparables/MSRPDatabasePanel.tsx` — Labels

### Phase 2: Add ~200 new translation keys to `defaultTranslations`

Add all newly identified keys to the `defaultTranslations` object in `TranslationContext.tsx`. These cover:
- Dashboard filter/sort/table/pagination labels (~40 keys)
- DashboardStatsGrid stat labels (~12 keys)
- Reports/Analytics card titles and descriptions (~25 keys)
- Settings/Branding form labels (~30 keys)
- Settings notification and layout labels (~20 keys)
- Remaining child component labels (~70 keys)

### Phase 3: Populate translations in database for all 5 non-English languages

After adding all new keys to `defaultTranslations`:
1. Upsert all English keys into the `translations` table
2. Call the `bulk-translate` edge function for each of it, es, de, nl, fr with `mode=top-up` to translate only the newly added keys

### Estimated scope
- ~25 component files modified
- ~200 new translation keys added
- All 6 active languages (en + 5) will have complete coverage
- No database schema changes needed


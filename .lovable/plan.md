

# Audit: Unimplemented Features and Stubbed/Mock Data

## Findings

### 1. STUBBED: Scheduled Reports -- "Send Test" Button Is Fake
**File**: `src/components/reports/ScheduledReports.tsx` (line 168-175)
**Issue**: The `handleSendTest` function does nothing real. It waits 2 seconds via `setTimeout` then shows a success toast. No edge function or email service is called. The entire scheduled reports email delivery system is UI-only -- schedules are saved to the database but never executed.
**Fix**: Either remove the "Send Test" button and add a disclaimer that email delivery is not yet connected, or implement an edge function that generates and sends the report email using a service like Resend.

---

### 2. STUBBED: Notification Preferences Are Local State Only
**File**: `src/pages/Settings.tsx` (lines 22-35, 289-317)
**Issue**: The Notifications tab (Email Alerts, Weekly Digest, Price Change Alerts) uses `useState` with hardcoded defaults. Toggling a switch shows `toast.success("Settings updated")` but the preference is never saved to the database. Refreshing the page resets all toggles.
**Fix**: Persist notification preferences to a `user_preferences` table or the existing `profiles` table, and load them on mount.

---

### 3. STUBBED: "Discover New Bus Sites" Button Shows "Coming Soon"
**File**: `src/pages/ComparablesDatabase.tsx` (lines 1178-1191)
**Issue**: The AI-powered site discovery button explicitly shows a "Coming soon" toast. This is a clearly unimplemented feature.
**Fix**: Either implement it using Lovable AI to suggest bus listing websites, or remove the button entirely to avoid dead-end UX.

---

### 4. STATIC DATA: Correlation Heatmap and Feature Gap Analysis
**Files**: `src/components/training/CorrelationHeatmap.tsx`, `src/components/training/FeatureGapAnalysis.tsx`
**Issue**: Both components use hardcoded constant arrays (`CORRELATION_DATA`, `CURRENT_ENGINE_FEATURES`, `RESEARCH_FEATURES`) rather than reading from the database. However, these are explicitly labeled as "External Research" and the `ResearchInsightsPanel` warns users this is a static snapshot. This is **acceptable by design** per the project memory, but should be acknowledged.
**Status**: Intentional -- no action needed unless dynamic research data ingestion is desired.

---

### 5. STATIC DATA: Brand/Model Lists in Valuation Form
**File**: `src/pages/ListMyBus.tsx` (lines 85-105)
**Issue**: `BRANDS` and `BRAND_MODELS` are hardcoded arrays. Adding a new bus brand or model requires a code change.
**Status**: Acceptable for now as a curated list, but could be enhanced to also pull from the `scraped_comparables` table to suggest brands/models seen in real data.

---

### 6. NOT CONNECTED: Scheduled Report Execution (No Cron/Trigger)
**File**: `src/components/reports/ScheduledReports.tsx`
**Issue**: The scheduled_reports table stores report schedules with `next_run_at` dates, but there is no cron job, database trigger, or edge function that actually runs reports at those times. The `last_sent_at` column will never be populated.
**Fix**: This requires a backend cron mechanism (e.g., pg_cron or an external scheduler) to execute reports on schedule.

---

## Summary Table

| # | Issue | Type | Severity | Effort |
|---|-------|------|----------|--------|
| 1 | "Send Test" email is a setTimeout fake | Stubbed | High | Medium |
| 2 | Notification preferences not persisted | Stubbed | Medium | Low |
| 3 | "Discover Sites" shows "Coming soon" | Unimplemented | Low | Medium |
| 4 | Correlation/Feature data is static constants | Static (intentional) | Info | N/A |
| 5 | Brand/Model lists hardcoded | Static (acceptable) | Info | Low |
| 6 | Scheduled report execution not wired | Unimplemented backend | High | High |

---

## Recommended Implementation Priority

1. **Notification preferences persistence** (Low effort, quick win -- save to profiles table)
2. **Remove or label the "Send Test" button** (either connect it or make it honest)
3. **Remove "Discover Sites" button** or replace with actual AI call
4. **Scheduled report execution** is a larger backend task -- flag it as a roadmap item or remove the feature

## Technical Details

### Files to modify:
- `src/pages/Settings.tsx` -- Persist notification toggles to database
- `src/components/reports/ScheduledReports.tsx` -- Remove fake `handleSendTest` or implement real email sending via edge function
- `src/pages/ComparablesDatabase.tsx` -- Remove "Coming soon" button or implement AI site discovery
- Optionally: create `supabase/functions/send-scheduled-report/index.ts` for real email delivery

### Database changes needed:
- Add notification columns to `profiles` table (or create `user_preferences` table)
- No other schema changes required


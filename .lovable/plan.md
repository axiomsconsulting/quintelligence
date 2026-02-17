
# Fix Firecrawl Usage Stats: Use Real Scrape Job Data

## Problem
The `firecrawl_usage` table is always empty because the `scrape-bus-listings` edge function never inserts records into it after completing a scrape. The real usage data lives in the `scrape_jobs` table (20 jobs, 207 items saved).

## Solution
Instead of querying an empty `firecrawl_usage` table, derive usage stats directly from `scrape_jobs` -- which already tracks every scrape run with status, items saved, pages crawled, and timestamps.

No special Firecrawl API permissions are needed -- this is purely a data source mismatch in the app.

## Changes

### 1. Update ScheduleSettingsPanel usage query
**File:** `src/components/comparables/ScheduleSettingsPanel.tsx`

Replace the `firecrawl-usage` query to read from `scrape_jobs` instead:
- **Total Pages**: sum of `pages_crawled` from all completed jobs
- **This Month**: same, filtered to current month
- **Total Jobs**: count of all jobs

This gives accurate, live numbers with zero additional infrastructure.

### 2. Optionally log to firecrawl_usage from the edge function
**File:** `supabase/functions/scrape-bus-listings/index.ts`

After a successful scrape completes, insert a row into `firecrawl_usage` with `pages_scraped` and `job_id` so the table accumulates data going forward. This is a secondary fix -- the primary fix (reading from `scrape_jobs`) works immediately with existing data.

---

## Technical Details

| File | Change |
|------|--------|
| `src/components/comparables/ScheduleSettingsPanel.tsx` | Switch query from `firecrawl_usage` to `scrape_jobs` for usage stats |
| `supabase/functions/scrape-bus-listings/index.ts` | Add `firecrawl_usage` insert after successful scrape completion |

No new dependencies or permissions required.

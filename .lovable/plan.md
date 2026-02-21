

# MSRP Reference Database: Visible, Editable, AI-Populated

## Overview

The `original_selling_prices` table already exists with 117 records across 20 makes and 74 models. This plan will:

1. Create a new **"MSRP Database"** tab in the Comparables section showing all records in an editable table with AI-generated images
2. Build a backend function to bulk-populate the database with **current 2025/2026 MSRP data** for all major + minor manufacturers using AI grounding
3. Update the valuation algorithm to use this curated MSRP table as the single source of truth, eliminating hardcoded fallback maps

## What Changes

### 1. New Edge Function: `populate-msrp-database`

A new backend function that:
- Accepts a list of make/model combinations (or "auto-discover" mode that pulls unique makes from `scraped_comparables` and `buses` tables)
- For each make/model, queries AI (Gemini) with grounding instructions to find the **latest 2025/2026 new list price** for the current-generation model
- Upserts results into `original_selling_prices` with `source: 'ai_grounded'`, `year_from: 2025`, `year_to: 2026`
- Returns a progress summary of records added/updated
- Covers all 20 existing makes plus any additional makes found in comparables (Bova, DAF, Heuliez, BredaMenarinibus, Optare, Renault, Beulas)

### 2. Add `image_url` Column to `original_selling_prices`

A database migration to add an `image_url TEXT` column to the existing table. This will store an AI-generated stock image for each make/model/variant combination, generated on-demand via the existing `generate-stock-image` infrastructure.

### 3. New Tab: "MSRP Database" in Comparables Page

A new tab added to `src/pages/ComparablesDatabase.tsx` (or a dedicated component) containing:
- **Filterable table** of all `original_selling_prices` records showing: Make, Model, Variant, MSRP (EUR), Confidence, Source, Year Range, and a thumbnail image
- **Inline editing**: Click any price/variant/year cell to edit in-place; changes save to database immediately
- **"Refresh with AI" button** per row: re-queries the `lookup-original-price` function for that specific make/model to get updated pricing
- **"Bulk Populate" button** (admin only): triggers `populate-msrp-database` to discover and fill gaps for all manufacturers found in comparables/valuations
- **"Generate Image" button** per row: generates a stock image for that make/model using the existing stock image pipeline
- **Add new record** form: manually add a make/model/variant with price
- **Delete** individual records (admin only)
- Statistics banner showing total records, coverage percentage (how many unique make/model combos in comparables have an MSRP entry)

### 4. Update Valuation Algorithm

Modify `src/lib/valuation-engine/calculator.ts` and `baseline-pricing.ts`:
- Remove the hardcoded `MAKE_BASELINE_PRICES` and `MAKE_FALLBACK_PRICES` maps
- The `getOriginalSellingPrice()` function already queries the database first -- this remains unchanged
- Update the fallback chain: if no database record exists, the system now explicitly warns that no MSRP is available rather than silently using a generic average
- The valuation result's `baselineInfo` already surfaces the source -- the UI will show whether the MSRP came from the curated database or a fallback

### 5. Update `lookup-original-price` Edge Function

Modify the AI prompt to emphasize:
- Only return **current-generation (2025/2026) new list prices** as MSRP
- Do not attempt to guess what a 2008 model cost when new in 2008 -- use the current equivalent model's price instead
- This aligns with the user's requirement: "use only the latest available models pricing data as MSRP"

## Technical Details

### Database Migration

```sql
ALTER TABLE original_selling_prices 
  ADD COLUMN IF NOT EXISTS image_url TEXT;
```

### New Edge Function: `populate-msrp-database`

- Queries `scraped_comparables` and `buses` for all distinct make/model combinations
- Cross-references with existing `original_selling_prices` to find gaps
- For each gap, calls AI with grounding to get 2025/2026 MSRP
- Upserts into database with high confidence scores for verified data
- Processes in batches of 5 to avoid rate limits
- Returns summary: `{ total: N, added: N, updated: N, failed: N }`

### New Component: `src/components/comparables/MSRPDatabasePanel.tsx`

- Fetches from `original_selling_prices` with React Query
- Editable cells using controlled inputs with save-on-blur
- Image thumbnails with lazy loading
- Filter by make, source, confidence level
- Sort by any column
- Pagination (20 per page)

### Valuation Flow (Updated)

```text
Valuation Request (Make: Mercedes-Benz, Model: Tourismo, Year: 2013)
    |
    v
[1] Query original_selling_prices for "Mercedes-Benz Tourismo"
    -> Found: MSRP = EUR 320,000 (2025 list price, confidence: 0.90)
    |
    v
[2] Apply depreciation factors:
    - Age: 13 years -> 0.065^13 = 0.394 multiplier
    - Euro Norm, Condition, Mileage, Features...
    |
    v
[3] Reserve Price = EUR 320,000 * 0.394 * [other factors]
    -> No more guessing what a 2013 Tourismo cost in 2013
    -> Uses today's equivalent new price as the depreciation anchor
```

### Coverage Gap Analysis

Current MSRP database has 20 makes. Comparables database contains these additional makes not yet in MSRP: **Bova, DAF, Heuliez, BredaMenarinibus, Optare, Renault, Beulas Scania**. The bulk populate function will add these automatically.

### Files to Create
- `supabase/functions/populate-msrp-database/index.ts` -- new edge function
- `src/components/comparables/MSRPDatabasePanel.tsx` -- new UI component

### Files to Modify
- `src/pages/ComparablesDatabase.tsx` -- add "MSRP Database" tab
- `supabase/functions/lookup-original-price/index.ts` -- update AI prompt for 2025/2026 focus
- `src/lib/valuation-engine/baseline-pricing.ts` -- remove hardcoded fallback maps, rely on database
- `src/lib/valuation-engine/calculator.ts` -- remove duplicate `MAKE_BASELINE_PRICES` map
- `supabase/config.toml` -- register new edge function


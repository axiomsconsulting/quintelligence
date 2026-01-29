
# Implementation Plan: Fleequid Data Alignment & Fleet Valuation Feature

## ✅ IMPLEMENTED
This plan addresses two key requirements:
1. **Data Schema Alignment**: Ensure the app correctly handles Fleequid's data semantics as clarified in the Q&A
2. **Fleet/Group Valuation**: Enable multi-bus selection for combined fleet valuations

---

## Part 1: Data Schema Improvements

### 1.1 Add Missing Database Columns
Add columns to properly track Fleequid's data distinctions:

**auction_history table:**
- `sale_event_type` (text) - 'auction' or 'buynow' to distinguish pricing semantics

**buses table:**
- `to_be_scrapped` (boolean) - Legal scrap requirement (distinct from `scrap_flg` which means actually sold to scrapyard)
- `seats` (integer) - Driver + passenger seats (seatsFromS1)
- `standing_places` (integer) - Standing capacity (StandingPlacesFromS2)
- `total_capacity` (integer) - Computed sum of seats + standing
- `window_type` (text) - 'single' or 'double' glazing

### 1.2 Update Valuation Engine Logic
Modify `src/lib/valuation-engine/calculator.ts`:
- Differentiate `toBeScrapped` (legal flag) from `scrapFlg` (actual scrap sale)
- Only use `scrapFlg === true` for scrap pricing regime
- Treat `toBeScrapped === true` as a negative factor (-15% "legal scrap pending") but not flat-rate pricing

### 1.3 Update Import Logic
Modify `src/pages/UnifiedImport.tsx` to parse:
- `sale_event_type` from CSV
- `seatsFromS1`, `StandingPlacesFromS2`, `totalCapacity` columns
- `glasses` column for window type
- Proper mapping of `toBeScrapped` vs `scrap_flg`

---

## Part 2: Fleet/Group Valuation Feature

### 2.1 New Component: FleetBusSelector
Create `src/components/valuation/FleetBusSelector.tsx`:
- Multi-select capability with checkboxes
- Filter by make/model/year to find similar fleet vehicles
- Auto-grouping suggestion when buses have same make/model/year
- Display selected count and combined summary

### 2.2 New Component: FleetValuationSummary
Create `src/components/valuation/FleetValuationSummary.tsx`:
- Shows individual valuation cards for each selected bus
- Displays combined total valuation
- Average per-unit price
- Fleet discount suggestions (bulk selling typically commands -5% to -10%)
- Export combined report as PDF

### 2.3 Update Valuation Page
Modify `src/pages/ListMyBus.tsx`:
- Add toggle: "Single Bus" vs "Fleet Valuation"
- When Fleet mode active, use FleetBusSelector
- Show FleetValuationSummary instead of single ValuationResult

### 2.4 Update Valuation Engine
Add to `src/lib/valuation-engine/calculator.ts`:

```text
interface FleetValuationResult {
  buses: Array<{
    busId: string;
    busData: BusData;
    individualValuation: ValuationResult;
  }>;
  fleetSummary: {
    totalReservePrice: number;
    totalStartingPrice: number;
    averagePricePerUnit: number;
    busCount: number;
    fleetDiscount: number; // Suggested discount for bulk sale
    fleetDiscountedTotal: number;
    confidenceScore: number;
    reasoning: string;
  };
}
```

Add function `calculateFleetValuation()`:
- Calculates individual valuations
- Sums totals
- Applies fleet discount based on quantity (3-5 buses: -3%, 6-10: -5%, 10+: -8%)
- Generates combined reasoning

---

## Part 3: Database Migration

```sql
-- Add sale_event_type to auction_history
ALTER TABLE auction_history 
ADD COLUMN IF NOT EXISTS sale_event_type text DEFAULT 'auction';

-- Add detailed capacity and scrap fields to buses
ALTER TABLE buses 
ADD COLUMN IF NOT EXISTS to_be_scrapped boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS seats integer,
ADD COLUMN IF NOT EXISTS standing_places integer,
ADD COLUMN IF NOT EXISTS total_capacity integer,
ADD COLUMN IF NOT EXISTS window_type text;

-- Create computed column trigger for total_capacity
CREATE OR REPLACE FUNCTION calculate_total_capacity()
RETURNS TRIGGER AS $$
BEGIN
  NEW.total_capacity := COALESCE(NEW.seats, 0) + COALESCE(NEW.standing_places, 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_calculate_capacity
  BEFORE INSERT OR UPDATE ON buses
  FOR EACH ROW
  EXECUTE FUNCTION calculate_total_capacity();
```

---

## Technical Details

### Files to Create:
1. `src/components/valuation/FleetBusSelector.tsx` - Multi-select bus picker with grouping
2. `src/components/valuation/FleetValuationSummary.tsx` - Combined fleet valuation display
3. `src/lib/valuation-engine/fleet-calculator.ts` - Fleet valuation logic

### Files to Modify:
1. `src/lib/valuation-engine/calculator.ts` - Differentiate toBeScrapped vs scrapFlg
2. `src/pages/UnifiedImport.tsx` - Parse new columns
3. `src/pages/ListMyBus.tsx` - Add fleet mode toggle
4. `src/integrations/supabase/types.ts` - Will auto-update after migration

### UI Flow for Fleet Valuation:
1. User toggles "Fleet Valuation" mode
2. FleetBusSelector shows with multi-select enabled
3. Filters help find similar buses (same make/model/year)
4. Selected buses appear in summary panel
5. Individual valuations calculated and displayed as cards
6. Fleet total shown with:
   - Sum of individual reserves
   - Suggested fleet discount
   - Final recommended fleet price
   - Per-unit average
7. Export generates multi-page PDF with individual + summary pages

---

## Implementation Order

1. **Database migration** (schema changes)
2. **Update valuation engine** (toBeScrapped logic)
3. **Create FleetBusSelector** component
4. **Create FleetValuationSummary** component
5. **Create fleet-calculator.ts** logic
6. **Integrate into ListMyBus page**
7. **Update UnifiedImport** for new columns
8. **Testing with sample fleet data**

---

## Success Criteria
- Fleequid data imports with correct semantic handling
- Users can select 2+ buses for combined valuation
- Fleet totals calculated with appropriate bulk discounts
- PDF export includes all individual valuations plus fleet summary
- toBeScrapped buses treated as "pending legal disposal" not "scrap pricing"

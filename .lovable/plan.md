
# Fix: Valuation Engine Systematic Under-Pricing

## Problem Summary

A 2013 Mercedes-Benz Intouro E (Euro 5, 947k km) is valued at **EUR 3,500** by the app while the Fleequid auction is at **EUR 51,000** -- a 15x discrepancy. This is caused by multiple compounding errors in the valuation engine.

## Root Cause Analysis

### Root Cause 1: Wrong MSRP Baseline (EUR 28,923 instead of EUR 250,000+)

The PDF shows "Original MSRP EUR 28,923 Source: Est" (AI-estimated). The database has correct values (EUR 250,000-260,000 for Intouro), but the AI lookup returned a used market price instead of the original new price. The sanity check (reject if less than 40% of make fallback) should have caught this but appears to have been bypassed or the DB lookup returned a low-confidence result causing the AI path to override.

**Fix**: Add an absolute minimum MSRP floor of EUR 80,000 for buses in `baseline-pricing.ts`. No new bus in Europe costs less than this.

### Root Cause 2: Condition Rating Formula is Mathematically Broken

The formula `0.5 + (rating/10) * 0.5` means:
- 10/10 (perfect) = 1.0x (no boost at all)
- 7/10 (good) = 0.85x (**-15% penalty for a "good" bus**)
- 5/10 (average) = 0.75x (-25% penalty)
- 1/10 (terrible) = 0.55x

This is wrong -- a 7/10 bus should not lose 15%. The formula should center "neutral" at 7 (average used bus) and only penalize below that.

**Fix**: Change to `0.85 + ((rating - 5) / 10) * 0.30` so that:
- 10/10 = 1.0x (+0%)
- 7/10 = 0.91x (-9%, mild)  -- actually let's reconsider
  
Better formula: Use a centered approach where 5/10 = 1.0 (neutral):
- `1.0 + (rating - 5) * 0.03` giving:
- 10/10 = 1.15x (+15%)
- 7/10 = 1.06x (+6%)
- 5/10 = 1.00x (neutral)
- 3/10 = 0.94x (-6%)
- 1/10 = 0.88x (-12%)

### Root Cause 3: Mileage Formula Too Aggressive for Buses

Current: `max(0.5, 1 - mileage/1,000,000)` -- linear depreciation capped at 50%.

For this bus at 947k km: multiplier = max(0.5, 0.053) = **0.50** (50% reduction).

Buses commonly run 500k-1M+ km. A linear formula treats 900k km the same as 500k km (both hit the 0.5 floor quickly). Should use a logarithmic/exponential curve that is gentler at higher mileages.

**Fix**: Use `max(0.55, 1 - (mileage / 1,500,000))` with a gentler denominator, or better yet, an exponential curve: `max(0.50, exp(-mileage / 800,000))`.

At 947k km: exp(-947463/800000) = exp(-1.184) = 0.306... capped at 0.50. Still aggressive.

Better approach: `max(0.55, 1.0 - 0.35 * (mileage / 500000)^0.6)`:
- 200k = 0.85
- 500k = 0.65  
- 947k = ~0.55

### Root Cause 4: No Minimum Price Floor for Active Buses

A running Mercedes-Benz intercity bus should never be valued at EUR 3,500. That's scrap pricing for an active vehicle.

**Fix**: Add a minimum active-bus floor of EUR 5,000 (or higher based on make/type). After all multiplicative factors, clamp to this floor.

### Compounding Effect

With correct MSRP (EUR 260,000), the current formulas still under-value:
- Age 13yr: x0.404 -> EUR 104,950
- Euro 5: x1.00 -> EUR 104,950
- Mileage 947k: x0.50 -> EUR 52,475
- Condition 7/10: x0.85 -> EUR 44,604
- Service partial: x1.00 -> EUR 44,604
- Result: ~EUR 44,500

This is closer to EUR 51,000 but still 13% low, mainly from the condition multiplier being too harsh.

With proposed fixes (condition 7/10 = 1.06, mileage curve = ~0.55):
- Age 13yr: x0.404 -> EUR 104,950
- Euro 5: x1.00 -> EUR 104,950
- Mileage 947k: x0.55 -> EUR 57,723
- Condition 7/10: x1.06 -> EUR 61,186
- Service partial: x1.00 -> EUR 61,186
- Result: ~EUR 61,000

Within 20% of the EUR 51,000 auction price -- reasonable as auctions vary.

## Implementation Plan

### Step 1: Fix Condition Rating Formula
**File**: `src/lib/valuation-engine/calculator.ts` (line ~920)

Change from:
```
const conditionMultiplier = 0.5 + ((busData.conditionRating || 7) / 10) * 0.5;
```
To:
```
const rating = busData.conditionRating || 7;
const conditionMultiplier = 1.0 + (rating - 5) * 0.03;
```

### Step 2: Fix Mileage Depreciation Curve
**File**: `src/lib/valuation-engine/calculator.ts` (line ~779)

Change from linear `max(0.5, 1 - (mileage / 1000000))` to a gentler power curve:
```
const mileageFraction = cleanedMileage / 500000;
const mileageImpact = Math.max(0.50, 1.0 - 0.35 * Math.pow(mileageFraction, 0.6));
```

### Step 3: Add MSRP Floor in Baseline Pricing
**File**: `src/lib/valuation-engine/baseline-pricing.ts`

Add a constant `MINIMUM_BUS_MSRP = 80000` and clamp any returned MSRP to this floor before using it as a baseline. Apply in both `getOriginalSellingPrice` and `lookupFromDatabase`.

### Step 4: Add Active Vehicle Price Floor
**File**: `src/lib/valuation-engine/calculator.ts` (before final rounding, ~line 1048)

Add a minimum price floor for active (non-scrap) buses:
```
const ACTIVE_BUS_MIN_PRICE = 5000;
if (assetCategory === 'active' && currentPrice < ACTIVE_BUS_MIN_PRICE) {
  currentPrice = ACTIVE_BUS_MIN_PRICE;
}
```

### Step 5: Fix Edge Function Valuation (Consistency)
**File**: `supabase/functions/valuate-bus/index.ts`

Apply the same fixes to the edge function's `calculateBasePrice` and `valuateSingleBus` functions so the API endpoint produces consistent results with the client-side engine.

### Step 6: Add Intouro MSRP to Database
Add a seed entry for Mercedes-Benz Intouro covering the 2007-2023 range at EUR 260,000 to ensure the DB lookup succeeds for this common model.

## Technical Details

### Files Modified
1. `src/lib/valuation-engine/calculator.ts` -- condition formula, mileage curve, price floor
2. `src/lib/valuation-engine/baseline-pricing.ts` -- MSRP floor guard
3. `supabase/functions/valuate-bus/index.ts` -- mirror fixes for API consistency
4. Database migration -- seed Intouro MSRP if not already correct

### Expected Outcome
- This Mercedes-Benz Intouro 2013 should value at approximately EUR 55,000-65,000
- Within 20% of the EUR 51,000 auction result (acceptable variance)
- No active bus will ever be valued below EUR 5,000
- No MSRP baseline will ever be below EUR 80,000

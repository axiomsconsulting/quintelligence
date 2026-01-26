
# Fix Plan: Predictor Performance Matrix Not Displaying

## Problem Summary
The Predictor Performance Matrix bubble chart shows no predictors because it filters out all factors where `currencyContribution` is zero or undefined. This happens in three scenarios:
- Historical valuations stored without currency contribution data
- Fallback factors in ValuationDetail.tsx that lack the property
- Scrap asset valuations that don't populate currency contributions

---

## Solution Overview

### 1. Update Fallback Factors in ValuationDetail.tsx
Add realistic `currencyContribution` values to the fallback factors array so historical/incomplete data still displays meaningful visualizations.

**File:** `src/pages/ValuationDetail.tsx` (lines 109-113)

**Changes:**
- Add `currencyContribution` to each fallback factor
- Add `priceBeforeFactor` and `priceAfterFactor` for waterfall chart compatibility
- Calculate reasonable values based on the recommended price

---

### 2. Fix Scrap Asset Factor in Calculator
Ensure scrap asset valuations include proper currency contribution tracking.

**File:** `src/lib/valuation-engine/calculator.ts` (lines 544-549)

**Changes:**
- Add `currencyContribution: -148500` (base price minus scrap value)
- Add `priceBeforeFactor: 150000` and `priceAfterFactor: scrapPrice`

---

### 3. Make PredictorBubbleChart More Resilient
Update the filtering logic to handle edge cases gracefully and show an empty state message.

**File:** `src/components/valuation/PredictorBubbleChart.tsx`

**Changes:**
- Modify the filter to fall back to weight-based influence when currencyContribution is missing
- Add an empty state UI when no predictors pass the filter
- Generate synthetic influence values from weight for legacy data

---

## Technical Details

### Change 1: ValuationDetail.tsx Fallback Factors
```typescript
factors: (outputData?.factors as ValuationResult['factors']) || [
  { 
    name: 'Market Demand', 
    weight: 0.25, 
    impact: 'positive', 
    description: 'Strong demand in current market',
    currencyContribution: Math.round(predictedValue * 0.08),
    priceBeforeFactor: Math.round(predictedValue * 0.92),
    priceAfterFactor: predictedValue
  },
  { 
    name: 'Asset Condition', 
    weight: 0.2, 
    impact: 'neutral', 
    description: 'Average condition for age',
    currencyContribution: 0,
    priceBeforeFactor: predictedValue,
    priceAfterFactor: predictedValue
  },
  { 
    name: 'Mileage Impact', 
    weight: 0.2, 
    impact: 'negative', 
    description: 'Mileage-based depreciation applied',
    currencyContribution: Math.round(-predictedValue * 0.12),
    priceBeforeFactor: Math.round(predictedValue * 1.12),
    priceAfterFactor: predictedValue
  },
  {
    name: 'Vehicle Age',
    weight: 0.25,
    impact: 'negative',
    description: 'Age-based depreciation at 6.5% per year',
    currencyContribution: Math.round(-predictedValue * 0.15),
    priceBeforeFactor: Math.round(predictedValue * 1.15),
    priceAfterFactor: predictedValue
  },
  {
    name: 'Euro Standard',
    weight: 0.30,
    impact: 'positive',
    description: 'Euro norm adjustment for city zone access',
    currencyContribution: Math.round(predictedValue * 0.20),
    priceBeforeFactor: Math.round(predictedValue * 0.80),
    priceAfterFactor: predictedValue
  }
]
```

### Change 2: Scrap Asset Factor Fix
```typescript
const scrapContribution = reservePrice - basePrice; // Negative value

factors.push({
  name: 'Scrap Status',
  impact: 'negative',
  weight: 1.0,
  description: `Asset flagged as scrap/blocked - flat rate liquidation value (avg €${SCRAP_PRICE_AVG})`,
  currencyContribution: scrapContribution,
  priceBeforeFactor: basePrice,
  priceAfterFactor: reservePrice
});
```

### Change 3: PredictorBubbleChart Resilience
```typescript
const predictorData = useMemo(() => {
  return factors.map((factor) => {
    // Use currencyContribution if available, otherwise derive from weight
    const contribution = factor.currencyContribution ?? 0;
    const absContribution = Math.abs(contribution);
    
    // For legacy data without currencyContribution, use weight to estimate influence
    const estimatedInfluence = absContribution > 0 
      ? absContribution 
      : factor.weight * 50000; // Fallback: weight * base influence
    
    // ... rest of mapping
    return {
      // ...
      influence: estimatedInfluence,
      // ...
    };
  }); // Remove the .filter() or make it conditional
}, [factors]);

// Add empty state rendering
{filteredData.length === 0 && (
  <div className="h-[400px] flex items-center justify-center text-muted-foreground">
    <div className="text-center">
      <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
      <p>No predictor data available</p>
      <p className="text-sm">Run a new valuation to see predictor performance</p>
    </div>
  </div>
)}
```

---

## Files to Modify
1. `src/pages/ValuationDetail.tsx` - Add currencyContribution to fallback factors
2. `src/lib/valuation-engine/calculator.ts` - Fix scrap asset factor
3. `src/components/valuation/PredictorBubbleChart.tsx` - Add resilience and empty state

---

## Expected Outcome
After implementation:
- Historical valuations will show synthetic predictor bubbles based on weights
- New valuations will continue showing actual currency-based influence
- Scrap assets will display a single large bubble showing the price impact
- Empty states will provide helpful guidance instead of blank charts

---

## Version Update
This fix will be logged as **v2.6.1** (Patch) in the Version History with the title "Predictor Matrix Data Fix".

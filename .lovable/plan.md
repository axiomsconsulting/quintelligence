
# Fix Valuation History Navigation and Remove Simulated Data

## Summary
Two interconnected issues need resolution:
1. **"View Details" leads to "Valuation Not Found"** - Navigation uses wrong ID (bus_id instead of valuation log id)
2. **Simulated/fake data present in codebase** - Multiple components use mocked data instead of real database values

---

## Issue 1: Valuation History Navigation Bug

### Root Cause
In `ValuationHistory.tsx` line 309, the "View Details" button navigates to:
```javascript
navigate(`/valuation/${valuation.bus_id}`)
```

But `ValuationDetail.tsx` queries `valuation_logs` table using the URL parameter as the valuation log ID:
```javascript
.eq("id", id)  // Expects valuation log ID, not bus_id
```

### Fix
Change the navigation to use the valuation log ID:
```javascript
navigate(`/valuation/${valuation.id}`)  // Use valuation log id, not bus_id
```

---

## Issue 2: Simulated/Fake Data Audit

Based on codebase analysis, here are all locations with simulated or fake data:

### 2a. ScheduledReports.tsx (Lines 63-76)
**Problem:** Uses `mockSchedules` state with hardcoded sample data
**Resolution:** Remove mock data, start with empty array. The component should show an empty state prompting users to create their first schedule. This is acceptable since scheduled reports functionality is UI-complete but awaiting database table implementation.

### 2b. calculator.ts - findComps() (Lines 414-465)
**Problem:** Generates randomized fake comparable sales with random prices, dates, makes/models
**Resolution:** This function is a fallback when real comparables aren't available. However, `ValuationResult.tsx` already fetches real comparables via `fetchRealComparables()`. The `findComps()` function is only called in `ValuationDetail.tsx` for historical records. 

**Fix approach:**
- Modify `ValuationDetail.tsx` to use `fetchRealComparables()` instead of `findComps()`
- Keep `findComps()` but add clear documentation that it's deprecated/fallback only

### 2c. AIValuationEnhancer.tsx (Lines 114-153)
**Problem:** Returns `mockResult` when AI edge function fails
**Resolution:** Modify fallback to show a clear error message instead of fake data. Users should be informed when AI enhancement fails rather than receiving fabricated insights.

### 2d. PredictorBubbleChart.tsx (Lines 79-106)
**Problem:** Generates "simulated performance metrics" using `Math.random()`
**Resolution:** Remove randomness from success rate and performance calculations. Use deterministic values based solely on factor weight and impact. If actual ML performance metrics aren't available, show appropriate empty/pending state.

### 2e. BulkTrainingUpload.tsx SAMPLE_CSV (Lines 64-69)
**Status:** KEEP - This is a template/example for user guidance, not fake production data

---

## Technical Implementation

### File 1: src/components/valuation/ValuationHistory.tsx
Change line 309 from:
```javascript
navigate(`/valuation/${valuation.bus_id}`);
```
To:
```javascript
navigate(`/valuation/${valuation.id}`);
```

### File 2: src/components/reports/ScheduledReports.tsx
Replace mock initialization (lines 65-76) with empty array:
```javascript
const [mockSchedules, setMockSchedules] = useState<ScheduledReport[]>([]);
```

### File 3: src/pages/ValuationDetail.tsx
Replace `findComps()` call with async `fetchRealComparables()`:
- Import `fetchRealComparables` from `@/lib/valuation-engine/comparables`
- Use `useQuery` or `useEffect` to fetch real comparables
- Pass fetched comparables to the result object

### File 4: src/components/valuation/AIValuationEnhancer.tsx
Replace mock fallback with error state:
- Instead of returning `mockResult`, show error toast
- Set `enhancementResult` to null
- Display "AI enhancement unavailable" message in UI

### File 5: src/components/valuation/PredictorBubbleChart.tsx
Remove randomness from metrics:
```javascript
// Remove: Math.random() * 10 - 5
const successRate = Math.min(95, Math.max(5, baseSuccessRate + weightBonus));
const performance = maxContribution > 0 
  ? 50 + (absContribution / maxContribution) * 40
  : 50;
```

Add empty state when no factors have contributions:
```javascript
{filteredData.length === 0 && (
  <div className="h-[400px] flex items-center justify-center">
    <div className="text-center text-muted-foreground">
      <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
      <p>No predictor data available</p>
      <p className="text-sm">Run a new valuation to see metrics</p>
    </div>
  </div>
)}
```

### File 6: src/lib/valuation-engine/calculator.ts
Add deprecation comment to `findComps()`:
```javascript
/**
 * @deprecated Use fetchRealComparables() from comparables.ts for production use.
 * This function generates synthetic data for demonstration/fallback only.
 */
```

---

## Version Update
Add **v2.6.3** entry to VersionHistory.tsx:
- Title: "Data Integrity & Navigation Fixes"
- Changes:
  - Fixed Valuation History "View Details" navigation error
  - Removed mock scheduled reports initialization
  - Replaced synthetic comparables with real database queries
  - Removed AI enhancement fallback mock data
  - Made predictor metrics deterministic (no randomness)
  - Added empty states for components without data

---

## Files to Modify
1. `src/components/valuation/ValuationHistory.tsx` - Fix navigation ID
2. `src/components/reports/ScheduledReports.tsx` - Remove mock schedules
3. `src/pages/ValuationDetail.tsx` - Use real comparables
4. `src/components/valuation/AIValuationEnhancer.tsx` - Remove mock fallback
5. `src/components/valuation/PredictorBubbleChart.tsx` - Remove randomness, add empty state
6. `src/lib/valuation-engine/calculator.ts` - Add deprecation notice
7. `src/components/settings/VersionHistory.tsx` - Add v2.6.3

---

## Expected Outcomes
1. "View Details" correctly opens the full valuation report
2. Scheduled Reports shows empty state until user creates first schedule
3. All comparable sales in reports come from actual database records
4. AI enhancement shows clear error when service unavailable (no fake insights)
5. Predictor chart shows consistent, reproducible metrics
6. Clear separation between factual data and any fallback/demo modes

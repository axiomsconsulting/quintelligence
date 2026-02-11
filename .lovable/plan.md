

# Review: External Data Analysis vs Current Valuation Engine

## Executive Summary

Your colleague performed a standard ML pipeline (EDA, encoding, feature selection, correlation analysis, model training) on 5,834 records from Fleequid auction data. After thorough review, **I recommend incorporating key insights as a supplementary "Research Analytics" section in the Model Hub**, rather than replacing the current engine. Here is why, and what specifically to implement.

---

## Key Findings from the External Analysis

### What the colleague did (Notebooks 1-5):
1. **Data Analysis**: Explored 129 columns of raw auction data, checked missing values and distributions
2. **One-Hot Encoding**: Converted categorical features (fuel type, euro norm, vehicle condition, gearbox type, etc.) into 180 binary columns
3. **Stratified Train/Test Split**: Split 5,834 rows into 80/20 folds preserving price distribution
4. **Correlation Analysis**: Identified highly correlated feature groups (correlation > 0.8)
5. **Feature Selection**: Used variance threshold, univariate tests (SelectKBest with 80 features), and Lasso regression, then trained Linear Regression and Random Forest models with grid search

### Important Limitations (as you noted):
- Bundled sales (multiple buses in one lot) were NOT separated or grouped -- prices are inflated/misleading for those records
- The `assets_in_sale_event` field was not used to derive per-unit prices
- Notebook 5 failed to run (FileNotFoundError) so final model metrics are unavailable
- Lasso regression showed convergence warnings, suggesting the feature space may still be noisy

---

## Comparison: External Analysis vs Current Engine

| Aspect | Current Engine (calculator.ts) | External Analysis (Notebooks) |
|--------|-------------------------------|-------------------------------|
| **Approach** | Rule-based multiplicative factors with 17 sequential adjustments | Statistical ML (Linear Regression + Random Forest) |
| **Features used** | 10 core factors (Euro Norm, Age, Brand, Mileage, Height, etc.) | 80 selected features after filtering from 180 |
| **Bundle handling** | Properly derives per-unit price via `assets_in_sale_event` | Does NOT handle bundles -- raw prices used |
| **Scrap handling** | Separate pricing regime (flat rate) for scrap assets | No scrap segregation |
| **Temporal bias** | Exponential decay weighting for recent sales | Not addressed |
| **Data size** | Dynamic (grows with database) | Static snapshot of 5,834 records |
| **Transparency** | Full factor-by-factor breakdown with currency contributions | Black-box model output |

### Key Differences:
1. **Your engine uses 10 carefully weighted factors** -- the external analysis suggests 80 features matter, but many are noisy or redundant (e.g., `wheelsSizeAxle3` correlating 1.0 with `batteryPower` is clearly a data artifact)
2. **Your engine handles data quality** -- scrap flags, unknown mileage placeholders (9,999,999), pending scrap vs actual scrap distinction
3. **The external analysis reveals features your engine does NOT use** -- e.g., `seats`, `standingPlaces`, `doubleDecker`, `retarder`, `breathalyzer`, `wheelchair ramp type`, `luggage capacity`, `body builder`

---

## Recommendation: Selective Integration

**Do NOT replace the current engine.** Instead, use the external analysis to:

### What to add:

1. **New "Research Insights" tab in Model Hub** -- Display the correlation findings and feature importance rankings from the external analysis as reference charts, clearly labeled as "External Research (unfiltered data)"

2. **Feature gap analysis panel** -- Show which features the external analysis found significant that your engine currently ignores. Candidates worth investigating:
   - `seats` / `standingPlaces` / `totalCapacity` (capacity correlations)
   - `doubleDecker` (premium indicator)
   - `retarder` (safety/value indicator for coaches)
   - `wheelchairRamp` type (accessibility compliance value)
   - `luggageCapacity` (touring coach indicator)
   - `bodyBuilder` (manufacturer quality signal)

3. **Correlation heatmap visualization** -- Show the high-correlation groups from the external analysis so data scientists can identify redundant features

4. **Side-by-side model comparison chart** -- When training a new model version, show how the current multiplicative engine compares to what a Random Forest would predict on the same data

### What NOT to do:
- Do not use the raw model outputs as they include bundle-polluted prices
- Do not add all 80 features to the calculator -- most are noise
- Do not replace the transparent factor-by-factor approach with a black-box model

---

## Implementation Plan

### 1. Database: Store external research metadata
Add a table to store research analysis results that can be displayed in the UI.

```sql
CREATE TABLE public.research_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  source TEXT DEFAULT 'external',
  feature_correlations JSONB,
  feature_importance JSONB,
  model_metrics JSONB,
  data_limitations TEXT[],
  created_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);
```

### 2. New Component: ResearchInsightsPanel
**File:** `src/components/training/ResearchInsightsPanel.tsx`

A new tab in the Model Hub showing:
- Correlation heatmap (top 20 feature pairs from the external analysis)
- Feature importance ranking bar chart
- Data limitations callout (bundle bias warning)
- "Suggested Features to Investigate" checklist based on gaps between current engine and external findings

### 3. New Component: FeatureGapAnalysis
**File:** `src/components/training/FeatureGapAnalysis.tsx`

Shows a comparison table:
- Left column: Features currently used in the valuation engine (10 factors)
- Right column: Top features from external analysis ranked by importance
- Highlights: Features found significant externally but missing from current engine
- Action buttons: "Flag for investigation" to track which features to add in future model versions

### 4. New Component: CorrelationHeatmap
**File:** `src/components/training/CorrelationHeatmap.tsx`

Interactive visualization using Recharts showing:
- Top correlated feature pairs from the external analysis data
- Color-coded by correlation strength
- Tooltip with correlation coefficient and interpretation

### 5. Update Model Hub page
**File:** `src/pages/ModelTraining.tsx`

Add a new "Research" tab alongside existing tabs containing:
- ResearchInsightsPanel
- FeatureGapAnalysis
- CorrelationHeatmap
- Clear banner: "This analysis is from external research on unfiltered data (includes bundle sales). Use as directional guidance only."

### 6. Seed the research data
Pre-populate the `research_analyses` table with the correlation data from `Feature_Correlations.docx` and the feature selection results from the notebooks.

---

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| Database migration | Create | `research_analyses` table with RLS |
| `src/components/training/ResearchInsightsPanel.tsx` | Create | Main research display component |
| `src/components/training/FeatureGapAnalysis.tsx` | Create | Feature comparison analysis |
| `src/components/training/CorrelationHeatmap.tsx` | Create | Correlation visualization |
| `src/pages/ModelTraining.tsx` | Modify | Add "Research" tab |

---

## Impact Assessment

- **Low risk**: No changes to the production valuation engine
- **High value**: Makes the external research accessible and actionable within the platform
- **Future benefit**: The feature gap analysis creates a roadmap for gradually adding validated features to the engine (after proper bundle-filtered retraining)
- **Transparency**: Clearly labels external research limitations so users do not mistake unfiltered analysis for validated model output


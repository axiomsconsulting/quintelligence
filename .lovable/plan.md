
# Plan: Consolidate Valuation Workflow

## Status: ✅ COMPLETED

## Overview

Restructured the valuation interfaces so that **List My Bus** is the primary data entry point for all bus attributes, while **New Valuation** was transformed into an optional **Scenario Analysis** tool for sales reps to explore "what-if" pricing scenarios without duplicating data entry.

---

## Architecture (Implemented)

```text
┌─────────────────────────────────────────────────────────────────────┐
│                         LIST MY BUS                                 │
│   Primary Interface - All Extended Attributes + Real-time Valuation │
├─────────────────────────────────────────────────────────────────────┤
│  ✅ VIN, Brand, Model, Year, Mileage                                │
│  ✅ Euro Norm, Height, kW, Scrap Flag                               │
│  ✅ Condition Rating, Service History                               │
│  ✅ URL Fetching (Firecrawl integration)                            │
│  ✅ VIN-based Auction History Lookup                                │
│  ✅ Real-time valuation card with factors                           │
│  ✅ Bundle recommendations for scrap assets                         │
│  ✅ Creates bus record + valuation log on submit                    │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     SCENARIO ANALYSIS                               │
│       Optional "What-If" Tool for Sales Reps                        │
├─────────────────────────────────────────────────────────────────────┤
│  ✅ Select existing bus from dropdown (no re-entry)                 │
│  ✅ Adjust hypothetical seller context:                             │
│    - Urgency Score, Storage Costs, Minimum Ask                      │
│  ✅ Adjust hypothetical buyer context:                              │
│    - Target Market (Local EU, Export Africa, Export Asia)           │
│    - Max Budget, Shipping Sensitivity                               │
│  ✅ Shows price range impact for each scenario                      │
│  ✅ Explains reasoning behind range variations                      │
│  ✅ Does NOT create new records (read-only analysis)                │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Summary

### Changes Made

| File | Changes |
|------|---------|
| `src/pages/ListMyBus.tsx` | Added URL fetching dialog with Firecrawl integration |
| `src/pages/ScenarioAnalysis.tsx` | New page - bus selector + hypothetical context sliders |
| `src/pages/NewValuation.tsx` | Deleted (replaced by ScenarioAnalysis) |
| `src/components/valuation/BusSelector.tsx` | New component for selecting existing buses |
| `src/components/valuation/ScenarioComparison.tsx` | New component for comparing base vs scenario |
| `src/components/layout/AppSidebar.tsx` | Updated nav: "Scenario Analysis" replaces "New Valuation" |
| `src/App.tsx` | Routes updated, `/valuation` redirects to `/list-my-bus` |

### User Flow (Final)

1. **Seller lists a bus** → "List My Bus" → Enters details (or fetches from URL) → Gets instant valuation → Submits

2. **Sales rep explores scenarios** → "Scenario Analysis" → Selects existing bus → Adjusts urgency/market → Sees price impact

3. **Anyone views past valuation** → Dashboard → Clicks valuation → `/valuation/:id` detail page

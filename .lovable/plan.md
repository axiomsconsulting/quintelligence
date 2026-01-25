
# Plan: Consolidate Valuation Workflow

## Overview

Restructure the valuation interfaces so that **List My Bus** becomes the primary data entry point for all bus attributes, while **New Valuation** is transformed into an optional **Scenario Analysis** tool for sales reps to explore "what-if" pricing scenarios without duplicating data entry.

---

## Architecture Changes

```text
┌─────────────────────────────────────────────────────────────────────┐
│                         LIST MY BUS                                 │
│   Primary Interface - All Extended Attributes + Real-time Valuation │
├─────────────────────────────────────────────────────────────────────┤
│  • VIN, Brand, Model, Year, Mileage                                 │
│  • Euro Norm, Height, kW, Scrap Flag                                │
│  • Condition Rating, Service History                                │
│  • URL Fetching (Firecrawl integration)                             │
│  • VIN-based Auction History Lookup                                 │
│  • Real-time valuation card with factors                            │
│  • Bundle recommendations for scrap assets                          │
│  • Creates bus record + valuation log on submit                     │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                     SCENARIO ANALYSIS                               │
│       Optional "What-If" Tool for Sales Reps                        │
├─────────────────────────────────────────────────────────────────────┤
│  • Select existing bus from dropdown (no re-entry)                  │
│  • Adjust hypothetical seller context:                              │
│    - Urgency Score, Storage Costs, Minimum Ask                      │
│  • Adjust hypothetical buyer context:                               │
│    - Target Market (Local EU, Export Africa, Export Asia)           │
│    - Max Budget, Shipping Sensitivity                               │
│  • Shows price range impact for each scenario                       │
│  • Explains reasoning behind range variations                       │
│  • Does NOT create new records (read-only analysis)                 │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Tasks

### 1. Enhance List My Bus with Missing Features

**Add URL Fetching capability from existing edge function:**
- Integrate the "Fetch from URL" dialog currently in New Valuation
- Use the existing `fetch-bus-data` edge function (Firecrawl-powered)
- Auto-populate form fields from Mobile.de, AutoScout24, TruckScout24

**Improve real-time valuation display:**
- Add price range explanation (why low vs high)
- Show comparables evidence inline
- Add reasonableness score when minimum ask is provided

### 2. Transform New Valuation into Scenario Analysis

**Rename and repurpose the page:**
- Change route from `/valuation` to `/scenario-analysis`
- Update navigation label from "New Valuation" to "Scenario Analysis"
- Add description: "Explore pricing scenarios for existing buses"

**Replace data entry with bus selection:**
- Remove asset data form fields
- Add dropdown to select existing bus from database
- Display selected bus details as read-only summary card

**Keep only strategy context inputs:**
- Seller Persona: Urgency, Storage Costs, Minimum Ask (hypothetical)
- Buyer Persona: Target Market, Max Budget, Shipping Sensitivity
- Add "Compare Scenarios" feature to see multiple side-by-side

**Make it analysis-focused:**
- Show how price changes based on urgency (high urgency = lower reserve)
- Show shipping cost impact by target market
- Explain range drivers with reason codes

### 3. Update Navigation and Routes

**Sidebar changes:**
- Replace "New Valuation" icon/label with "Scenario Analysis" (ChartLine icon)
- Keep "List My Bus" as the primary valuation entry point

**Route updates:**
- `/valuation` redirects to `/list-my-bus`
- `/scenario-analysis` = new route for what-if tool
- `/valuation/:id` remains for viewing historical valuation details

### 4. Preserve Existing Functionality

**Keep intact:**
- ValuationDetail page for viewing historical results
- ValuationResult component for displaying pricing
- All valuation engine logic in `calculator.ts`
- Dashboard recent valuations queries

---

## Files to Modify

| File | Changes |
|------|---------|
| `src/pages/ListMyBus.tsx` | Add URL fetching dialog, enhanced valuation display, optional minimum ask field |
| `src/pages/NewValuation.tsx` | Complete rewrite as Scenario Analysis - bus selector + strategy context only |
| `src/components/layout/AppSidebar.tsx` | Rename "New Valuation" to "Scenario Analysis", update icon |
| `src/App.tsx` | Add redirect from `/valuation` to `/list-my-bus`, add `/scenario-analysis` route |

## New Components

| Component | Purpose |
|-----------|---------|
| `src/components/valuation/BusSelector.tsx` | Dropdown to select existing bus for scenario analysis |
| `src/components/valuation/ScenarioComparison.tsx` | Side-by-side comparison of different buyer/seller scenarios |

---

## Technical Details

### Bus Selector Query
```typescript
// Fetch buses for scenario analysis dropdown
const { data: buses } = await supabase
  .from("buses")
  .select("id, make, model, year, mileage, vin, euro_norm, condition_rating")
  .order("created_at", { ascending: false })
  .limit(100);
```

### Scenario Analysis Output
The analysis will show:
- Base valuation (neutral urgency, local market)
- Current scenario valuation (with user-selected parameters)
- Delta and explanation using reason codes
- Range visualization (min/max based on buyer budgets)

### URL Fetching Integration
Move the existing dialog and edge function call from NewValuation to ListMyBus without code duplication.

---

## User Flow After Changes

1. **Seller lists a bus** → Goes to "List My Bus" → Enters all details (or fetches from URL) → Gets instant valuation → Submits to create listing

2. **Sales rep explores scenarios** → Goes to "Scenario Analysis" → Selects existing bus → Adjusts seller urgency or buyer market → Sees how price range changes → Uses insights for negotiation

3. **Anyone views past valuation** → Goes to Dashboard → Clicks valuation → Opens detail page at `/valuation/:id`



# Add "Export to CSV" Buttons Across All Data Tables

## Overview

Add CSV export functionality to every major data table in the application: Asset Inventory (Dashboard), Scraped Comparables (Comparables Browse tab), MSRP Database (Comparables MSRP tab), and the existing tables in Data Management. Each export will include all visible columns plus supporting data from the database, excluding image URLs/binary data.

## Changes

### 1. Dashboard - Asset Inventory Export

Add an "Export CSV" button next to the existing filter controls in `src/pages/Dashboard.tsx`.

- Exports all `buses` records (batch-fetched, bypassing the 1000-row limit)
- Includes all columns: id, make, model, year, mileage, vin, euro_norm, condition_rating, status, kw, height, seats, standing_places, total_capacity, registration_date, service_history_type, vehicle_condition, brand, window_type, scrap_flg, to_be_scrapped, created_at, updated_at
- Also joins and flattens the latest valuation data per bus (recommended_price, confidence_score, reasoning) from `valuation_logs`
- Excludes: image_url, user_id
- Filename: `asset-inventory-YYYY-MM-DD.csv`

### 2. Comparables Browse Tab - Scraped Comparables Export

Add an "Export CSV" button in the Browse tab header of `src/pages/ComparablesDatabase.tsx`, next to the existing "Export to Training" button.

- Exports all `scraped_comparables` records (already batch-fetched in the component)
- Includes all columns: id, source_site, source_url, title, make, model, variant, year, mileage, euro_norm, fuel_type, transmission, engine_power_kw, seating_capacity, height_meters, asking_price, currency, price_eur, is_auction, auction_end_date, country, region, condition_description, data_quality_score, ml_processed, vin, scraped_at, created_at, updated_at, raw_data
- Excludes: image_url
- Filename: `scraped-comparables-YYYY-MM-DD.csv`

### 3. MSRP Database Tab - Export Button

Add an "Export CSV" button in the MSRPDatabasePanel toolbar in `src/components/comparables/MSRPDatabasePanel.tsx`.

- Exports all `original_selling_prices` records (already batch-fetched)
- Includes all columns: id, make, model, variant, original_price_eur, confidence_score, source, source_details, year_from, year_to, currency_original, price_type, created_at, updated_at
- Excludes: image_url
- Filename: `msrp-database-YYYY-MM-DD.csv`

### 4. Data Management - Ensure Comprehensive Exports

The existing export in `src/components/import/DataManagement.tsx` already covers historical (buses), training, and MSRP. Update the historical export to include ALL bus columns (currently it cherry-picks a subset and misses fields like seats, standing_places, kw, height, window_type, etc.). Also add a new "comparables" export option.

## Technical Details

### Shared Export Utility

Create a reusable helper function in `src/lib/csv-export.ts`:

```typescript
import Papa from 'papaparse';

export function downloadCSV(data: Record<string, any>[], filename: string, excludeFields: string[] = ['image_url']) {
  if (data.length === 0) return;
  const filtered = data.map(row => {
    const clean = { ...row };
    excludeFields.forEach(f => delete clean[f]);
    return clean;
  });
  const csv = Papa.unparse(filtered);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
```

### Files to Create
- `src/lib/csv-export.ts` -- shared CSV download helper

### Files to Modify
- `src/pages/Dashboard.tsx` -- add Export CSV button to Asset Inventory section, import helper
- `src/pages/ComparablesDatabase.tsx` -- add Export CSV button to Browse tab header
- `src/components/comparables/MSRPDatabasePanel.tsx` -- add Export CSV button to toolbar
- `src/components/import/DataManagement.tsx` -- update historical export to include all columns, add comparables export

### Export Button Behavior
- Each button shows a download icon with "Export CSV" label
- Shows a loading spinner while fetching (for tables that need fresh data)
- Displays a toast with record count on success
- Uses the already-fetched data in state where available (Dashboard buses, Comparables, MSRP) to avoid redundant queries


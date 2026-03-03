

# Plan: Universal Pagination (8 items per page) Across All Lists

## Overview
Create a reusable pagination component and apply it to every list/table in the app that can exceed 8 items. Each paginated list will show max 8 entries with controls for: First, Previous, Next, Last, and "Go to page" input.

## 1. Create Reusable Pagination Hook + Component

### `src/hooks/usePagination.ts`
A generic hook accepting `items[]` and `pageSize=8`, returning:
- `paginatedItems` — the current page slice
- `currentPage`, `totalPages`, `setCurrentPage`
- `goFirst`, `goPrev`, `goNext`, `goLast`
- Auto-reset to page 1 when items change (via dependency tracking)

### `src/components/ui/PaginationControls.tsx`
A reusable UI component consuming the hook output:
- **First** (`«`) and **Last** (`»`) buttons
- **Previous** (`‹`) and **Next** (`›`) buttons  
- Page number display: "Page X of Y"
- **Go to page** input: small number input + Go button
- "Showing 1–8 of N" summary text
- All buttons disabled appropriately at boundaries
- Compact design using existing Button/Input primitives

## 2. Lists to Paginate (13 locations)

| # | File | List | Current behavior |
|---|------|------|-----------------|
| 1 | `ValuationReports.tsx` | Valuation history table | 25/page → change to 8 |
| 2 | `ComparablesDatabase.tsx` | Comparables table | Has pagination but 25/page → 8, replace controls with new component |
| 3 | `ImportHistory.tsx` | Import history table | ScrollArea, no pagination → add |
| 4 | `ScheduledReports.tsx` | Scheduled reports cards | No pagination → add |
| 5 | `ValuationHistory.tsx` | Valuation history cards | ScrollArea, 50 items → add |
| 6 | `VersionHistory.tsx` | Version entries | ScrollArea → add |
| 7 | `UserManagementPanel.tsx` (active users) | Active users table | No pagination → add |
| 8 | `UserManagementPanel.tsx` (pending users) | Pending users table | No pagination → add |
| 9 | `UserManagementPanel.tsx` (audit log) | Audit log table | 50 items, no pagination → add |
| 10 | `MLPerformanceReports.tsx` | Model version history table | `.slice(0, 10)` → paginate |
| 11 | `EnhancedBusSelector.tsx` | Bus list in selector | ScrollArea → add |
| 12 | `DemoStepsManager.tsx` | Demo steps list | No pagination → add |
| 13 | `VINAuctionQualityAnalytics.tsx` | VIN summaries list | `.slice(0, 50)` → paginate |

## 3. Per-file Changes

### `ValuationReports.tsx`
- Change `itemsPerPage` from 25 to 8
- Replace custom pagination controls with `PaginationControls`

### `ComparablesDatabase.tsx`
- Change `itemsPerPage` from existing value to 8
- Replace custom pagination block with `PaginationControls`

### `ImportHistory.tsx`
- Remove `ScrollArea` wrapper around table
- Add `usePagination` hook on `history` array
- Render `PaginationControls` below table

### `ScheduledReports.tsx`
- Add `usePagination` on `schedules` array
- Paginate the grid of schedule cards

### `ValuationHistory.tsx`
- Replace `ScrollArea` with paginated list
- Add `usePagination` on `filteredValuations`
- Render `PaginationControls` below items
- Reset page on filter change

### `VersionHistory.tsx`
- Replace `ScrollArea` with paginated list
- Add `usePagination` on `versions`

### `UserManagementPanel.tsx`
- Add pagination to active users table, pending users table, and audit log table (3 separate `usePagination` calls)

### `MLPerformanceReports.tsx`
- Remove `.slice(0, 10)` on model versions
- Add `usePagination` on full `modelVersions` array

### `EnhancedBusSelector.tsx`
- Add `usePagination` on `filteredBuses`
- Show pagination controls below the bus list inside ScrollArea

### `DemoStepsManager.tsx`
- Add `usePagination` on steps array
- Note: drag-and-drop reordering applies to full array, pagination is display-only

### `VINAuctionQualityAnalytics.tsx`
- Remove `.slice(0, 50)`
- Add `usePagination` on `filteredSummaries`

## Technical Notes
- The `usePagination` hook will accept a dependency array for auto-reset (e.g., when search/filter changes, page resets to 1)
- `PaginationControls` will be a pure presentational component — no data fetching, purely client-side slicing
- Existing server-side `.limit()` calls remain unchanged (they fetch enough data); pagination is purely client-side display
- The "Go to page" input validates: must be 1–totalPages, pressing Enter navigates



# Plan: Simplify Dashboard Stat Card Drill-Down

## Summary
The stat cards (Total Fleet, Pending Valuation, Valued, Sold) currently open a redundant popup dialog when clicked. This is unnecessary because the Asset Inventory table on the same page already supports the same filtering. The plan is to make clicking stat cards filter the in-page table directly and scroll to it, removing the redundant dialog.

## Changes Required

### 1. Update Dashboard Component (`src/pages/Dashboard.tsx`)

**Remove unused state and dialog:**
- Remove `showAssetList` state variable (line 51)
- Remove `drillDownTitle` state variable (line 52)
- Remove the entire Dialog component (lines 457-555)
- Remove Dialog import from `@/components/ui/dialog`

**Modify handleDrillDown function:**
- Remove `setShowAssetList(true)` call
- Add smooth scroll to Asset Inventory section using a ref

**Add Asset Inventory section ref:**
- Create a `useRef` for the Asset Inventory section
- Attach ref to the Asset Inventory container div
- Scroll into view when stat card is clicked

**Update "View all" buttons:**
- In "Recently Added" section (line 370): Change from opening dialog to scrolling to Asset Inventory
- In "Recent Valuations" section (line 416): Change from opening dialog to scrolling to Asset Inventory  

**Remove "View all X assets" button:**
- Remove the button at line 352-357 that opens the dialog (no longer needed since table scrolls into view)

**Update stat card hover text:**
- Change "Click to view assets" to "Click to filter" (line 191-193)

### 2. Code Changes Summary

```text
Lines to modify:
- Line 1-44: Remove Dialog imports
- Line 51-52: Remove showAssetList, drillDownTitle states  
- Line 102-106: Modify handleDrillDown to scroll instead of open dialog
- Line 191-193: Update hover text
- Line 352-358: Remove "View all" button that opens dialog
- Line 367-374: Update "View all" in Recently Added
- Line 413-420: Update "View all" in Recent Valuations
- Lines 457-555: Delete entire Dialog component
```

### 3. Version History Update

Add new version entry **v2.6.1** (Patch):
- Title: "Dashboard UX Simplification"
- Changes:
  - Stat cards now filter Asset Inventory directly
  - Removed redundant popup dialog
  - Added smooth scroll to filtered results
  - Streamlined drill-down interaction

## Expected Behavior After Changes

1. User clicks "Pending Valuation" stat card
2. Page smoothly scrolls to Asset Inventory section
3. Status filter automatically set to "pending"
4. Table shows only pending assets
5. No popup dialog appears

## Files to Modify
1. `src/pages/Dashboard.tsx` - Main changes
2. `src/components/settings/VersionHistory.tsx` - Add v2.6.1 entry

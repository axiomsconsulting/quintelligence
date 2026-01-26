
# Enhanced Asset Inventory Filters

## Summary
Add an extended set of filters to the Dashboard's Asset Inventory section, allowing users to filter by Make, Model, Year range, Mileage range, Euro Norm, and Condition Rating in addition to the existing Status filter.

## Current State
- Dashboard has basic filtering: text search and status dropdown
- `EnhancedBusSelector.tsx` already implements a pattern with collapsible filter panel, dynamic filter options derived from data, and range inputs

## Proposed Changes

### 1. Add New Filter State Variables
Add state for each new filter dimension:
- `makeFilter` - dropdown with unique makes
- `modelFilter` - dropdown filtered by selected make
- `yearRange` - min/max inputs
- `mileageRange` - min/max inputs
- `euroFilter` - dropdown with unique Euro norms
- `conditionRange` - min/max slider or inputs

### 2. Create Collapsible Filter Panel
Add a toggleable "Advanced Filters" panel below the search bar:
- Grid layout (responsive: 2 cols on mobile, 4-6 cols on desktop)
- Each filter has a label and appropriate input control
- Visual indicator showing number of active filters

### 3. Dynamic Filter Options
Derive unique values from loaded data:
- Unique makes from `buses.map(b => b.make)`
- Unique models filtered by selected make
- Unique Euro norms from `buses.map(b => b.euro_norm)`
- Year/mileage bounds calculated from data

### 4. Enhanced Filter Logic
Update `filteredBuses` to check all filter dimensions:
```text
- Make: exact match
- Model: exact match (dependent on make selection)
- Year: within min-max range
- Mileage: within min-max range
- Euro Norm: exact match
- Condition: within min-max range
- Status: existing logic
- Search: existing logic
```

### 5. Active Filter Count Badge
Show a badge on the filter toggle button indicating how many filters are active.

### 6. Clear All Filters
Update the "Clear filters" button to reset all filter states.

---

## Technical Implementation

### File: `src/pages/Dashboard.tsx`

**New Imports:**
- Add `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` from `@/components/ui/collapsible`
- Add `Label` from `@/components/ui/label`
- Add `Slider` from `@/components/ui/slider` (for condition rating)
- Add `SlidersHorizontal` icon from lucide-react

**New State Variables:**
```typescript
const [makeFilter, setMakeFilter] = useState<string>('all');
const [modelFilter, setModelFilter] = useState<string>('all');
const [yearRange, setYearRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
const [mileageRange, setMileageRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
const [euroFilter, setEuroFilter] = useState<string>('all');
const [conditionRange, setConditionRange] = useState<{ min: number; max: number }>({ min: 0, max: 10 });
const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
```

**Derived Filter Options (useMemo):**
```typescript
const uniqueMakes = useMemo(() => 
  [...new Set(buses?.map(b => b.make).filter(Boolean))].sort(), 
  [buses]
);

const uniqueModels = useMemo(() => 
  [...new Set(buses?.filter(b => makeFilter === 'all' || b.make === makeFilter)
    .map(b => b.model).filter(Boolean))].sort(), 
  [buses, makeFilter]
);

const uniqueEuroNorms = useMemo(() => 
  [...new Set(buses?.map(b => b.euro_norm).filter(Boolean))].sort(), 
  [buses]
);

const dataBounds = useMemo(() => ({
  yearMin: Math.min(...(buses?.map(b => b.year) || [2000])),
  yearMax: Math.max(...(buses?.map(b => b.year) || [new Date().getFullYear()])),
  mileageMin: Math.min(...(buses?.map(b => b.mileage) || [0])),
  mileageMax: Math.max(...(buses?.map(b => b.mileage) || [500000])),
}), [buses]);
```

**Updated Filter Logic:**
```typescript
const filteredBuses = buses?.filter(bus => {
  // Existing status filter
  if (statusFilter !== 'all' && bus.status !== statusFilter) return false;
  
  // Existing search filter
  if (searchQuery && !`${bus.make} ${bus.model} ${bus.year} ${bus.vin}`.toLowerCase()
    .includes(searchQuery.toLowerCase())) return false;
  
  // Make filter
  if (makeFilter !== 'all' && bus.make !== makeFilter) return false;
  
  // Model filter
  if (modelFilter !== 'all' && bus.model !== modelFilter) return false;
  
  // Year range
  if (yearRange.min && bus.year < parseInt(yearRange.min)) return false;
  if (yearRange.max && bus.year > parseInt(yearRange.max)) return false;
  
  // Mileage range
  if (mileageRange.min && bus.mileage < parseInt(mileageRange.min)) return false;
  if (mileageRange.max && bus.mileage > parseInt(mileageRange.max)) return false;
  
  // Euro norm filter
  if (euroFilter !== 'all' && bus.euro_norm !== euroFilter) return false;
  
  // Condition range
  if (bus.condition_rating) {
    if (bus.condition_rating < conditionRange.min) return false;
    if (bus.condition_rating > conditionRange.max) return false;
  }
  
  return true;
}) || [];
```

**Active Filter Count:**
```typescript
const activeFilterCount = useMemo(() => {
  let count = 0;
  if (statusFilter !== 'all') count++;
  if (makeFilter !== 'all') count++;
  if (modelFilter !== 'all') count++;
  if (euroFilter !== 'all') count++;
  if (yearRange.min || yearRange.max) count++;
  if (mileageRange.min || mileageRange.max) count++;
  if (conditionRange.min > 0 || conditionRange.max < 10) count++;
  return count;
}, [statusFilter, makeFilter, modelFilter, euroFilter, yearRange, mileageRange, conditionRange]);
```

**Clear All Filters Function:**
```typescript
const clearAllFilters = () => {
  setStatusFilter('all');
  setSearchQuery('');
  setMakeFilter('all');
  setModelFilter('all');
  setYearRange({ min: '', max: '' });
  setMileageRange({ min: '', max: '' });
  setEuroFilter('all');
  setConditionRange({ min: 0, max: 10 });
};
```

**UI Structure for Filter Panel:**
```text
[Search Input] [Status Dropdown] [Advanced Filters Button (with badge)]

[Collapsible Advanced Filters Panel]
  ┌─────────────────────────────────────────────────────────────────────┐
  │  Make          │  Model         │  Euro Norm     │  Condition      │
  │  [Dropdown]    │  [Dropdown]    │  [Dropdown]    │  [Slider 0-10]  │
  ├─────────────────────────────────────────────────────────────────────┤
  │  Year From     │  Year To       │  Mileage Min   │  Mileage Max    │
  │  [Number]      │  [Number]      │  [Number]      │  [Number]       │
  └─────────────────────────────────────────────────────────────────────┘
  
  [X Clear All Filters]                    Showing X of Y assets
```

---

## Mobile Responsiveness
- Filter panel uses `grid-cols-2` on mobile, `md:grid-cols-4` on larger screens
- Inputs stack appropriately with consistent spacing
- Filter button shows badge count on all screen sizes

---

## Version Update
Update `VersionHistory.tsx` to add **v2.6.2** entry:
- Title: "Enhanced Asset Inventory Filters"
- Changes:
  - Added Make, Model, Year, Mileage, Euro Norm, and Condition filters
  - Collapsible advanced filter panel
  - Active filter count badge
  - Dynamic filter options derived from data

---

## Files to Modify
1. `src/pages/Dashboard.tsx` - Add extended filter UI and logic
2. `src/components/settings/VersionHistory.tsx` - Add v2.6.2 entry

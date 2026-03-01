

# Plan: Database-Persisted Demo Configuration with Full Step Management

## Problem
1. Demo enable/disable uses localStorage — toggling it off doesn't persist or affect other users
2. Demo steps are hardcoded with no admin configurability
3. No dedicated Demo tab in Settings for managing steps

## Database Schema

### New table: `demo_settings`
Single-row config table (like `nav_settings`):
- `id` uuid PK
- `enabled` boolean (default true)
- `mode` text (default 'automatic')
- `default_delay` integer (default 3)
- `default_scroll_speed` integer (default 400)
- `updated_at` timestamptz
- `updated_by` uuid

RLS: Anyone can read, admins can update. Seeded with one row via migration.

### New table: `demo_steps`
One row per configurable step:
- `id` uuid PK
- `step_key` text unique (matches the hardcoded step id like 'dashboard', 'valuation-form')
- `title` text
- `description` text (the explanation shown during demo)
- `route` text
- `scroll_behavior` text ('short' or 'long')
- `actions` jsonb (the array of DemoAction objects)
- `is_selected` boolean (default false — only 25 initially true)
- `sort_order` integer
- `admin_only` boolean (default false)
- `wait_for_process` boolean (default false)
- `wait_timeout` integer (default 10000)
- `created_at` timestamptz
- `updated_at` timestamptz

RLS: Anyone authenticated can read, admins can update/insert/delete.

The migration will seed ~40+ rows covering every screen and tab discovered:

**All discoverable screens/tabs (beyond the current 25):**
- Dashboard (1)
- Valuation Form (1), Valuation Results (1)
- Comparables: Browse, Scraper, History, MSRP (4)
- Documentation: Reason Codes, API, Architecture, Walkthrough (4)
- Reports: Valuations, Analytics, ML Performance, Algorithm, Scheduled, Capstone (6)
- Model Hub: Training, Analytics, Import, Recalculate (4)
- Settings: Branding, General, Notifications, Storage, Users, Versions, About (7)
- Profile (1)
- Bulk Valuation: URLs, CSV, Paste (3)
- ML Dashboard: Data Quality, Import Quality, VIN Quality, Distribution, Temporal Bias, Model Performance, Accuracy Tracker (7)
- Model Training: Versions, Data, Data Quality, History, Research (5)
- Unified Import: Import, Manage, History (3)

Total: ~46 steps. Initial 25 marked `is_selected = true` (business-first rubric).

## Code Changes

### 1. `src/components/demo/DemoContext.tsx`
- Remove localStorage persistence entirely
- Load settings from `demo_settings` table on mount via Supabase query
- Load selected+ordered steps from `demo_steps` table (where `is_selected = true`, ordered by `sort_order`)
- Expose `adminSettings` and `refreshSettings()` for the settings panel
- `DemoPlayButton` reads `enabled` from context (sourced from DB)

### 2. `src/components/demo/DemoPlayButton.tsx`
- Read `adminSettings.enabled` from DemoContext instead of localStorage
- Hide button when `enabled === false`

### 3. `src/components/settings/DemoSettingsPanel.tsx`
- Rewrite to read/write from `demo_settings` table
- Keep the enable/disable toggle, mode selector, delay slider, scroll speed slider
- All changes persist to database immediately

### 4. New: `src/components/settings/DemoStepsManager.tsx`
Admin-only component for the Demo tab in Settings:
- Fetches all rows from `demo_steps` ordered by `sort_order`
- Each step shows: checkbox (selected), title (editable inline), description (editable), route (read-only)
- Drag-to-reorder (or up/down buttons) to change `sort_order`
- Save button persists changes to database
- Visual distinction between selected (included in demo) and unselected steps
- Count indicator: "25 of 46 steps selected"

### 5. `src/pages/Settings.tsx`
- Add a "Demo" tab (admin-only) alongside existing tabs
- Renders `DemoSettingsPanel` + `DemoStepsManager` together
- Remove `DemoSettingsPanel` from the General tab

### 6. `src/components/demo/demo-steps.ts`
- Keep as fallback/seed data source only
- Expand to include all ~46 steps with proper routes
- Used by migration to seed `demo_steps` table

### 7. `src/components/demo/DemoEngine.tsx`
- No structural changes needed — it already reads steps from context

## Migration SQL Summary
```sql
-- demo_settings table (single row)
CREATE TABLE demo_settings (...)
INSERT INTO demo_settings (default row)

-- demo_steps table (~46 rows)
CREATE TABLE demo_steps (...)
INSERT INTO demo_steps (all steps with sort_order, 25 selected)

-- RLS policies for both tables
```

## Technical Notes
- The `demo_settings` table follows the same pattern as `nav_settings` (single-row, admin-writable, anyone-readable)
- Steps are seeded from the expanded `demo-steps.ts` definitions
- DemoContext loads from DB on mount and caches in state; admin panel triggers refresh after save
- Non-admin users only see the demo button if `enabled = true` in DB — no client-side workaround possible


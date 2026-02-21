

# Update Documentation, Version, and Algorithm References

## Overview

Update all documentation to reflect the new MSRP Database-driven valuation algorithm (v4.0), bump version from 3.2.0 to 4.0.0, add development log entries for recent changes, and update the About section.

## Changes

### 1. Capstone Report - `sections.ts`

**Section 6.1 (MSRP Baseline Resolution)** - Update the lookup priority chain:
- Remove "Make-based fallback" and "Default European coach average" steps
- Replace with: curated 2025/2026 MSRP database as primary source, fuzzy matching (exact make+model, partial model, token-overlap similarity, cross-make fuzzy), AI estimation as secondary, default baseline with explicit warning
- Update the description to emphasize the database uses current-generation 2025/2026 new list prices rather than historical MSRP
- Update the sanity check text to reflect the new approach

**Section 3.2 (Edge Functions)** - Add `populate-msrp-database` to the list of key functions

**Section 5.1 (Database Schema)** - Update `original_selling_prices` description to mention image_url and curated 2025/2026 pricing

**Section 7.1 (Strategy A: MSRP Depreciation)** - Update to mention the curated MSRP database replaces hardcoded fallback maps

**Section 14 (Data Quality)** - Update MSRP sanity checking bullet to reflect database-first approach with fuzzy matching

### 2. Capstone Report - `constants.ts`

- Update `FEATURES_LIST` to add: "Curated MSRP Reference Database with AI-populated 2025/2026 pricing and fuzzy model matching"
- Update `TABLE_DESCRIPTIONS` for `original_selling_prices` to: "Curated 2025/2026 MSRP reference with AI-generated images and fuzzy matching"
- Update `TECH_STACK` AI Services line to include Gemini 2.5 Flash / Pro / Image generation

### 3. Algorithm Documentation - `AlgorithmDocumentation.tsx`

- Update `ALGORITHM_DETAILS.version` from "3.0" to "4.0"
- Update methodology step 4 to describe the curated MSRP database with fuzzy matching (exact, partial, token-overlap, cross-make) replacing hardcoded fallback maps
- Update `rationale` to mention the curated MSRP database with 2025/2026 data
- Add a new factor entry for "MSRP Database Match" describing the fuzzy lookup strategy

### 4. Features List (About) - `FeaturesList.tsx`

- Bump version from `v3.2.0` to `v4.0.0`
- Update the About description to mention the curated MSRP reference database as the depreciation anchor
- Add sub-feature under Comparables: "MSRP Reference Database with AI-populated pricing and images"
- Add sub-feature under Valuation Engine: "Fuzzy MSRP matching (exact, partial, token-overlap similarity)"
- Add sub-feature under Valuation Engine: "Inspector Override for manual price adjustment"

### 5. Development Log - New Version Entries (database insert)

Insert new version_history records:
- **v3.3.0** - "Inspector Override & API Webhooks" - Renamed Expert Override to Inspector Override, fixed popover state bug, added Webhooks documentation to API Reference
- **v3.4.0** - "MSRP Reference Database" - Curated editable MSRP database with AI population, fuzzy model matching in valuation engine, removed hardcoded baseline price maps, added image_url support
- **v3.5.0** - "MSRP Bulk Operations" - Bulk AI image generation, Discover New Models button, MSRP export/clear in Data Management, MSRP navigation menu item
- **v4.0.0** (current) - "MSRP-Anchored Valuation Engine v4" - Valuation algorithm now uses curated 2025/2026 MSRP database as single source of truth, fuzzy matching with string similarity, pagination and edit dialog for MSRP panel

Set `is_current = false` on v3.2.0 and `is_current = true` on v4.0.0.

### Technical Details

**Files to modify:**
- `src/components/reports/capstone-report/sections.ts` - Update sections 3.2, 5.1, 6.1, 7.1, 14
- `src/components/reports/capstone-report/constants.ts` - Update FEATURES_LIST, TABLE_DESCRIPTIONS, TECH_STACK
- `src/components/training/AlgorithmDocumentation.tsx` - Update version, methodology, factors
- `src/components/settings/FeaturesList.tsx` - Bump version, update descriptions and sub-features

**Database operations:**
- Update `version_history`: set `is_current = false` on v3.2.0
- Insert 4 new version entries (v3.3.0 through v4.0.0) with v4.0.0 as current


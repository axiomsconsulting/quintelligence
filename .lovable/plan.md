
# Capstone Appendix: Architecture Diagram, Demo Walkthrough, and Report Export

This plan adds three new features to support the academic capstone submission: a visual architecture diagram page, an annotated demo walkthrough, and a PDF export of the capstone report content.

---

## 1. Architecture Diagram Page

A new tab **"Architecture"** added to the Documentation hub (`/documentation?tab=architecture`) that renders an interactive system architecture diagram using pure React/CSS (box diagram approach -- no external library needed).

**Content sections:**
- **Frontend Layer** -- React + Vite + Tailwind + TypeScript, with key modules (Valuation Engine, Dashboard, Model Hub, Reports, Comparables)
- **Backend Layer** -- Lovable Cloud with Edge Functions (11 functions listed), Authentication, Storage Buckets
- **Database Layer** -- Core tables grouped (buses, valuation_logs, scraped_comparables, training_data, profiles, etc.)
- **External Integrations** -- Firecrawl (scraping), Google Gemini AI (analysis), SMTP (reports)
- **Data Flow Arrows** -- Visual connections showing: User Input -> Edge Function -> AI Model -> Database -> UI

**New file:** `src/components/docs/ArchitectureDiagram.tsx`
**Modified:** `src/pages/Documentation.tsx` (add "Architecture" tab)

---

## 2. Demo Walkthrough Page

A new tab **"Walkthrough"** in the Documentation hub (`/documentation?tab=walkthrough`) providing a step-by-step guided overview of key user workflows with annotated descriptions.

**Workflow sections (card-based, no screenshots -- text + icon annotated):**
1. **Single Valuation** -- Enter bus details, view waterfall breakdown, export PDF
2. **Bulk Valuation** -- Upload CSV or paste URLs, AI field mapping, batch processing
3. **Comparables Scraping** -- Configure sources, run scraper, browse results
4. **Reserve Pricing** -- View strategy matrix, compare Competition/Balanced/Premium
5. **Model Training** -- Import data, quality checks, train model, review metrics
6. **Reporting** -- Generate valuation reports, schedule delivery, export analytics
7. **White-Label Branding** -- Upload logo, extract theme from website, activate

Each card includes: step number, icon, title, description of the workflow, and which page/route it maps to (with a "Go to page" link).

**New file:** `src/components/docs/DemoWalkthrough.tsx`
**Modified:** `src/pages/Documentation.tsx` (add "Walkthrough" tab)

---

## 3. Capstone Report PDF Export

A new tab **"Capstone"** in the Reports hub (`/reports?tab=capstone`) with a button to generate and download the capstone report content as a structured PDF using the existing `jspdf` library.

**PDF content (text-based, multi-page):**
- Title page: "QuIntellIgence -- Rome Business School Capstone Project"
- Executive Summary
- System Architecture overview (text description)
- Technology Stack table
- Feature catalogue (pulled from the existing `FEATURES` array in `FeaturesList.tsx`)
- Database schema summary (key tables and row counts fetched live)
- Methodology notes (valuation engine logic summary)
- References

**New file:** `src/components/reports/CapstoneReportExport.tsx`
**Modified:** `src/pages/Reports.tsx` (add "Capstone" tab)

---

## Technical Details

### Files to Create (3)
| File | Purpose |
|------|---------|
| `src/components/docs/ArchitectureDiagram.tsx` | Visual system architecture with layered box diagram |
| `src/components/docs/DemoWalkthrough.tsx` | Step-by-step workflow walkthrough cards |
| `src/components/reports/CapstoneReportExport.tsx` | PDF generation for capstone report |

### Files to Modify (3)
| File | Change |
|------|--------|
| `src/pages/Documentation.tsx` | Add "Architecture" and "Walkthrough" tabs with lazy imports |
| `src/pages/Reports.tsx` | Add "Capstone" tab with lazy import |
| `src/lib/nav-config.ts` | Add sub-menu entries for new tabs |

### Dependencies
- No new packages needed; uses existing `jspdf`, `lucide-react`, and UI components
- The `FEATURES` array is already exported from `FeaturesList.tsx` for reuse in the PDF generator
- Database row counts for the PDF are fetched via existing Supabase client queries

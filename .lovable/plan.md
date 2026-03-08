

# Plan: Add Architecture PDF Download to /data Page

The `/data` page already has a rich architecture diagram component. I'll add a "Download Architecture PDF" button that uses jsPDF (already installed) to programmatically render the architecture into a clean, professional PDF document.

## Approach

Rather than using html2canvas (which produces blurry screenshots), I'll render the architecture directly using jsPDF text and drawing primitives for a crisp, vector-quality PDF. This mirrors how the Capstone Report PDF is built.

## What Gets Built

**Single new component** added to `src/pages/DataVisuals.tsx`:

1. **Download button** placed at the top of the `/data` page (or within the Architecture card)
2. **`generateArchitecturePDF()` function** that renders:
   - **Page 1 — Title page**: "Quintelligence — System Architecture", project name, date, contributors
   - **Page 2 — Three-tier overview**: Boxes for Frontend (React SPA), Backend (Edge Functions + Lovable Cloud), and Data Layer (PostgreSQL tables), connected by labeled arrows drawn with jsPDF lines
   - **Page 3 — External Integrations**: Three boxes for Firecrawl, Lovable AI Gateway, Resend with descriptions
   - **Page 4 — Data Flow Summary**: Linear flow diagram (User Input → Edge Function → AI → Database → UI Response) plus the security note
   - **Footer** on each page with "Quintelligence | Rome Business School | March 2026"

3. Uses jsPDF rect/line/text drawing to create clean boxes, arrows, and labels — no html2canvas dependency for this export

## Files Changed

- `src/pages/DataVisuals.tsx` — Add the download button and PDF generation function within the existing page


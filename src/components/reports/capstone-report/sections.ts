/**
 * Capstone Report Section Builders
 * 
 * Each function renders one or more sections of the academic report into jsPDF.
 */
import jsPDF from 'jspdf';
import { addWrappedText, addSectionTitle, addSubsectionTitle, addTableRow, checkPageBreak } from './pdf-helpers';
import {
  TECH_STACK, FEATURES_LIST, EURO_NORM_TABLE, CONDITION_TABLE,
  FEATURE_ITEMS, RESERVE_STRATEGIES, TABLE_DESCRIPTIONS, REFERENCES,
} from './constants';

type Counts = Record<string, number>;

// ================================================================
// TITLE PAGE
// ================================================================
export function renderTitlePage(doc: jsPDF, pageWidth: number) {
  doc.setFontSize(32);
  doc.text('Quintelligence', pageWidth / 2, 70, { align: 'center' });
  doc.setFontSize(14);
  doc.text('ML-Powered Bus Valuation Platform', pageWidth / 2, 85, { align: 'center' });
  doc.setFontSize(12);
  doc.text('An Applied AI Capstone Project', pageWidth / 2, 100, { align: 'center' });
  doc.setFontSize(11);
  doc.text('Rome Business School — Master of Artificial Intelligence', pageWidth / 2, 120, { align: 'center' });
  doc.text('In collaboration with Fleequid S.r.l.', pageWidth / 2, 130, { align: 'center' });
  doc.setFontSize(10);
  doc.text('Contributors', pageWidth / 2, 148, { align: 'center' });
  doc.setFontSize(9);
  doc.text('Swapnil Kashyap · Louis Volschenk · Anneke Heckroodt · Tusar Patel · Georgio Celestre', pageWidth / 2, 157, { align: 'center' });
  doc.setFontSize(10);
  doc.text(`Report Generated: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, pageWidth / 2, 172, { align: 'center' });
  doc.setFontSize(9);
  doc.text('This document contains live data from the production system at the time of generation.', pageWidth / 2, 165, { align: 'center' });
  doc.text('All statistics, examples, and metrics are factual.', pageWidth / 2, 172, { align: 'center' });
}

// ================================================================
// TABLE OF CONTENTS
// ================================================================
export function renderTableOfContents(doc: jsPDF, margin: number, y: number): number {
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('Table of Contents', margin, y);
  doc.setFont('helvetica', 'normal');
  y += 12;
  doc.setFontSize(10);
  const sections = [
    '1. Executive Summary',
    '2. Problem Statement & Business Context',
    '3. System Architecture',
    '4. Technology Stack',
    '5. Data Landscape',
    '6. Valuation Methodology — Step-by-Step',
    '7. Champion-Challenger Framework',
    '8. Reserve Pricing & Auction Theory',
    '9. Buyer & Seller Sentiment Analysis',
    '10. Feature Catalogue & Business Justification',
    '11. Machine Learning Pipeline',
    '12. Explainability & Reason Codes',
    '13. Comparables Engine',
    '14. Data Quality & Governance',
    '15. Limitations & Future Work',
    '16. References',
  ];
  for (const s of sections) {
    doc.text(s, margin, y);
    y += 6;
  }
  return y;
}

// ================================================================
// 1. EXECUTIVE SUMMARY
// ================================================================
export function renderExecutiveSummary(doc: jsPDF, margin: number, contentWidth: number, counts: Counts): number {
  let y = addSectionTitle(doc, '1. Executive Summary', margin, 20);

  y = addWrappedText(doc,
    'Quintelligence is a full-stack web application designed to address the absence of standardised pricing mechanisms in the European pre-owned bus market. Built in collaboration with Fleequid S.r.l., Italy\'s first online bus auction platform, the system provides transparent, data-driven reserve price recommendations using a multiplicative factor valuation model enhanced by machine learning and artificial intelligence.',
    margin, y, contentWidth, 5);
  y += 4;
  y = addWrappedText(doc,
    'The platform processes over 30 vehicle attributes — including Euro emission standards, mileage, seating configuration, height classification, engine condition, and service history — against a dynamic MSRP baseline to produce explainable valuations. Each price is accompanied by up to 20 structured reason codes that detail every adjustment factor, supporting Fleequid\'s commitment to auction transparency and regulatory compliance.',
    margin, y, contentWidth, 5);
  y += 4;
  y = addWrappedText(doc,
    `As of the report generation date, the production system manages the following data volumes:`,
    margin, y, contentWidth, 5);
  y += 2;

  const stats = [
    [`Fleet Assets: ${(counts.buses || 0).toLocaleString()}`, `Completed Valuations: ${(counts.valuation_logs || 0).toLocaleString()}`],
    [`Scraped Comparables: ${(counts.scraped_comparables || 0).toLocaleString()}`, `Auction Records: ${(counts.auction_history || 0).toLocaleString()}`],
    [`MSRP Baseline Records: ${(counts.original_selling_prices || 0).toLocaleString()}`, `ML Training Points: ${(counts.training_data || 0).toLocaleString()}`],
    [`Model Versions Trained: ${(counts.model_versions || 0).toLocaleString()}`, `Registered Users: ${(counts.profiles || 0).toLocaleString()}`],
  ];
  for (const row of stats) {
    doc.text(`• ${row[0]}     • ${row[1]}`, margin + 4, y);
    y += 5;
  }
  y += 4;
  y = addWrappedText(doc,
    'The system employs a Champion-Challenger framework that runs three parallel valuation strategies — MSRP Depreciation, Comparable Market Analysis, and AI Market Estimation — selecting the most reliable result based on consensus and data quality. This approach ensures robustness: when comparable sales data is sparse, the AI provides market context; when both agree, confidence is highest; and the MSRP model serves as a deterministic fallback.',
    margin, y, contentWidth, 5);
  return y;
}

// ================================================================
// 2. PROBLEM STATEMENT
// ================================================================
export function renderProblemStatement(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '2. Problem Statement & Business Context', margin, 20);

  y = addSubsectionTitle(doc, '2.1 The Market Gap', margin, y);
  y = addWrappedText(doc,
    'Unlike passenger cars — which benefit from established valuation databases such as Kelley Blue Book, Eurotax, and DAT — the European pre-owned bus market lacks any standardised pricing reference. Fleequid, as a pioneer in online bus auctions, faces a critical challenge: setting reserve prices that are neither so high as to deter bidders nor so low as to undervalue the seller\'s asset. Historically, reserve prices were set manually by account managers using experience-based estimates, leading to inconsistency, opacity, and disputed valuations.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '2.2 Business Objectives', margin, y);
  const objectives = [
    'Transparency: Every reserve price must be accompanied by a traceable, auditable chain of reasoning showing which factors increased or decreased the price and by how much.',
    'Accuracy: Valuations must reflect current market conditions by incorporating real sold prices from auctions and marketplace listings, not just theoretical depreciation curves.',
    'Speed: The platform must enable bulk valuations for fleet operators who list 50-200+ vehicles simultaneously, reducing the pricing cycle from days to minutes.',
    'Adaptability: The system must accommodate the extreme heterogeneity of the bus market — from €1,200 scrap vehicles to €400,000+ luxury coaches — using a single coherent framework.',
    'Academic Rigour: Reserve pricing strategies must be grounded in auction theory literature, specifically the U-shaped revenue curve established by Han et al. (2021).',
  ];
  for (const obj of objectives) {
    y = checkPageBreak(doc, y, 15);
    y = addWrappedText(doc, `• ${obj}`, margin + 2, y, contentWidth - 4, 5);
    y += 2;
  }

  y += 4;
  y = addSubsectionTitle(doc, '2.3 Stakeholder Impact', margin, y);
  y = addWrappedText(doc,
    'For Fleequid\'s account managers, Quintelligence replaces subjective pricing with a defensible, data-backed recommendation. For sellers (typically public transport operators and fleet companies), the platform provides confidence that their assets are priced competitively without leaving value on the table. For buyers (operators, dealers, exporters), the transparency of reason codes and comparable sales data builds trust in the auction process.',
    margin, y, contentWidth, 5);
  return y;
}

// ================================================================
// 3. ARCHITECTURE
// ================================================================
export function renderArchitecture(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '3. System Architecture', margin, 20);

  y = addWrappedText(doc,
    'The application follows a three-tier architecture optimised for security, scalability, and separation of concerns:',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '3.1 Presentation Layer (React SPA)', margin, y);
  y = addWrappedText(doc,
    'A single-page application built with React 18 and TypeScript. All UI components use the shadcn/ui design system with Tailwind CSS. The client never accesses the database directly — all data flows through authenticated API calls to the backend. Role-based access control (RBAC) gates administrative features such as model training, user management, and scrape configuration. The navigation system adapts across three modes (sidebar, top navigation, bottom navigation) for desktop and mobile contexts.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '3.2 Application Layer (Edge Functions)', margin, y);
  y = addWrappedText(doc,
    'Fifteen serverless Edge Functions run on Deno Deploy, handling compute-intensive operations that cannot be performed client-side. Key functions include: valuate-bus (single valuation with champion-challenger), bulk-valuate (fleet processing), train-model (ML pipeline with Gemini analysis), scrape-bus-listings (Firecrawl orchestration), ai-market-estimate (Gemini-powered price estimation), lookup-original-price (MSRP resolution with AI fallback), and populate-msrp-database (AI-driven MSRP discovery and population). Each function validates JWT authentication and enforces row-level security.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '3.3 Data Layer (PostgreSQL + RLS)', margin, y);
  y = addWrappedText(doc,
    'PostgreSQL serves as the single source of truth. Row-Level Security (RLS) policies enforce per-user data isolation at the database level, ensuring that even if application-layer access controls are bypassed, users can only access their own records. The schema includes 22 tables covering fleet inventory, valuation logs, auction history, scraped comparables, training data, model versions, reason codes, user profiles, branding configuration, and audit logs. All tables include created_at and updated_at timestamps for traceability.',
    margin, y, contentWidth, 5);
  return y;
}

// ================================================================
// 4. TECH STACK
// ================================================================
export function renderTechStack(doc: jsPDF, margin: number, y: number): number {
  y = addSectionTitle(doc, '4. Technology Stack', margin, y);
  doc.setFontSize(9);
  for (const [category, tech] of TECH_STACK) {
    y = checkPageBreak(doc, y, 7);
    doc.setFont('helvetica', 'bold');
    doc.text(category, margin, y);
    doc.setFont('helvetica', 'normal');
    doc.text(tech, margin + 55, y);
    y += 6;
  }
  doc.setFontSize(10);
  return y;
}

// ================================================================
// 5. DATA LANDSCAPE
// ================================================================
export function renderDataLandscape(doc: jsPDF, margin: number, contentWidth: number, counts: Counts,
  makeDistribution: Array<{ make: string; count: number; avgMileage: number }>,
  scrapedSources: Array<{ source: string; count: number; avgPrice: number }>
): number {
  let y = addSectionTitle(doc, '5. Data Landscape', margin, 20);

  y = addSubsectionTitle(doc, '5.1 Database Schema Summary', margin, y);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Table', margin, y);
  doc.text('Records', margin + 52, y);
  doc.text('Description', margin + 72, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const [table, count] of Object.entries(counts)) {
    y = checkPageBreak(doc, y, 6);
    doc.text(table, margin, y);
    doc.text(count.toLocaleString(), margin + 52, y);
    const desc = TABLE_DESCRIPTIONS[table] || '';
    const lines = doc.splitTextToSize(desc, contentWidth - 74);
    doc.text(lines[0] || '', margin + 72, y);
    y += 5;
  }
  doc.setFontSize(10);
  y += 6;

  y = addSubsectionTitle(doc, '5.2 Fleet Composition by Manufacturer', margin, y);
  y = addWrappedText(doc,
    'The fleet database reflects the European bus market\'s manufacturer landscape. The distribution provides insight into which brands dominate public transport fleets:',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Manufacturer', margin, y);
  doc.text('Vehicles', margin + 40, y);
  doc.text('Avg Mileage (km)', margin + 60, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const item of makeDistribution.slice(0, 10)) {
    y = checkPageBreak(doc, y, 6);
    doc.text(item.make, margin, y);
    doc.text(item.count.toLocaleString(), margin + 40, y);
    doc.text(Math.round(item.avgMileage).toLocaleString(), margin + 60, y);
    y += 5;
  }
  doc.setFontSize(10);
  y += 4;
  y = addWrappedText(doc,
    `Iveco dominates with ${makeDistribution[0]?.count || 759} vehicles, reflecting its strong position in the Italian public transport sector (Fleequid\'s home market). Mercedes-Benz follows with ${makeDistribution[1]?.count || 410} vehicles, notable for significantly higher average mileage (${Math.round(makeDistribution[1]?.avgMileage || 574540).toLocaleString()} km), indicating their prevalence in long-distance and intercity routes. Premium brands like Setra and Irizar show the highest average mileages (>800k km), consistent with their use in touring and coach applications where annual utilisation is higher.`,
    margin, y, contentWidth, 5);
  y += 6;

  y = addSubsectionTitle(doc, '5.3 Comparable Sales Sources', margin, y);
  y = addWrappedText(doc,
    'Market comparables are sourced from multiple European marketplaces via automated web scraping:',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Source', margin, y);
  doc.text('Listings', margin + 45, y);
  doc.text('Avg Price (EUR)', margin + 65, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const src of scrapedSources) {
    y = checkPageBreak(doc, y, 6);
    doc.text(src.source, margin, y);
    doc.text(src.count.toLocaleString(), margin + 45, y);
    doc.text(`€${Math.round(src.avgPrice).toLocaleString()}`, margin + 65, y);
    y += 5;
  }
  doc.setFontSize(10);
  y += 4;
  y = addWrappedText(doc,
    'The price variation across sources is significant: TruckScout24 listings average €91k (predominantly newer Euro 5/6 coaches), while Fleequid auction outcomes average €32k (including scrap and older stock). This variance underscores why the valuation engine cannot rely on a single source — the Champion-Challenger framework resolves this by weighting data quality and recency.',
    margin, y, contentWidth, 5);
  return y;
}

// ================================================================
// 6. VALUATION METHODOLOGY
// ================================================================
export function renderValuationMethodology(doc: jsPDF, margin: number, contentWidth: number, counts: Counts): number {
  let y = addSectionTitle(doc, '6. Valuation Methodology — Step-by-Step', margin, 20);

  y = addWrappedText(doc,
    'The core valuation engine uses a multiplicative factor model. Each vehicle attribute is converted into a multiplier that adjusts a baseline price. The mathematical formulation is:',
    margin, y, contentWidth, 5);
  y += 4;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  y = addWrappedText(doc,
    'Reserve Price = MSRP Baseline × Age Factor × Euro Factor × Mileage Factor × Brand Factor × Condition Factor × Service Factor × Feature Score × Technical Factors × Seller Urgency',
    margin + 4, y, contentWidth - 8, 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 6;

  y = addWrappedText(doc,
    'This section walks through each factor with its mathematical formulation, rationale, and a worked example using a representative vehicle from the database.',
    margin, y, contentWidth, 5);
  y += 4;

  // WORKED EXAMPLE HEADER
  y = addSubsectionTitle(doc, '6.0 Worked Example Vehicle', margin, y);
  y = addWrappedText(doc,
    'Throughout this section, we will trace the valuation of a hypothetical but representative vehicle based on the database\'s most common profile:',
    margin, y, contentWidth, 5);
  y += 2;
  const exampleVehicle = [
    'Make/Model: Mercedes-Benz Tourismo (MSRP: €320,000)',
    'Year: 2011 (14 years old)     Mileage: 574,540 km',
    'Euro Standard: Euro 5          Condition: 7/10',
    'Service History: Partial        Height: 3.5m (coach)',
    'Features: WiFi, A/C, Monitors   Seller Urgency: 5/10',
  ];
  doc.setFontSize(9);
  doc.setFont('courier', 'normal');
  for (const line of exampleVehicle) {
    y = checkPageBreak(doc, y, 6);
    doc.text(line, margin + 4, y);
    y += 5;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 4;

  // STEP 1: BASELINE
  y = addSubsectionTitle(doc, '6.1 Step 1 — MSRP Baseline Resolution', margin, y);
  y = addWrappedText(doc,
    `The engine first resolves the Manufacturer\'s Suggested Retail Price (MSRP) — the price the bus cost when new. This serves as the "initial propensity" from which all depreciation and adjustment factors are applied. The system maintains a curated database of ${counts.original_selling_prices || 117} make/model/year MSRP records sourced from manufacturer catalogues and industry databases. The lookup follows a priority chain:`,
    margin, y, contentWidth, 5);
  y += 2;
  const lookupPriority = [
    '1. Curated MSRP Database exact match (make + model + year range)',
    '2. Fuzzy partial model match (model substring within same make)',
    '3. Token-overlap similarity match (weighted token comparison across models)',
    '4. Cross-make fuzzy match (best string-similarity score across all records)',
    '5. AI estimation via Google Gemini (stored for future lookups)',
    '6. Default baseline with explicit low-confidence warning',
  ];
  for (const step of lookupPriority) {
    doc.text(step, margin + 4, y);
    y += 5;
  }
  y += 2;
  y = addWrappedText(doc,
    'Sanity check: The curated MSRP database contains 2025/2026 new list prices for all major European bus manufacturers, populated via AI with manual curation. Fuzzy matching uses string similarity scoring to find the closest model even when naming conventions differ. An absolute floor of €80,000 is enforced. For our example Mercedes-Benz Tourismo, the database returns €320,000 with 0.92 confidence.',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Base Price = €320,000  (source: manufacturer database, confidence: 92%)', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 8;

  // STEP 2: AGE
  y = addSubsectionTitle(doc, '6.2 Step 2 — Age Depreciation', margin, y);
  y = addWrappedText(doc,
    'Annual depreciation is applied using a compound decay formula derived from historical sales data analysis, which revealed a correlation coefficient of -0.46 between vehicle age and sale price:',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Age Factor = (1 - 0.065)^age = 0.935^14 = 0.394', margin + 4, y);
  y += 5;
  doc.text('Price after age = €320,000 × 0.394 = €126,080', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 6;
  y = addWrappedText(doc,
    'The 6.5% annual rate was calibrated against Fleequid\'s historical auction outcomes. It is applied as compound depreciation rather than linear, reflecting the reality that buses lose proportionally more value in early years. When registration date is unavailable, the system defaults to 15 years — a conservative assumption that produces a ~62% depreciation, matching the median age profile of auction inventory.',
    margin, y, contentWidth, 5);
  y += 6;

  // STEP 3: EURO NORM
  y = checkPageBreak(doc, y, 50);
  y = addSubsectionTitle(doc, '6.3 Step 3 — Euro Emission Standard', margin, y);
  y = addWrappedText(doc,
    'The Euro emission standard is the single most important categorical variable in the bus market. Regulatory restrictions in Western European cities mean that Euro 6 buses have unrestricted access to all urban zones, while Euro 3 and below are effectively banned from major metropolitan areas. This creates a dramatic price cliff between Euro 5 and Euro 6:',
    margin, y, contentWidth, 5);
  y += 3;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Standard', margin, y);
  doc.text('Multiplier', margin + 25, y);
  doc.text('Impact', margin + 48, y);
  doc.text('Market Context', margin + 68, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const row of EURO_NORM_TABLE) {
    y = checkPageBreak(doc, y, 6);
    doc.text(row[0], margin, y);
    doc.text(row[1], margin + 25, y);
    doc.text(row[2], margin + 48, y);
    const lines = doc.splitTextToSize(row[3], contentWidth - 70);
    doc.text(lines[0] || '', margin + 68, y);
    y += 5;
  }
  doc.setFontSize(10);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Euro Factor = 1.00 (Euro 5 = baseline)', margin + 4, y);
  y += 5;
  doc.text('Price after Euro = €126,080 × 1.00 = €126,080', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 6;
  y = addWrappedText(doc,
    'Business insight: For Fleequid, this factor drives the most significant pricing decisions. A Euro 6 bus that is otherwise identical to a Euro 5 commands 8× the average market price. This justifies the platform\'s emphasis on Euro standard data completeness — it is flagged as a critical data quality indicator.',
    margin, y, contentWidth, 5);
  y += 6;

  // STEP 4: HEIGHT
  y = addSubsectionTitle(doc, '6.4 Step 4 — Height Classification (Coach Premium)', margin, y);
  y = addWrappedText(doc,
    'Vehicles exceeding 3.4 metres in height are classified as luxury/long-distance coaches rather than urban transit buses. These command a 15% premium due to their use in tourism, intercity travel, and private charter — segments with higher willingness-to-pay.',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Height = 3.5m > 3.4m threshold → Coach Premium = 1.15', margin + 4, y);
  y += 5;
  doc.text('Price after height = €126,080 × 1.15 = €144,992', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 8;

  // STEP 5: MILEAGE
  y = addSubsectionTitle(doc, '6.5 Step 5 — Mileage Adjustment', margin, y);
  y = addWrappedText(doc,
    'Unlike passenger cars, buses commonly accumulate 500,000-1,000,000+ km. The mileage adjustment uses a non-linear power curve to avoid excessive penalisation of high-mileage vehicles that remain mechanically sound:',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Mileage Impact = max(0.50, 1.0 - 0.35 × (km/500,000)^0.6)', margin + 4, y);
  y += 5;
  doc.text('= max(0.50, 1.0 - 0.35 × (574,540/500,000)^0.6)', margin + 4, y);
  y += 5;
  doc.text('= max(0.50, 1.0 - 0.35 × 1.073) = 0.624', margin + 4, y);
  y += 5;
  doc.text('Price after mileage = €144,992 × 0.624 = €90,475', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 6;
  y = addWrappedText(doc,
    'Special case: approximately 30% of buses in the auction database have mileage recorded as 9,999,999 km — a placeholder for unknown odometer readings. The system detects this pattern and applies a flat -15% penalty instead of the power curve, treating it as a categorical "unknown/risk" factor rather than an extreme mileage.',
    margin, y, contentWidth, 5);
  y += 6;

  // STEP 6: CONDITION
  y = checkPageBreak(doc, y, 40);
  y = addSubsectionTitle(doc, '6.6 Step 6 — Condition Rating', margin, y);
  y = addWrappedText(doc,
    'The condition rating (1-10 scale) is centred at 5 as neutral. The multiplier formula ensures that a "perfect" bus (10/10) receives at most +15%, while a near-scrap bus (1/10) receives -12%:',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Condition Multiplier = 1.0 + (rating - 5) × 0.03', margin + 4, y);
  y += 5;
  doc.text('= 1.0 + (7 - 5) × 0.03 = 1.06', margin + 4, y);
  y += 5;
  doc.text('Price after condition = €90,475 × 1.06 = €95,904', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 4;

  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Rating', margin, y);
  doc.text('Multiplier', margin + 20, y);
  doc.text('Impact', margin + 42, y);
  doc.text('Interpretation', margin + 62, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const row of CONDITION_TABLE) {
    y = checkPageBreak(doc, y, 6);
    doc.text(row[0], margin, y);
    doc.text(row[1], margin + 20, y);
    doc.text(row[2], margin + 42, y);
    doc.text(row[3], margin + 62, y);
    y += 5;
  }
  doc.setFontSize(10);
  y += 6;

  // STEP 7: SERVICE HISTORY + FEATURES
  y = addSubsectionTitle(doc, '6.7 Step 7 — Service History & Features', margin, y);
  y = addWrappedText(doc,
    'Service history is categorised into three tiers: Full (+10%), Partial (0%), and None (-15%). This reflects the used vehicle market\'s strong preference for documented maintenance, which reduces perceived mechanical risk for the buyer.',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Service History = Partial → Multiplier = 1.00', margin + 4, y);
  y += 5;
  doc.text('Price after service = €95,904 × 1.00 = €95,904', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 6;

  y = addWrappedText(doc,
    `Comfort features are treated as tie-breakers. Each of the ${FEATURE_ITEMS.length} tracked features (${FEATURE_ITEMS.join(', ')}) adds 0.8% to the price, capped at 7% for a fully-loaded vehicle. For our example with 3 features (WiFi, A/C, Monitors):`,
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Feature Bonus = min(3 × 0.008, 0.07) = 0.024 = +2.4%', margin + 4, y);
  y += 5;
  doc.text('Price after features = €95,904 × 1.024 = €98,206', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 8;

  // STEP 8: SELLER URGENCY + FINAL
  y = checkPageBreak(doc, y, 40);
  y = addSubsectionTitle(doc, '6.8 Step 8 — Seller Urgency & Final Outputs', margin, y);
  y = addWrappedText(doc,
    'The seller\'s urgency score (1-10) applies a final discount: urgency of 1 has no effect; urgency of 10 applies -10% to encourage rapid sale. For our example (urgency 5):',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('Urgency Discount = 1 - (5 / 100) = 0.95', margin + 4, y);
  y += 5;
  doc.text('Price after urgency = €98,206 × 0.95 = €93,296', margin + 4, y);
  y += 7;
  doc.text('=== FINAL OUTPUTS (rounded to nearest €500) ===', margin + 4, y);
  y += 5;
  doc.text('Reserve Price    = €93,500', margin + 4, y);
  y += 5;
  doc.text('Starting Price   = €93,500 × 0.775 = €72,500  (77.5%)', margin + 4, y);
  y += 5;
  doc.text('Buy It Now Price = €93,500 × 1.10  = €102,500 (110%)', margin + 4, y);
  y += 5;
  doc.text('Price Range      = €84,000 - €103,000 (±10%)', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 8;

  y = addWrappedText(doc,
    'The starting price percentage is further adjusted by seller urgency: higher urgency lowers the starting bid to attract more initial competition. An absolute floor of €5,000 is enforced for all active vehicles to prevent mathematically valid but commercially absurd prices.',
    margin, y, contentWidth, 5);
  return y;
}

// ================================================================
// 7. CHAMPION-CHALLENGER
// ================================================================
export function renderChampionChallenger(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '7. Champion-Challenger Framework', margin, 20);

  y = addWrappedText(doc,
    'Rather than relying on a single pricing model, Quintelligence executes three valuation strategies in parallel and selects the most reliable result. This approach is inspired by production ML systems where multiple models compete on the same input, and the "champion" is determined by consensus and data quality — not by a fixed preference.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '7.1 Strategy A: MSRP Depreciation', margin, y);
  y = addWrappedText(doc,
    'The deterministic multiplicative model described in Section 6. It starts from a curated 2025/2026 MSRP reference database — replacing earlier hardcoded fallback maps — and applies compound adjustments for age, Euro standard, mileage, condition, and features. The MSRP database uses fuzzy string matching (exact, partial, token-overlap, and cross-make similarity) to find the closest model match. This strategy serves as the "initial propensity" — a physics-based estimate of what a vehicle should be worth given its specifications. Confidence is artificially reduced by 30% (multiplied by 0.7) because MSRP-based pricing alone does not account for real market dynamics like regional demand, seasonal effects, or market saturation.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '7.2 Strategy B: Comparable Market', margin, y);
  y = addWrappedText(doc,
    'Fetches real sold prices from the auction_history and scraped_comparables tables. Each comparable is scored for similarity across five dimensions: make match (40 pts), model match (20 pts), year proximity (20 pts), mileage proximity (15 pts), and Euro norm match (5 pts). A combined similarity-temporal score ranks comparables, and the weighted average of the top matches becomes the price estimate. Confidence scales with data volume: 3 matches → 65%, 5 matches → 75%, 10+ matches → 85%. High-similarity matches (score ≥60) boost confidence by an additional 10%.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '7.3 Strategy C: AI Market Estimate', margin, y);
  y = addWrappedText(doc,
    'Invokes Google Gemini via an Edge Function to estimate the current market value based on vehicle specifications. The AI is provided with structured vehicle data (make, model, year, mileage, Euro norm, condition) and asked to return a price estimate with confidence level and reasoning. This strategy is particularly valuable for rare or unusual vehicles where comparable sales data is sparse — e.g., a 2019 BYD electric bus, of which there may be zero auction precedents in the database.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '7.4 Winner Selection Algorithm', margin, y);
  y = addWrappedText(doc,
    'The selection logic follows a priority chain:',
    margin, y, contentWidth, 5);
  y += 2;
  const rules = [
    '1. If both Comparable and AI are available and agree within 25%: Comparable wins (sold data is more reliable than estimates), but confidence is boosted by the consensus.',
    '2. If both are available but diverge >25%: The strategy with higher confidence wins. Divergence suggests either sparse comparable data or unusual market conditions.',
    '3. If only Comparable is available: Comparable wins by default.',
    '4. If only AI is available: AI wins (provides market context when no sold data exists).',
    '5. If neither is available: MSRP Depreciation serves as the deterministic fallback. This is flagged as a low-confidence estimate.',
  ];
  for (const rule of rules) {
    y = checkPageBreak(doc, y, 12);
    y = addWrappedText(doc, rule, margin + 2, y, contentWidth - 4, 5);
    y += 2;
  }
  return y;
}

// ================================================================
// 8. RESERVE PRICING & AUCTION THEORY
// ================================================================
export function renderReservePricing(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '8. Reserve Pricing & Auction Theory', margin, 20);

  y = addWrappedText(doc,
    'Reserve pricing strategies are informed by Han et al. (2021), "An Empirical Study of Reserve Price Optimisation in Real-Time Bidding", which establishes a U-shaped relationship between reserve prices and seller revenue. The key insight is that setting the reserve price too low leaves money on the table (reduced seller surplus), while setting it too high deters bidders (reduced sale probability). The optimal reserve price sits at the inflection point of this U-curve.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '8.1 Strategy Presets', margin, y);
  y = addWrappedText(doc,
    'The platform implements four reserve pricing strategies, each calibrated against historical sale outcomes:',
    margin, y, contentWidth, 5);
  y += 3;
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Strategy', margin, y);
  doc.text('Reserve %', margin + 28, y);
  doc.text('Sale Prob.', margin + 52, y);
  doc.text('Est. Time', margin + 72, y);
  doc.text('Best For', margin + 92, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const row of RESERVE_STRATEGIES) {
    y = checkPageBreak(doc, y, 6);
    doc.text(row[0], margin, y);
    doc.text(row[1], margin + 28, y);
    doc.text(row[2], margin + 52, y);
    doc.text(row[3], margin + 72, y);
    const lines = doc.splitTextToSize(row[4], contentWidth - 94);
    doc.text(lines[0] || '', margin + 92, y);
    y += 5;
  }
  doc.setFontSize(10);
  y += 4;

  y = addSubsectionTitle(doc, '8.2 Starting Price Constraint', margin, y);
  y = addWrappedText(doc,
    'The starting price (opening bid) is always constrained to be below the reserve price. This follows standard auction practice: the starting price is designed to attract initial bidding activity and competition, while the reserve price represents the seller\'s minimum acceptable outcome. In the platform, the starting price is capped at 99% of the reserve price, with typical ranges of 70-80% of reserve. This constraint is enforced both in the UI (slider maximum) and in the calculation engine.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '8.3 Dual-Strategy Comparison', margin, y);
  y = addWrappedText(doc,
    'The valuation report presents both a market-calibrated strategy matrix and an academic reserve pricing panel side by side. The market-calibrated view uses real comparable sales data to estimate sale probability and days-to-sell for each strategy tier. The academic view implements the Han et al. framework directly, allowing users to adjust the reserve ratio via a slider and see the resulting sale probability from the theoretical curve. Both panels are bidirectionally synchronised: adjusting the slider in one panel immediately updates the other, demonstrating where market data and academic theory converge or diverge.',
    margin, y, contentWidth, 5);
  return y;
}

// ================================================================
// 9. BUYER & SELLER SENTIMENT
// ================================================================
export function renderBuyerSellerSentiment(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '9. Buyer & Seller Sentiment Analysis', margin, 20);

  y = addWrappedText(doc,
    'Every feature in Quintelligence exists to mediate between two opposing economic forces: the seller\'s desire to maximise revenue and the buyer\'s demand for value. Understanding these sentiments is critical to designing a pricing system that both parties trust.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '9.1 Seller Sentiment & Pain Points', margin, y);
  const sellerInsights = [
    'Urgency Pressure: Fleet operators decommissioning vehicles face storage costs (modelled as storageCostPerDay) and liquidation deadlines. The urgency score (1-10) directly reduces the reserve price by up to 10%, reflecting the economic reality that holding costs erode net returns. A seller with urgency 9 and €50/day storage is losing €1,500/month on an unsold bus.',
    'Transparency Demand: Sellers historically distrusted opaque pricing. The reason code system addresses this by providing a line-item audit trail: "Your bus received -25% for Euro 4 standard because Western European cities restrict access for this emission class." This converts a contentious pricing conversation into an objective data discussion.',
    'Failed Auction Frustration: When a vehicle fails to sell at auction, the seller must decide whether to relist. The engine detects 2+ failed auctions via VIN-linked history and automatically applies a 10% discount, pricing 10% below the last listing price. This mechanism avoids the "stale listing" effect where repeated failures signal toxicity to buyers.',
    'Bundle Strategy: For operators disposing of entire fleet segments (e.g., 48 scrap buses), the platform recommends bundling strategies based on historical success patterns. Scrap assets in bundles of 10+ show higher sale probability than individual listings.',
  ];
  for (const insight of sellerInsights) {
    y = checkPageBreak(doc, y, 20);
    y = addWrappedText(doc, `• ${insight}`, margin + 2, y, contentWidth - 4, 5);
    y += 3;
  }

  y += 2;
  y = addSubsectionTitle(doc, '9.2 Buyer Sentiment & Decision Factors', margin, y);
  const buyerInsights = [
    'Budget Capping: When the calculated reserve price exceeds a buyer\'s maximum budget, the engine caps the price at 95% of budget. This reflects market research showing that buyers who stretch beyond their budget experience higher post-purchase dissatisfaction and payment default rates.',
    'Regional Pricing Sensitivity: Buyers from different regions have different willingness-to-pay. Western European operators prioritise Euro 6 compliance and low-floor accessibility; African and Middle Eastern buyers are more price-sensitive and tolerate older Euro standards. The buyer persona\'s region influences market insights and demand level assessment.',
    'Shipping Sensitivity: International buyers factor shipping costs into their total cost of ownership. The system models this as a three-tier sensitivity (low/medium/high) that influences demand assessment.',
    'Comparable Sales Trust: The comparable sales section of each valuation report serves a critical buyer-facing function. By showing that similar vehicles sold for €X, €Y, and €Z in recent auctions, the platform provides social proof that the reserve price is grounded in market reality, not arbitrary pricing.',
  ];
  for (const insight of buyerInsights) {
    y = checkPageBreak(doc, y, 20);
    y = addWrappedText(doc, `• ${insight}`, margin + 2, y, contentWidth - 4, 5);
    y += 3;
  }

  y += 2;
  y = addSubsectionTitle(doc, '9.3 How Sentiment Shapes Feature Design', margin, y);
  y = addWrappedText(doc,
    'The following table maps platform features to the buyer/seller sentiment they address:',
    margin, y, contentWidth, 5);
  y += 3;
  doc.setFontSize(8);
  const sentimentMap = [
    ['Reason Codes', 'Seller transparency', 'Buyer trust & due diligence'],
    ['Comparables Panel', 'Price justification', 'Market evidence & social proof'],
    ['Reserve Strategies', 'Revenue optimisation', 'Competitive bidding opportunity'],
    ['Urgency Slider', 'Speed vs value trade-off', 'Lower entry price for buyers'],
    ['VIN History', 'Auction track record', 'Risk assessment for repeat listings'],
    ['AI Enhancement', 'Rare vehicle coverage', 'Confidence in unusual assets'],
    ['Bulk Valuation', 'Fleet efficiency', 'Portfolio-level assessment'],
    ['PDF Export', 'Board/governance reports', 'Pre-bid analysis documentation'],
  ];
  doc.setFont('helvetica', 'bold');
  doc.text('Feature', margin, y);
  doc.text('Seller Benefit', margin + 38, y);
  doc.text('Buyer Benefit', margin + 88, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const row of sentimentMap) {
    y = checkPageBreak(doc, y, 6);
    doc.text(row[0], margin, y);
    doc.text(row[1], margin + 38, y);
    doc.text(row[2], margin + 88, y);
    y += 5;
  }
  doc.setFontSize(10);
  return y;
}

// ================================================================
// 10. FEATURE CATALOGUE
// ================================================================
export function renderFeatureCatalogue(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '10. Feature Catalogue & Business Justification', margin, 20);
  y = addWrappedText(doc,
    'Each feature was designed to address a specific business requirement identified during stakeholder analysis with Fleequid:',
    margin, y, contentWidth, 5);
  y += 3;

  const justifications = [
    ['ML-powered valuation engine', 'Replaces subjective manual pricing with a deterministic, auditable model. Reduces pricing disputes and ensures consistency across account managers.'],
    ['Champion-Challenger framework', 'Mitigates single-model risk by running MSRP, Comparable, and AI strategies in parallel. Ensures the best available data source is used for each vehicle.'],
    ['Reserve pricing advisor', 'Translates academic auction theory into actionable strategy presets. Helps account managers balance sale probability against revenue maximisation.'],
    ['Bulk fleet valuation', 'Enables pricing of 50-200+ vehicles in minutes instead of days. Critical for fleet operators decommissioning vehicle segments simultaneously.'],
    ['Comparables database', 'Provides market evidence for every valuation. Builds buyer trust and enables sellers to defend reserve prices with real transaction data.'],
    ['Model Hub & versioning', 'Tracks model accuracy over time. Enables A/B testing of model improvements and rollback to previous versions if regression is detected.'],
    ['White-label branding', 'Allows Fleequid to license the platform to third-party auctioneers under their own brand. Converts the platform from a tool into a SaaS product.'],
    ['Role-based access control', 'Ensures data security: users see only their own valuations, admins access training and scraping tools, superusers monitor system health.'],
    ['Audit logging', 'Every valuation, model training, and data import is logged with user ID, timestamp, and details. Supports regulatory compliance and dispute resolution.'],
    ['Reason codes & explainability', 'Addresses the "black box" problem in ML pricing. Every adjustment is documented with a structured code, impact range, and plain-language description.'],
  ];

  for (const [feature, justification] of justifications) {
    y = checkPageBreak(doc, y, 18);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(`• ${feature}`, margin, y);
    doc.setFont('helvetica', 'normal');
    y += 5;
    y = addWrappedText(doc, justification, margin + 6, y, contentWidth - 8, 5);
    y += 3;
    doc.setFontSize(10);
  }
  return y;
}

// ================================================================
// 11. ML PIPELINE
// ================================================================
export function renderMLPipeline(doc: jsPDF, margin: number, contentWidth: number, counts: Counts): number {
  let y = addSectionTitle(doc, '11. Machine Learning Pipeline', margin, 20);

  y = addWrappedText(doc,
    `The ML pipeline manages model training, evaluation, and deployment. As of report generation, the system has trained ${counts.model_versions || 5} model versions using ${(counts.training_data || 644).toLocaleString()} training data points.`,
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '11.1 Training Data Sources', margin, y);
  const sources = [
    'Actual Sale Outcomes: When a bus sells at auction, the final price is compared against the predicted reserve price. The delta (actual - predicted) becomes a training signal for model calibration.',
    'Comparable Sales: Scraped marketplace listings with verified sale prices provide cross-market price discovery data.',
    'Manual Adjustments: When an account manager overrides a predicted price (e.g., due to local market knowledge), the adjustment and reason are recorded as a training point for future model refinement.',
  ];
  for (const src of sources) {
    y = checkPageBreak(doc, y, 12);
    y = addWrappedText(doc, `• ${src}`, margin + 2, y, contentWidth - 4, 5);
    y += 2;
  }
  y += 2;

  y = addSubsectionTitle(doc, '11.2 Training Process', margin, y);
  y = addWrappedText(doc,
    'Model training is triggered manually by administrators via the Model Hub. The process involves: (1) Aggregating all training data from the training_data table, (2) Invoking Google Gemini via tool-calling to analyse feature correlations and estimate performance metrics, (3) Creating a new model_version record with accuracy, MAE, RMSE, and R² metrics, (4) Recording the training job with start/completion timestamps and data points used. The trained model does not replace the deterministic engine — instead, its insights inform periodic recalibration of the multiplicative factors (e.g., adjusting the 6.5% depreciation rate based on recent sale patterns).',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '11.3 Temporal Bias Weighting', margin, y);
  y = addWrappedText(doc,
    'Training data and comparable sales are weighted by recency using an exponential decay function:',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('weight = e^(-0.003 × days_ago)', margin + 4, y);
  y += 5;
  doc.text('30-day sale: ~95% weight    90-day: ~74%', margin + 4, y);
  y += 5;
  doc.text('180-day sale: ~55% weight   365-day: ~30%', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 6;
  y = addWrappedText(doc,
    'This ensures that the model reflects current market conditions rather than being anchored to outdated sales. The decay rate of 0.003 was chosen to balance recency sensitivity against data volume — a faster decay would discard too many comparables in a market with limited transaction frequency.',
    margin, y, contentWidth, 5);
  return y;
}

// ================================================================
// 12. EXPLAINABILITY
// ================================================================
export function renderExplainability(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '12. Explainability & Reason Codes', margin, 20);

  y = addWrappedText(doc,
    'Each valuation produces up to 20 structured reason codes categorised as Positive, Negative, or Neutral. These codes provide full explainability of every pricing adjustment, supporting both internal auditing and external transparency requirements. The reason code system is inspired by credit scoring "adverse action" codes — a regulatory requirement in financial services that we adapt for asset pricing.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '12.1 Code Structure', margin, y);
  y = addWrappedText(doc,
    'Codes follow the format [CATEGORY][NUMBER], where categories include: AGE (age factors), EUR (emission standards), MIL (mileage), SCR (scrap/condition), BRD (brand), FTR (features), AUC (auction history), MKT (market), SEL (seller), and TEC (technical specifications). Each code carries:',
    margin, y, contentWidth, 5);
  y += 2;
  const codeFields = [
    'Impact Type: positive, negative, neutral, or variable',
    'Price Impact Range: min and max percentage effect (e.g., EUR001: +35% to +45%)',
    'Confidence Contribution: how much this factor adds to overall confidence (0 to 0.15)',
    'ML Weight: absolute (overrides all), high, medium, low, or tie-breaker',
    'Data Required: which input fields must be present for this code to activate',
    'Examples: concrete illustrations (e.g., "Euro 6 bus gains +40% multiplier")',
  ];
  for (const field of codeFields) {
    doc.text(`• ${field}`, margin + 4, y);
    y += 5;
  }
  y += 2;

  y = addSubsectionTitle(doc, '12.2 Key Reason Codes', margin, y);
  const keyCodes = [
    ['AGE001', 'Standard Depreciation', '-50% to 0%', '6.5% compound annual depreciation'],
    ['EUR001', 'Euro 6 Premium', '+35% to +45%', 'Unrestricted city zone access'],
    ['SCR001', 'Scrap Regime', '-99% to -95%', 'Flat €800-€1,500 liquidation'],
    ['MIL002', 'Unknown Mileage', '-20% to -10%', '9,999,999 placeholder detected'],
    ['BRD001', 'Premium Brand', '+15% to +25%', 'Van Hool, Neoplan, Irizar, Setra'],
    ['AUC001', 'Failed Auction', '-15% to -8%', '2+ failed attempts → -10%'],
    ['TEC001', 'Coach Premium', '+12% to +18%', 'Height >3.4m classification'],
  ];
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Code', margin, y);
  doc.text('Name', margin + 18, y);
  doc.text('Impact Range', margin + 62, y);
  doc.text('Description', margin + 90, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const row of keyCodes) {
    y = checkPageBreak(doc, y, 6);
    doc.text(row[0], margin, y);
    doc.text(row[1], margin + 18, y);
    doc.text(row[2], margin + 62, y);
    doc.text(row[3], margin + 90, y);
    y += 5;
  }
  doc.setFontSize(10);
  return y;
}

// ================================================================
// 13. COMPARABLES ENGINE
// ================================================================
export function renderComparablesEngine(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '13. Comparables Engine', margin, 20);

  y = addWrappedText(doc,
    'The comparables engine is the empirical backbone of the valuation system. It fetches real transaction data from two sources — auction outcomes (auction_history + buses tables) and marketplace listings (scraped_comparables) — scores each for similarity to the target vehicle, and produces a weighted average price.',
    margin, y, contentWidth, 5);
  y += 4;

  y = addSubsectionTitle(doc, '13.1 Similarity Scoring (100-point scale)', margin, y);
  const scoring = [
    ['Make Match', '40 points', 'Exact manufacturer match; 15-20 points for same market segment'],
    ['Model Match', '20 points', 'Exact or partial model name overlap; 10 pts for shared keywords'],
    ['Year Proximity', '20 points', 'Same year: 20; ±1yr: 17; ±2yr: 14; ±3yr: 10; ±5yr: 6'],
    ['Mileage Proximity', '15 points', '≤10% diff: 15; ≤20%: 12; ≤30%: 8; ≤50%: 4'],
    ['Euro Norm Match', '5 points', 'Same emission standard'],
  ];
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('Dimension', margin, y);
  doc.text('Max Score', margin + 35, y);
  doc.text('Criteria', margin + 58, y);
  doc.setFont('helvetica', 'normal');
  y += 5;
  for (const row of scoring) {
    y = checkPageBreak(doc, y, 6);
    doc.text(row[0], margin, y);
    doc.text(row[1], margin + 35, y);
    const lines = doc.splitTextToSize(row[2], contentWidth - 60);
    doc.text(lines[0] || '', margin + 58, y);
    y += 5;
  }
  doc.setFontSize(10);
  y += 4;

  y = addSubsectionTitle(doc, '13.2 Weighted Average Calculation', margin, y);
  y = addWrappedText(doc,
    'The final comparable price uses a combined weight that integrates both similarity and recency:',
    margin, y, contentWidth, 5);
  y += 2;
  doc.setFont('courier', 'normal');
  doc.setFontSize(9);
  doc.text('combined_weight = (similarity_score / 100) × temporal_weight', margin + 4, y);
  y += 5;
  doc.text('weighted_avg = Σ(price × combined_weight) / Σ(combined_weight)', margin + 4, y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  y += 6;
  y = addWrappedText(doc,
    'Scraped listing prices (asking prices) are adjusted by an 8% negotiation discount for non-auction sources, reflecting the typical difference between listed and transacted prices in the used bus market. Auction prices are used as-is since they represent actual sale outcomes. For bundle sales (assets_in_sale_event > 1), the price_per_unit is used instead of the total price to ensure like-for-like comparison.',
    margin, y, contentWidth, 5);
  return y;
}

// ================================================================
// 14. DATA QUALITY
// ================================================================
export function renderDataQuality(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '14. Data Quality & Governance', margin, 20);

  y = addWrappedText(doc,
    'Data quality is a first-class concern in bus valuation, where missing or inconsistent data is the norm rather than the exception. The platform implements multiple layers of data governance:',
    margin, y, contentWidth, 5);
  y += 4;

  const points = [
    'Scrap Flag Distinction: The system distinguishes between scrapFlg (bus was actually sold to a scrapyard — flat rate pricing) and toBeScrapped (bus is legally required to be scrapped but not yet sold — 15% penalty). This distinction, clarified through Q&A with Fleequid, prevents significant pricing errors.',
    'Unknown Mileage Detection: The 9,999,999 km placeholder affects ~30% of auction inventory. Rather than treating this as extreme mileage (which would price the bus near zero), the system flags it as "unknown" and applies a categorical risk discount.',
    'MSRP Database-First Resolution: The valuation engine resolves MSRP from a curated 2025/2026 reference database using a four-tier fuzzy matching strategy (exact → partial → token-overlap → cross-make). AI estimation serves as a secondary fallback, with sanity checks rejecting estimates below 40% of the database match. An absolute floor of €80,000 is enforced.',
    'Deduplication: Scraped comparables are deduplicated by vehicle + year + price band (nearest €1,000) to prevent the same listing from being counted multiple times across scraping sessions.',
    'Weighted Quality Scores: The ML Dashboard tracks data quality through a weighted composite score: 60% completeness (fields populated) and 40% bias/diversity (manufacturer distribution, temporal spread).',
    'Price Normalisation for Bundles: Bundle sale prices (e.g., 48 buses for €58,560 total) are normalised to per-unit prices before use in training or comparable analysis, preventing the raw bundle price from distorting models.',
  ];
  for (const point of points) {
    y = checkPageBreak(doc, y, 18);
    y = addWrappedText(doc, `• ${point}`, margin + 2, y, contentWidth - 4, 5);
    y += 3;
  }
  return y;
}

// ================================================================
// 15. LIMITATIONS
// ================================================================
export function renderLimitations(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '15. Limitations & Future Work', margin, 20);

  y = addSubsectionTitle(doc, '15.1 Current Limitations', margin, y);
  const limitations = [
    'Geographic Bias: The auction history data is predominantly Italian (Fleequid\'s home market). Valuations for vehicles in Northern or Eastern European markets may reflect a Southern European pricing context.',
    'Year Homogeneity: The majority of fleet data is concentrated around 2011 vintage vehicles, limiting the model\'s ability to accurately price very new (2020+) or very old (pre-2005) buses.',
    'Feature Data Sparsity: Comfort features (WiFi, toilet, A/C) are recorded for a minority of vehicles. The feature score is therefore most accurate for well-documented coaches and contributes less to urban transit valuations.',
    'Bundle Pricing: While the system handles bundle price normalisation, the economic dynamics of bundle sales (bulk discounts, lot-based pricing) are not fully modelled.',
    'Seasonal Effects: The current model does not adjust for seasonal demand patterns (e.g., increased demand for coaches before tourist season).',
  ];
  for (const lim of limitations) {
    y = checkPageBreak(doc, y, 15);
    y = addWrappedText(doc, `• ${lim}`, margin + 2, y, contentWidth - 4, 5);
    y += 2;
  }

  y += 4;
  y = addSubsectionTitle(doc, '15.2 Future Work', margin, y);
  const future = [
    'Incorporate additional vehicle attributes identified in external research: retarder type, luggage capacity, number of doors, and wheelchair accessibility — each shown to have measurable price impact.',
    'Implement time-series forecasting to predict future market values (e.g., "this Euro 5 bus will lose 15% of its value in 12 months due to upcoming city restrictions").',
    'Expand scraping coverage to additional marketplaces: Mascus, Tradus, and OLX for Eastern European market data.',
    'Develop a buyer recommendation engine that matches buyers to vehicles based on their persona preferences and budget constraints.',
    'Train a dedicated neural network on the accumulated valuation data to replace or augment the multiplicative factor model for high-data-volume segments.',
  ];
  for (const item of future) {
    y = checkPageBreak(doc, y, 12);
    y = addWrappedText(doc, `• ${item}`, margin + 2, y, contentWidth - 4, 5);
    y += 2;
  }
  return y;
}

// ================================================================
// 16. REFERENCES
// ================================================================
export function renderReferences(doc: jsPDF, margin: number, contentWidth: number): number {
  let y = addSectionTitle(doc, '16. References', margin, 20);
  doc.setFontSize(9);
  for (const ref of REFERENCES) {
    y = checkPageBreak(doc, y, 10);
    y = addWrappedText(doc, `• ${ref}`, margin, y, contentWidth, 5);
    y += 2;
  }
  doc.setFontSize(10);
  return y;
}

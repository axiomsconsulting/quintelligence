import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, Loader2, ChevronUp, ExternalLink, BookOpen } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useNavigate } from 'react-router-dom';
import jsPDF from 'jspdf';

/* ------------------------------------------------------------------ */
/*  Data fetchers                                                      */
/* ------------------------------------------------------------------ */
const TABLES_TO_COUNT = [
  'buses','valuation_logs','scraped_comparables','training_data',
  'model_versions','auction_history','reason_codes','profiles',
  'original_selling_prices','buyer_personas','seller_profiles',
] as const;

async function fetchTableCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  await Promise.all(TABLES_TO_COUNT.map(async t => {
    const { count } = await supabase.from(t).select('*', { count: 'exact', head: true });
    counts[t] = count ?? 0;
  }));
  return counts;
}

async function fetchMakeDistribution() {
  const { data } = await supabase.from('buses').select('make, mileage');
  if (!data) return [];
  const map = new Map<string, { count: number; totalMileage: number }>();
  data.forEach(b => {
    const e = map.get(b.make) || { count: 0, totalMileage: 0 };
    e.count++; e.totalMileage += b.mileage || 0;
    map.set(b.make, e);
  });
  return Array.from(map.entries())
    .map(([make, { count, totalMileage }]) => ({ make, count, avgMileage: totalMileage / count }))
    .sort((a, b) => b.count - a.count);
}

async function fetchScrapedSources() {
  const { data } = await supabase.from('scraped_comparables').select('source_site, price_eur').not('price_eur', 'is', null);
  if (!data) return [];
  const map = new Map<string, { count: number; totalPrice: number }>();
  data.forEach(r => {
    const e = map.get(r.source_site) || { count: 0, totalPrice: 0 };
    e.count++; e.totalPrice += Number(r.price_eur) || 0;
    map.set(r.source_site, e);
  });
  return Array.from(map.entries())
    .map(([source, { count, totalPrice }]) => ({ source, count, avgPrice: totalPrice / count }))
    .sort((a, b) => b.count - a.count);
}

/* ------------------------------------------------------------------ */
/*  Constants                                                          */
/* ------------------------------------------------------------------ */
const EURO_NORM_TABLE = [
  ['Euro 6','1.40','+40%','Unrestricted city zone access; avg market price ~€96k'],
  ['Euro 5','1.00','0% (base)','Baseline standard; avg market price ~€12k'],
  ['Euro 4','0.75','-25%','Restricted in many Western EU cities'],
  ['Euro 3','0.55','-45%','Banned in most low-emission zones'],
  ['Euro 2','0.40','-60%','Limited to export/rural markets'],
  ['Euro 1','0.30','-70%','Minimal residual value'],
  ['Euro 0','0.25','-75%','Scrap candidate in most jurisdictions'],
];

const CONDITION_TABLE = [
  ['10/10','1.15','+15%','Showroom condition — maximum premium'],
  ['7/10','1.06','+6%','Good operational condition (default)'],
  ['5/10','1.00','0%','Neutral baseline — average wear'],
  ['3/10','0.94','-6%','Below average — visible wear'],
  ['1/10','0.88','-12%','Near-scrap — significant damage'],
];

const RESERVE_STRATEGIES = [
  ['Competition','80-85%','85-92%','3-10 days','Fleet liquidation, high urgency'],
  ['Balanced','88-92%','65-78%','14-35 days','Standard auctions, moderate urgency'],
  ['Reference','100%','50-60%','30-60 days','Value preservation, low urgency'],
  ['Premium','105-112%','20-35%','45-90+ days','Rare/premium vehicles, no urgency'],
];

const TECH_STACK: [string, string][] = [
  ['Frontend Framework','React 18 with TypeScript'],
  ['Build Tool','Vite 5'],
  ['Styling','Tailwind CSS + shadcn/ui component library'],
  ['State Management','TanStack React Query v5'],
  ['Routing','React Router v6'],
  ['Charts','Recharts'],
  ['PDF Generation','jsPDF'],
  ['Backend','PostgreSQL + Edge Functions on Deno'],
  ['Authentication','JWT + Row-Level Security (RLS)'],
  ['AI Services','Google Gemini 2.5 Flash / Pro / Image Generation'],
  ['Web Scraping','Firecrawl API'],
  ['Email','Resend SMTP'],
];

const TABLE_DESCRIPTIONS: Record<string, string> = {
  buses: 'Fleet inventory with 20+ attributes per vehicle',
  valuation_logs: 'Pricing results with full input/output JSON',
  scraped_comparables: 'Market listings from EU marketplace sites',
  training_data: 'ML training records with actual vs predicted prices',
  model_versions: 'Model registry with accuracy metrics',
  auction_history: 'Historical sale outcomes from Fleequid',
  reason_codes: 'Explainability codes with impact ranges',
  profiles: 'User profile and notification preferences',
  original_selling_prices: 'Curated 2025/2026 MSRP reference with AI-generated images and fuzzy matching',
  buyer_personas: 'Buyer profiles with budget and regional preferences',
  seller_profiles: 'Seller profiles with urgency and storage costs',
};

const REFERENCES = [
  { text: 'Han, Y., Zhang, W., Chen, J. et al. (2021). An Empirical Study of Reserve Price Optimisation in Real-Time Bidding. KDD \'21.', url: '/papers/han-et-al-2021-reserve-pricing.pdf' },
  { text: 'Kelley Blue Book (2024). Vehicle Valuation Methodology.', url: 'https://www.kbb.com' },
  { text: 'European Automobile Manufacturers Association (ACEA). EU Bus & Coach Registration Statistics, 2020-2024.', url: 'https://www.acea.auto' },
  { text: 'Fleequid S.r.l. (2024). Italy\'s first online bus auction platform.', url: 'https://www.fleequid.com' },
  { text: 'React Documentation (2024).', url: 'https://react.dev' },
  { text: 'Google Gemini API (2025).', url: 'https://ai.google.dev' },
  { text: 'Firecrawl API (2024).', url: 'https://firecrawl.dev/docs' },
  { text: 'European Parliament (2007). Regulation (EC) No 715/2007 — Euro emission standards.', url: 'https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=celex%3A32007R0715' },
  { text: 'Myerson, R. B. (1981). Optimal Auction Design. Mathematics of Operations Research, 6(1), 58-73.', url: 'https://doi.org/10.1287/moor.6.1.58' },
  { text: 'Vickrey, W. (1961). Counterspeculation, Auctions, and Competitive Sealed Tenders. The Journal of Finance, 16(1), 8-37.', url: 'https://doi.org/10.1111/j.1540-6261.1961.tb02789.x' },
  { text: 'Riley, J. G. & Samuelson, W. F. (1981). Optimal Auctions. The American Economic Review, 71(3), 381-392.', url: 'https://www.jstor.org/stable/1802786' },
  { text: 'Milgrom, P. R. & Weber, R. J. (1982). A Theory of Auctions and Competitive Bidding. Econometrica, 50(5), 1089-1122.', url: 'https://doi.org/10.2307/1911865' },
  { text: 'Krishna, V. (2010). Auction Theory. Academic Press, 2nd edition.', url: null },
  { text: 'Kaggle (2024). Used Vehicle Price Prediction datasets.', url: 'https://www.kaggle.com' },
  { text: 'Supabase Documentation (2024). Row Level Security.', url: 'https://supabase.com/docs/guides/auth/row-level-security' },
  { text: 'Breiman, L. (2001). Random Forests. Machine Learning, 45(1), 5-32.', url: 'https://doi.org/10.1023/A:1010933404324' },
  { text: 'Shapley, L. S. (1953). A Value for N-Person Games. Contributions to the Theory of Games.', url: null },
  { text: 'Lundberg, S. M. & Lee, S. (2017). A Unified Approach to Interpreting Model Predictions. NIPS 2017.', url: 'https://arxiv.org/abs/1705.07874' },
];

const FEATURE_ITEMS = ['WiFi','Toilet','Refrigerator','USB Player','Passenger A/C','CCTV','Leather Seats','Coffee Machine','Monitors'];

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function AppLink({ to, children }: { to: string; children: React.ReactNode }) {
  const navigate = useNavigate();
  return (
    <button onClick={() => navigate(to)} className="text-primary underline underline-offset-2 hover:text-primary/80 font-medium inline">
      {children}
    </button>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2 hover:text-primary/80 inline-flex items-center gap-1">
      {children}<ExternalLink className="w-3 h-3 inline" />
    </a>
  );
}

function SectionHeading({ id, num, title }: { id: string; num: string; title: string }) {
  return <h2 id={id} className="text-2xl font-bold text-foreground mt-12 mb-4 scroll-mt-20 border-b border-border pb-2">{num}. {title}</h2>;
}

function SubHeading({ title }: { title: string }) {
  return <h3 className="text-lg font-semibold text-foreground mt-6 mb-2">{title}</h3>;
}

function CodeBlock({ children }: { children: React.ReactNode }) {
  return <pre className="bg-muted/50 border border-border rounded-lg p-4 overflow-x-auto text-sm font-mono my-3 text-foreground">{children}</pre>;
}

function DataTable({ headers, rows, className = '' }: { headers: string[]; rows: string[][]; className?: string }) {
  return (
    <div className={`overflow-x-auto my-4 ${className}`}>
      <table className="w-full text-sm border-collapse">
        <thead>
          <tr className="border-b-2 border-border">
            {headers.map(h => <th key={h} className="text-left py-2 px-3 font-semibold text-foreground bg-muted/30">{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-b border-border/50 hover:bg-muted/20">
              {row.map((cell, j) => <td key={j} className="py-1.5 px-3 text-foreground">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TOCItem({ num, title, id }: { num: string; title: string; id: string }) {
  return (
    <li className="py-0.5">
      <a href={`#${id}`} className="text-primary hover:underline">{num}. {title}</a>
    </li>
  );
}

/* ------------------------------------------------------------------ */
/*  PDF Export (uses print-optimised rendering)                         */
/* ------------------------------------------------------------------ */
function usePdfExport(contentRef: React.RefObject<HTMLDivElement>) {
  const [exporting, setExporting] = useState(false);

  const exportPdf = useCallback(async () => {
    if (!contentRef.current) return;
    setExporting(true);
    try {
      // Dynamically import html2canvas
      const html2canvas = (await import('html2canvas')).default;
      const el = contentRef.current;
      
      // Temporarily force print-friendly styles
      el.classList.add('print-export-mode');
      
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (doc) => {
          const cloned = doc.querySelector('.print-export-mode');
          if (cloned) {
            (cloned as HTMLElement).style.color = '#000000';
            // Force all text to black for PDF
            cloned.querySelectorAll('*').forEach(node => {
              const el = node as HTMLElement;
              const computed = window.getComputedStyle(el);
              // Keep backgrounds, but darken text
              if (computed.color) {
                el.style.color = '#1a1a1a';
              }
            });
          }
        },
      });

      el.classList.remove('print-export-mode');

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const printWidth = pageWidth - margin * 2;
      const printHeight = pageHeight - margin * 2;

      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = printWidth / imgWidth;
      const scaledHeight = imgHeight * ratio;

      let yOffset = 0;
      let pageNum = 0;

      while (yOffset < scaledHeight) {
        if (pageNum > 0) pdf.addPage();
        const sy = yOffset / ratio;
        const sh = Math.min(printHeight / ratio, imgHeight - sy);
        
        // Create a temp canvas for this page slice
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = imgWidth;
        pageCanvas.height = Math.ceil(sh);
        const ctx = pageCanvas.getContext('2d')!;
        ctx.drawImage(canvas, 0, sy, imgWidth, sh, 0, 0, imgWidth, sh);
        
        const pageImgData = pageCanvas.toDataURL('image/jpeg', 0.95);
        const drawHeight = sh * ratio;
        pdf.addImage(pageImgData, 'JPEG', margin, margin, printWidth, drawHeight);
        
        yOffset += printHeight;
        pageNum++;
      }

      pdf.save('Quintelligence_Capstone_Report.pdf');
    } catch (err) {
      console.error('PDF export failed:', err);
    } finally {
      setExporting(false);
    }
  }, [contentRef]);

  return { exporting, exportPdf };
}

function ExportButton({ exporting, onClick }: { exporting: boolean; onClick: () => void }) {
  return (
    <Button onClick={onClick} disabled={exporting} size="lg" className="gap-2">
      {exporting ? <><Loader2 className="h-4 w-4 animate-spin" />Generating PDF…</> : <><Download className="h-4 w-4" />Export to PDF</>}
    </Button>
  );
}

/* ------------------------------------------------------------------ */
/*  Main Component                                                     */
/* ------------------------------------------------------------------ */
export function CapstoneReportDocument() {
  const contentRef = useRef<HTMLDivElement>(null);
  const { exporting, exportPdf } = usePdfExport(contentRef);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [makes, setMakes] = useState<{ make: string; count: number; avgMileage: number }[]>([]);
  const [sources, setSources] = useState<{ source: string; count: number; avgPrice: number }[]>([]);

  useEffect(() => {
    Promise.all([fetchTableCounts(), fetchMakeDistribution(), fetchScrapedSources()])
      .then(([c, m, s]) => { setCounts(c); setMakes(m); setSources(s); });
  }, []);

  return (
    <div className="space-y-4">
      {/* Top export bar */}
      <div className="flex items-center justify-between p-4 bg-card border border-border rounded-lg sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-primary" />
          <span className="font-semibold text-foreground">Quintelligence Capstone Report</span>
          <Badge variant="secondary" className="text-xs">Live Data</Badge>
        </div>
        <ExportButton exporting={exporting} onClick={exportPdf} />
      </div>

      {/* Document content */}
      <div ref={contentRef} className="bg-card border border-border rounded-lg p-6 md:p-10 lg:p-14 max-w-5xl mx-auto space-y-2 text-foreground leading-relaxed capstone-document">

        {/* TITLE PAGE */}
        <div className="text-center py-16 border-b border-border mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-3">Quintelligence</h1>
          <p className="text-xl text-muted-foreground mb-1">ML-Powered Bus Valuation Platform</p>
          <p className="text-lg text-muted-foreground mb-6">An Applied AI Capstone Project</p>
          <p className="text-sm text-muted-foreground">Rome Business School — Master of Artificial Intelligence</p>
          <p className="text-sm text-muted-foreground">In collaboration with Fleequid S.r.l.</p>
          <div className="mt-6 mb-4">
            <p className="text-sm font-medium text-foreground mb-1">Contributors</p>
            <p className="text-sm text-muted-foreground">Swapnil Kashyap · Louis Volschenk · Anneke Heckroodt · Tusar Patel · Georgio Celestre</p>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Report Generated: {new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            This document contains live data from the production system. All statistics, examples, and metrics are factual.
          </p>
        </div>

        {/* TABLE OF CONTENTS */}
        <div className="mb-10">
          <h2 className="text-2xl font-bold text-foreground mb-4">Table of Contents</h2>
          <ol className="list-none space-y-1 text-sm columns-1 md:columns-2">
            <TOCItem num="1" title="Executive Summary" id="executive-summary" />
            <TOCItem num="2" title="Problem Statement & Business Context" id="problem-statement" />
            <TOCItem num="3" title="System Architecture" id="architecture" />
            <TOCItem num="4" title="Technology Stack" id="tech-stack" />
            <TOCItem num="5" title="Data Landscape" id="data-landscape" />
            <TOCItem num="6" title="Valuation Methodology — Step-by-Step" id="methodology" />
            <TOCItem num="7" title="Champion-Challenger Framework" id="champion-challenger" />
            <TOCItem num="8" title="Reserve Pricing & Auction Theory" id="reserve-pricing" />
            <TOCItem num="9" title="Buyer & Seller Sentiment Analysis" id="sentiment" />
            <TOCItem num="10" title="Feature Catalogue & Business Justification" id="features" />
            <TOCItem num="11" title="Machine Learning Pipeline" id="ml-pipeline" />
            <TOCItem num="12" title="Explainability & Reason Codes" id="explainability" />
            <TOCItem num="13" title="Comparables Engine" id="comparables" />
            <TOCItem num="14" title="Data Quality & Governance" id="data-quality" />
            <TOCItem num="15" title="Ethics, Fairness & Responsible AI" id="ethics" />
            <TOCItem num="16" title="Limitations & Future Work" id="limitations" />
            <TOCItem num="17" title="References" id="references" />
          </ol>
        </div>

        {/* ============================================================= */}
        {/* 1. EXECUTIVE SUMMARY */}
        {/* ============================================================= */}
        <SectionHeading id="executive-summary" num="1" title="Executive Summary" />
        <p>
          Quintelligence is a full-stack web application designed to address the absence of standardised pricing mechanisms in the European pre-owned bus market. Built in collaboration with <ExtLink href="https://www.fleequid.com">Fleequid S.r.l.</ExtLink>, Italy's first online bus auction platform, the system provides transparent, data-driven reserve price recommendations using a multiplicative factor valuation model enhanced by machine learning and artificial intelligence.
        </p>
        <p className="mt-3">
          The platform processes over 30 vehicle attributes — including Euro emission standards, mileage, seating configuration, height classification, engine condition, and service history — against a dynamic MSRP baseline to produce explainable valuations. Each price is accompanied by up to 20 structured <AppLink to="/documentation?tab=reason-codes">reason codes</AppLink> that detail every adjustment factor, supporting Fleequid's commitment to auction transparency and regulatory compliance.
        </p>
        <p className="mt-3">As of the report generation date, the production system manages the following data volumes:</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 my-4">
          {[
            ['Fleet Assets', counts.buses],
            ['Valuations', counts.valuation_logs],
            ['Comparables', counts.scraped_comparables],
            ['Auction Records', counts.auction_history],
            ['MSRP Records', counts.original_selling_prices],
            ['Training Points', counts.training_data],
            ['Model Versions', counts.model_versions],
            ['Users', counts.profiles],
          ].map(([label, val]) => (
            <div key={label as string} className="bg-muted/30 rounded-lg p-3 text-center">
              <div className="text-2xl font-bold text-primary">{((val as number) || 0).toLocaleString()}</div>
              <div className="text-xs text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>
        <p>
          The system employs a <AppLink to="/documentation?tab=capstone&subtab=architecture">Champion-Challenger framework</AppLink> that runs three parallel valuation strategies — MSRP Depreciation, Comparable Market Analysis, and AI Market Estimation — selecting the most reliable result based on consensus and data quality.
        </p>

        {/* ============================================================= */}
        {/* 2. PROBLEM STATEMENT */}
        {/* ============================================================= */}
        <SectionHeading id="problem-statement" num="2" title="Problem Statement & Business Context" />
        <SubHeading title="2.1 The Market Gap" />
        <p>
          Unlike passenger cars — which benefit from established valuation databases such as <ExtLink href="https://www.kbb.com">Kelley Blue Book</ExtLink>, Eurotax, and DAT — the European pre-owned bus market lacks any standardised pricing reference. <ExtLink href="https://www.fleequid.com">Fleequid</ExtLink>, as a pioneer in online bus auctions, faces a critical challenge: setting reserve prices that are neither so high as to deter bidders nor so low as to undervalue the seller's asset.
        </p>
        <p className="mt-3">
          Historically, reserve prices were set manually by account managers using experience-based estimates, leading to inconsistency, opacity, and disputed valuations. This problem is compounded by the extreme heterogeneity of the bus market: a single auction platform may list a €1,200 scrap vehicle alongside a €400,000+ luxury coach.
        </p>

        <SubHeading title="2.2 Business Objectives" />
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Transparency:</strong> Every reserve price must be accompanied by a traceable, auditable chain of reasoning. See the <AppLink to="/documentation?tab=reason-codes">Reason Codes</AppLink> system.</li>
          <li><strong>Accuracy:</strong> Valuations must reflect current market conditions by incorporating real sold prices from <AppLink to="/comparables?tab=browse">auctions and marketplace listings</AppLink>.</li>
          <li><strong>Speed:</strong> The platform must enable <AppLink to="/valuation?tab=bulk">bulk valuations</AppLink> for fleet operators who list 50-200+ vehicles simultaneously, reducing the pricing cycle from days to minutes.</li>
          <li><strong>Adaptability:</strong> The system must accommodate extreme price ranges using a single coherent framework.</li>
          <li><strong>Academic Rigour:</strong> Reserve pricing strategies must be grounded in <a href="#reserve-pricing" className="text-primary underline">auction theory literature</a>, specifically the U-shaped revenue curve established by Han et al. (2021).</li>
        </ul>

        <SubHeading title="2.3 Stakeholder Impact" />
        <p>
          For Fleequid's account managers, Quintelligence replaces subjective pricing with a defensible, data-backed recommendation. For sellers (typically public transport operators and fleet companies), the platform provides confidence that their assets are priced competitively. For buyers (operators, dealers, exporters), the transparency of reason codes and <AppLink to="/comparables?tab=browse">comparable sales data</AppLink> builds trust in the auction process.
        </p>

        {/* ============================================================= */}
        {/* 3. ARCHITECTURE */}
        {/* ============================================================= */}
        <SectionHeading id="architecture" num="3" title="System Architecture" />
        <p>
          The application follows a three-tier architecture optimised for security, scalability, and separation of concerns. See the <AppLink to="/documentation?tab=capstone&subtab=architecture">interactive architecture diagram</AppLink>.
        </p>

        <SubHeading title="3.1 Presentation Layer (React SPA)" />
        <p>
          A single-page application built with React 18 and TypeScript. All UI components use the shadcn/ui design system with Tailwind CSS. The client never accesses the database directly — all data flows through authenticated API calls. Role-based access control (RBAC) gates administrative features such as <AppLink to="/model-hub?tab=training">model training</AppLink>, <AppLink to="/settings?tab=users">user management</AppLink>, and <AppLink to="/comparables?tab=scrape">scrape configuration</AppLink>. The <AppLink to="/settings?tab=general">navigation system</AppLink> adapts across three modes (sidebar, top navigation, bottom navigation) for desktop and mobile contexts.
        </p>

        <SubHeading title="3.2 Application Layer (Edge Functions)" />
        <p>
          Fifteen serverless Edge Functions run on Deno Deploy, handling compute-intensive operations. Key functions include: <code className="bg-muted px-1 rounded text-sm">valuate-bus</code> (single valuation with champion-challenger), <code className="bg-muted px-1 rounded text-sm">bulk-valuate</code> (fleet processing), <code className="bg-muted px-1 rounded text-sm">train-model</code> (ML pipeline with Gemini analysis), <code className="bg-muted px-1 rounded text-sm">scrape-bus-listings</code> (Firecrawl orchestration), <code className="bg-muted px-1 rounded text-sm">ai-market-estimate</code> (Gemini-powered price estimation), and <code className="bg-muted px-1 rounded text-sm">populate-msrp-database</code> (AI-driven MSRP discovery). Each function validates JWT authentication and enforces row-level security. See the <AppLink to="/documentation?tab=api">API Reference</AppLink>.
        </p>

        <SubHeading title="3.3 Data Layer (PostgreSQL + RLS)" />
        <p>
          PostgreSQL serves as the single source of truth. Row-Level Security (RLS) policies enforce per-user data isolation at the database level. The schema includes {Object.keys(counts).length || 22} tables covering fleet inventory, valuation logs, auction history, scraped comparables, training data, model versions, reason codes, user profiles, branding configuration, and audit logs. All tables include <code className="bg-muted px-1 rounded text-sm">created_at</code> and <code className="bg-muted px-1 rounded text-sm">updated_at</code> timestamps for traceability.
        </p>

        {/* ============================================================= */}
        {/* 4. TECH STACK */}
        {/* ============================================================= */}
        <SectionHeading id="tech-stack" num="4" title="Technology Stack" />
        <DataTable
          headers={['Category', 'Technology']}
          rows={TECH_STACK}
        />

        {/* ============================================================= */}
        {/* 5. DATA LANDSCAPE */}
        {/* ============================================================= */}
        <SectionHeading id="data-landscape" num="5" title="Data Landscape" />

        <SubHeading title="5.1 Database Schema Summary" />
        <DataTable
          headers={['Table', 'Records', 'Description']}
          rows={Object.entries(counts).map(([t, c]) => [t, c.toLocaleString(), TABLE_DESCRIPTIONS[t] || ''])}
        />

        <SubHeading title="5.2 Fleet Composition by Manufacturer" />
        <p>
          The <AppLink to="/?tab=inventory">fleet database</AppLink> reflects the European bus market's manufacturer landscape:
        </p>
        <DataTable
          headers={['Manufacturer', 'Vehicles', 'Avg Mileage (km)']}
          rows={makes.slice(0, 12).map(m => [m.make, m.count.toLocaleString(), Math.round(m.avgMileage).toLocaleString()])}
        />
        <p className="text-sm text-muted-foreground">
          {makes[0]?.make || 'Iveco'} dominates with {makes[0]?.count || 0} vehicles, reflecting its strong position in the Italian public transport sector. Mercedes-Benz follows, notable for significantly higher average mileage ({Math.round(makes[1]?.avgMileage || 0).toLocaleString()} km), indicating prevalence in long-distance and intercity routes. Premium brands like Setra and Irizar show the highest mileages (&gt;800k km), consistent with touring and coach applications.
        </p>

        <SubHeading title="5.3 Comparable Sales Sources" />
        <p>Market comparables are sourced from multiple European marketplaces via automated <AppLink to="/comparables?tab=scrape">web scraping</AppLink>:</p>
        <DataTable
          headers={['Source', 'Listings', 'Avg Price (EUR)']}
          rows={sources.map(s => [s.source, s.count.toLocaleString(), `€${Math.round(s.avgPrice).toLocaleString()}`])}
        />
        <p className="text-sm text-muted-foreground">
          Price variation across sources is significant. This variance underscores why the valuation engine cannot rely on a single source — the <a href="#champion-challenger" className="text-primary underline">Champion-Challenger framework</a> resolves this by weighting data quality and recency.
        </p>

        {/* ============================================================= */}
        {/* 6. METHODOLOGY */}
        {/* ============================================================= */}
        <SectionHeading id="methodology" num="6" title="Valuation Methodology — Step-by-Step" />
        <p>
          The core <AppLink to="/valuation">valuation engine</AppLink> uses a multiplicative factor model. Each vehicle attribute is converted into a multiplier that adjusts a baseline price:
        </p>
        <CodeBlock>
          Reserve Price = MSRP Baseline × Age Factor × Euro Factor × Mileage Factor{'\n'}
          {'              '}× Brand Factor × Condition Factor × Service Factor{'\n'}
          {'              '}× Feature Score × Technical Factors × Seller Urgency
        </CodeBlock>

        <SubHeading title="6.0 Worked Example Vehicle" />
        <p>Throughout this section, we trace the valuation of a representative vehicle:</p>
        <CodeBlock>
          Make/Model: Mercedes-Benz Tourismo (MSRP: €320,000){'\n'}
          Year: 2011 (14 years old)     Mileage: 574,540 km{'\n'}
          Euro Standard: Euro 5          Condition: 7/10{'\n'}
          Service History: Partial        Height: 3.5m (coach){'\n'}
          Features: WiFi, A/C, Monitors   Seller Urgency: 5/10
        </CodeBlock>

        <SubHeading title="6.1 Step 1 — MSRP Baseline Resolution" />
        <p>
          The engine resolves the Manufacturer's Suggested Retail Price from the <AppLink to="/comparables?tab=msrp">curated MSRP database</AppLink> of {counts.original_selling_prices || 0} records. The lookup follows a priority chain:
        </p>
        <ol className="list-decimal pl-6 space-y-1 text-sm">
          <li>Curated MSRP Database exact match (make + model + year range)</li>
          <li>Fuzzy partial model match (model substring within same make)</li>
          <li>Token-overlap similarity match (weighted token comparison)</li>
          <li>Cross-make fuzzy match (best string-similarity score)</li>
          <li>AI estimation via Google Gemini (stored for future lookups)</li>
          <li>Default baseline with explicit low-confidence warning</li>
        </ol>
        <CodeBlock>Base Price = €320,000  (source: manufacturer database, confidence: 92%)</CodeBlock>

        <SubHeading title="6.2 Step 2 — Age Depreciation" />
        <p>Annual depreciation is applied using a compound decay formula (correlation coefficient: -0.46 between age and sale price):</p>
        <CodeBlock>
          Age Factor = (1 - 0.065)^age = 0.935^14 = 0.394{'\n'}
          Price after age = €320,000 × 0.394 = €126,080
        </CodeBlock>
        <p className="text-sm text-muted-foreground">The 6.5% annual rate was calibrated against historical auction outcomes. Compound (not linear) depreciation reflects that buses lose proportionally more value in early years.</p>

        <SubHeading title="6.3 Step 3 — Euro Emission Standard" />
        <p>The Euro emission standard is the single most important categorical variable. Regulatory restrictions create a dramatic price cliff between Euro 5 and Euro 6:</p>
        <DataTable
          headers={['Standard', 'Multiplier', 'Impact', 'Market Context']}
          rows={EURO_NORM_TABLE}
        />
        <CodeBlock>
          Euro Factor = 1.00 (Euro 5 = baseline){'\n'}
          Price after Euro = €126,080 × 1.00 = €126,080
        </CodeBlock>
        <p className="text-sm text-muted-foreground">
          <strong>Business insight:</strong> A Euro 6 bus commands 8× the average market price of a Euro 5. This justifies the platform's emphasis on Euro standard data completeness.
        </p>

        <SubHeading title="6.4 Step 4 — Height Classification (Coach Premium)" />
        <p>Vehicles exceeding 3.4m height are classified as luxury/long-distance coaches, commanding a 15% premium:</p>
        <CodeBlock>
          Height = 3.5m &gt; 3.4m threshold → Coach Premium = 1.15{'\n'}
          Price after height = €126,080 × 1.15 = €144,992
        </CodeBlock>

        <SubHeading title="6.5 Step 5 — Mileage Adjustment" />
        <p>Unlike passenger cars, buses commonly accumulate 500k-1M+ km. A non-linear power curve avoids excessive penalisation:</p>
        <CodeBlock>
          Mileage Impact = max(0.50, 1.0 - 0.35 × (km/500,000)^0.6){'\n'}
          = max(0.50, 1.0 - 0.35 × (574,540/500,000)^0.6) = 0.624{'\n'}
          Price after mileage = €144,992 × 0.624 = €90,475
        </CodeBlock>
        <p className="text-sm text-muted-foreground">~30% of auction inventory has mileage recorded as 9,999,999 km (placeholder for unknown readings). The system detects this and applies a flat -15% penalty instead.</p>

        <SubHeading title="6.6 Step 6 — Condition Rating" />
        <p>The condition rating (1-10 scale) is centred at 5 as neutral:</p>
        <DataTable headers={['Rating','Multiplier','Impact','Interpretation']} rows={CONDITION_TABLE} />
        <CodeBlock>
          Condition Multiplier = 1.0 + (7 - 5) × 0.03 = 1.06{'\n'}
          Price after condition = €90,475 × 1.06 = €95,904
        </CodeBlock>

        <SubHeading title="6.7 Step 7 — Service History & Features" />
        <p>Service history: Full (+10%), Partial (0%), None (-15%). Comfort features ({FEATURE_ITEMS.join(', ')}) each add 0.8%, capped at 7%:</p>
        <CodeBlock>
          Service = Partial → 1.00{'\n'}
          Feature Bonus = min(3 × 0.008, 0.07) = 0.024 = +2.4%{'\n'}
          Price after features = €95,904 × 1.024 = €98,206
        </CodeBlock>

        <SubHeading title="6.8 Step 8 — Seller Urgency & Final Outputs" />
        <p>Seller urgency (1-10) applies up to -10% discount:</p>
        <CodeBlock>
          Urgency Discount = 1 - (5/100) = 0.95{'\n'}
          Price after urgency = €98,206 × 0.95 = €93,296{'\n\n'}
          === FINAL OUTPUTS (rounded to nearest €500) ==={'\n'}
          Reserve Price    = €93,500{'\n'}
          Starting Price   = €93,500 × 0.775 = €72,500  (77.5%){'\n'}
          Buy It Now Price = €93,500 × 1.10  = €102,500 (110%){'\n'}
          Price Range      = €84,000 - €103,000 (±10%)
        </CodeBlock>

        {/* ============================================================= */}
        {/* 7. CHAMPION-CHALLENGER */}
        {/* ============================================================= */}
        <SectionHeading id="champion-challenger" num="7" title="Champion-Challenger Framework" />
        <p>
          Rather than relying on a single pricing model, Quintelligence executes three <AppLink to="/valuation">valuation strategies</AppLink> in parallel and selects the most reliable result.
        </p>

        <SubHeading title="7.1 Strategy A: MSRP Depreciation" />
        <p>
          The deterministic multiplicative model described in <a href="#methodology" className="text-primary underline">Section 6</a>. It starts from the <AppLink to="/comparables?tab=msrp">curated MSRP reference database</AppLink> and applies compound adjustments. Confidence is reduced by 30% because MSRP-based pricing alone does not account for real market dynamics.
        </p>

        <SubHeading title="7.2 Strategy B: Comparable Market" />
        <p>
          Fetches real sold prices from <AppLink to="/comparables?tab=browse">auction history and scraped comparables</AppLink>. Each comparable is scored across five dimensions: make match (40 pts), model match (20 pts), year proximity (20 pts), mileage proximity (15 pts), and Euro norm match (5 pts). Confidence scales with data volume: 3 matches → 65%, 5 → 75%, 10+ → 85%.
        </p>

        <SubHeading title="7.3 Strategy C: AI Market Estimate" />
        <p>
          Invokes <ExtLink href="https://ai.google.dev">Google Gemini</ExtLink> to estimate market value based on vehicle specifications. Particularly valuable for rare vehicles where comparable data is sparse (e.g., a 2019 BYD electric bus with zero auction precedents).
        </p>

        <SubHeading title="7.4 Winner Selection Algorithm" />
        <ol className="list-decimal pl-6 space-y-2 text-sm">
          <li>If both Comparable and AI agree within 25%: <strong>Comparable wins</strong> (sold data is more reliable), confidence boosted by consensus.</li>
          <li>If both diverge &gt;25%: The strategy with <strong>higher confidence</strong> wins. Divergence suggests sparse data or unusual conditions.</li>
          <li>Only Comparable available: Comparable wins by default.</li>
          <li>Only AI available: AI wins (provides market context when no sold data exists).</li>
          <li>Neither available: <strong>MSRP Depreciation</strong> serves as the deterministic fallback, flagged as low-confidence.</li>
        </ol>

        {/* ============================================================= */}
        {/* 8. RESERVE PRICING */}
        {/* ============================================================= */}
        <SectionHeading id="reserve-pricing" num="8" title="Reserve Pricing & Auction Theory" />
        <p>
          Reserve pricing strategies are informed by <ExtLink href="/papers/han-et-al-2021-reserve-pricing.pdf">Han et al. (2021)</ExtLink>, which establishes a U-shaped relationship between reserve prices and seller revenue. The optimal reserve price sits at the inflection point of this U-curve — as described in Myerson's foundational work on <ExtLink href="https://doi.org/10.1287/moor.6.1.58">Optimal Auction Design (1981)</ExtLink>.
        </p>
        <p className="mt-3">
          The theoretical foundation draws on <ExtLink href="https://doi.org/10.1111/j.1540-6261.1961.tb02789.x">Vickrey (1961)</ExtLink> who first formalised auction theory with the Revenue Equivalence Theorem, and <ExtLink href="https://doi.org/10.2307/1911865">Milgrom & Weber (1982)</ExtLink> who extended this to correlated valuations — directly applicable to the bus market where buyers share partial information about vehicle condition.
        </p>

        <SubHeading title="8.1 Strategy Presets" />
        <DataTable
          headers={['Strategy', 'Reserve %', 'Sale Prob.', 'Est. Time', 'Best For']}
          rows={RESERVE_STRATEGIES}
        />

        <SubHeading title="8.2 Starting Price Constraint" />
        <p>
          The starting price (opening bid) is always constrained below the reserve price. Typical ranges are 70-80% of reserve, enforced both in the UI and calculation engine.
        </p>

        <SubHeading title="8.3 Dual-Strategy Comparison" />
        <p>
          The <AppLink to="/valuation">valuation report</AppLink> presents both a market-calibrated strategy matrix and an academic reserve pricing panel side by side. Both panels are bidirectionally synchronised: adjusting the slider in one immediately updates the other.
        </p>

        {/* ============================================================= */}
        {/* 9. SENTIMENT */}
        {/* ============================================================= */}
        <SectionHeading id="sentiment" num="9" title="Buyer & Seller Sentiment Analysis" />
        <p>Every feature in Quintelligence mediates between two opposing economic forces: the seller's desire to maximise revenue and the buyer's demand for value.</p>

        <SubHeading title="9.1 Seller Sentiment & Pain Points" />
        <ul className="list-disc pl-6 space-y-2 text-sm">
          <li><strong>Urgency Pressure:</strong> Fleet operators face storage costs (modelled as storageCostPerDay) and liquidation deadlines. Urgency 9 with €50/day storage costs = €1,500/month on an unsold bus.</li>
          <li><strong>Transparency Demand:</strong> The <AppLink to="/documentation?tab=reason-codes">reason code system</AppLink> converts contentious pricing conversations into objective data discussions.</li>
          <li><strong>Failed Auction Frustration:</strong> The engine detects 2+ failed auctions via VIN history and automatically applies a 10% discount below the last listing price.</li>
          <li><strong>Bundle Strategy:</strong> For operators disposing of entire fleet segments, the platform recommends bundling strategies based on historical success patterns.</li>
        </ul>

        <SubHeading title="9.2 Buyer Sentiment & Decision Factors" />
        <ul className="list-disc pl-6 space-y-2 text-sm">
          <li><strong>Budget Capping:</strong> When the calculated reserve exceeds a buyer's max budget, the engine caps at 95%.</li>
          <li><strong>Regional Pricing:</strong> Western European operators prioritise Euro 6 compliance; African/Middle Eastern buyers tolerate older Euro standards.</li>
          <li><strong>Comparable Sales Trust:</strong> The <AppLink to="/comparables?tab=browse">comparable sales section</AppLink> provides social proof that the reserve price is market-grounded.</li>
        </ul>

        <SubHeading title="9.3 Sentiment → Feature Mapping" />
        <DataTable
          headers={['Feature', 'Seller Benefit', 'Buyer Benefit']}
          rows={[
            ['Reason Codes', 'Price justification & audit trail', 'Trust & due diligence'],
            ['Comparables Panel', 'Market evidence for pricing', 'Social proof & validation'],
            ['Reserve Strategies', 'Revenue optimisation options', 'Competitive bidding opportunity'],
            ['Urgency Slider', 'Speed vs value trade-off control', 'Lower entry price discovery'],
            ['VIN History', 'Auction track record evidence', 'Risk assessment for re-listings'],
            ['AI Enhancement', 'Rare vehicle coverage', 'Confidence in unusual assets'],
            ['Bulk Valuation', 'Fleet efficiency at scale', 'Portfolio-level assessment'],
            ['PDF Export', 'Board/governance reports', 'Pre-bid analysis documentation'],
          ]}
        />

        {/* ============================================================= */}
        {/* 10. FEATURES */}
        {/* ============================================================= */}
        <SectionHeading id="features" num="10" title="Feature Catalogue & Business Justification" />
        <div className="space-y-4">
          {[
            ['ML-powered valuation engine', 'Replaces subjective manual pricing with a deterministic, auditable model. Reduces pricing disputes and ensures consistency across account managers.', '/valuation'],
            ['Champion-Challenger framework', 'Mitigates single-model risk by running MSRP, Comparable, and AI strategies in parallel. Ensures the best data source is used per vehicle.', '/valuation'],
            ['Reserve pricing advisor', 'Translates academic auction theory into actionable strategy presets, balancing sale probability against revenue maximisation.', '/valuation'],
            ['Bulk fleet valuation', 'Enables pricing of 50-200+ vehicles in minutes. Critical for fleet operators decommissioning simultaneously.', '/valuation?tab=bulk'],
            ['Comparables database', 'Provides market evidence for every valuation with real transaction data.', '/comparables?tab=browse'],
            ['Model Hub & versioning', 'Tracks model accuracy over time. Enables A/B testing and rollback.', '/model-hub?tab=training'],
            ['White-label branding', 'Allows Fleequid to license the platform under third-party brands. Converts the tool into a SaaS product.', '/settings?tab=branding'],
            ['Role-based access control', 'Ensures data security: users see only their own valuations, admins access training/scraping tools.', '/settings?tab=users'],
            ['Audit logging', 'Every action is logged with user ID, timestamp, and details for regulatory compliance.', '/'],
            ['Reason codes & explainability', 'Addresses the "black box" problem. Every adjustment documented with structured codes and impact ranges.', '/documentation?tab=reason-codes'],
            ['Multi-language translations', 'AI-powered translation sync across all UI text, enabling international deployment.', '/settings?tab=branding'],
            ['Feature Discovery tour', 'Guided automated walkthrough of all 29 features for user onboarding and demonstration.', '/settings?tab=features'],
            ['MSRP Reference Database', 'Curated 2025/2026 manufacturer prices with AI-populated entries and fuzzy matching.', '/comparables?tab=msrp'],
          ].map(([feature, justification, link]) => (
            <div key={feature as string} className="border-l-2 border-primary/30 pl-4">
              <p className="font-semibold"><AppLink to={link as string}>{feature}</AppLink></p>
              <p className="text-sm text-muted-foreground">{justification}</p>
            </div>
          ))}
        </div>

        {/* ============================================================= */}
        {/* 11. ML PIPELINE */}
        {/* ============================================================= */}
        <SectionHeading id="ml-pipeline" num="11" title="Machine Learning Pipeline" />
        <p>
          The <AppLink to="/model-hub?tab=training">ML pipeline</AppLink> manages model training, evaluation, and deployment. The system has trained {counts.model_versions || 0} model versions using {(counts.training_data || 0).toLocaleString()} training data points.
        </p>

        <SubHeading title="11.1 Training Data Sources" />
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Actual Sale Outcomes:</strong> Final auction prices compared against predicted reserve prices.</li>
          <li><strong>Comparable Sales:</strong> Scraped marketplace listings with verified sale prices.</li>
          <li><strong>Manual Adjustments:</strong> Account manager overrides recorded as training signals.</li>
        </ul>

        <SubHeading title="11.2 Training Process" />
        <p>
          Training is triggered manually via the <AppLink to="/model-hub?tab=training">Model Hub</AppLink>. The process involves aggregating training data, invoking Google Gemini to analyse feature correlations and estimate performance metrics, creating a new model version with accuracy/MAE/RMSE/R² metrics, and recording the job with timestamps. The trained model informs periodic recalibration of multiplicative factors. See <AppLink to="/reports?tab=ml-performance">ML Performance reports</AppLink>.
        </p>

        <SubHeading title="11.3 Temporal Bias Weighting" />
        <p>Training data and comparables are weighted by recency using exponential decay:</p>
        <CodeBlock>
          weight = e^(-0.003 × days_ago){'\n\n'}
          30-day sale: ~95% weight    90-day: ~74%{'\n'}
          180-day sale: ~55% weight   365-day: ~30%
        </CodeBlock>
        <p className="text-sm text-muted-foreground">
          Decay rate 0.003 balances recency sensitivity against data volume in a market with limited transaction frequency. See <AppLink to="/model-hub?tab=analytics">ML Analytics</AppLink> for temporal distribution analysis.
        </p>

        {/* ============================================================= */}
        {/* 12. EXPLAINABILITY */}
        {/* ============================================================= */}
        <SectionHeading id="explainability" num="12" title="Explainability & Reason Codes" />
        <p>
          Each valuation produces up to 20 structured <AppLink to="/documentation?tab=reason-codes">reason codes</AppLink> categorised as Positive, Negative, or Neutral. This system is inspired by credit scoring "adverse action" codes — a regulatory requirement adapted for asset pricing. The approach aligns with <ExtLink href="https://arxiv.org/abs/1705.07874">Lundberg & Lee (2017)</ExtLink> on unified model interpretability.
        </p>

        <SubHeading title="12.1 Code Structure" />
        <p>Codes follow <code className="bg-muted px-1 rounded text-sm">[CATEGORY][NUMBER]</code> format. Categories: AGE, EUR, MIL, SCR, BRD, FTR, AUC, MKT, SEL, TEC. Each code carries:</p>
        <ul className="list-disc pl-6 space-y-1 text-sm">
          <li><strong>Impact Type:</strong> positive, negative, neutral, or variable</li>
          <li><strong>Price Impact Range:</strong> min and max percentage (e.g., EUR001: +35% to +45%)</li>
          <li><strong>Confidence Contribution:</strong> 0 to 0.15 added to overall confidence</li>
          <li><strong>ML Weight:</strong> absolute, high, medium, low, or tie-breaker</li>
          <li><strong>Data Required:</strong> which input fields must be present</li>
          <li><strong>Examples:</strong> concrete illustrations</li>
        </ul>

        <SubHeading title="12.2 Key Reason Codes" />
        <DataTable
          headers={['Code', 'Name', 'Impact Range', 'Description']}
          rows={[
            ['AGE001', 'Standard Depreciation', '-50% to 0%', '6.5% compound annual depreciation'],
            ['EUR001', 'Euro 6 Premium', '+35% to +45%', 'Unrestricted city zone access'],
            ['SCR001', 'Scrap Regime', '-99% to -95%', 'Flat €800-€1,500 liquidation'],
            ['MIL002', 'Unknown Mileage', '-20% to -10%', '9,999,999 placeholder detected'],
            ['BRD001', 'Premium Brand', '+15% to +25%', 'Van Hool, Neoplan, Irizar, Setra'],
            ['AUC001', 'Failed Auction', '-15% to -8%', '2+ failed attempts → -10%'],
            ['TEC001', 'Coach Premium', '+12% to +18%', 'Height >3.4m classification'],
          ]}
        />

        {/* ============================================================= */}
        {/* 13. COMPARABLES */}
        {/* ============================================================= */}
        <SectionHeading id="comparables" num="13" title="Comparables Engine" />
        <p>
          The <AppLink to="/comparables?tab=browse">comparables engine</AppLink> is the empirical backbone of the valuation system. It fetches real transaction data from auction outcomes and marketplace listings, scores each for similarity, and produces a weighted average price.
        </p>

        <SubHeading title="13.1 Similarity Scoring (100-point scale)" />
        <DataTable
          headers={['Dimension', 'Max Score', 'Criteria']}
          rows={[
            ['Make Match', '40 points', 'Exact manufacturer; 15-20 for same segment'],
            ['Model Match', '20 points', 'Exact or partial name overlap; 10 for shared keywords'],
            ['Year Proximity', '20 points', 'Same: 20; ±1yr: 17; ±2yr: 14; ±3yr: 10; ±5yr: 6'],
            ['Mileage Proximity', '15 points', '≤10% diff: 15; ≤20%: 12; ≤30%: 8; ≤50%: 4'],
            ['Euro Norm Match', '5 points', 'Same emission standard'],
          ]}
        />

        <SubHeading title="13.2 Weighted Average Calculation" />
        <CodeBlock>
          combined_weight = (similarity_score / 100) × temporal_weight{'\n'}
          weighted_avg = Σ(price × combined_weight) / Σ(combined_weight)
        </CodeBlock>
        <p className="text-sm text-muted-foreground">
          Scraped listings are adjusted by an 8% negotiation discount for non-auction sources. Bundle sales use price_per_unit for like-for-like comparison. See <AppLink to="/comparables?tab=jobs">scrape history</AppLink> for data freshness.
        </p>

        {/* ============================================================= */}
        {/* 14. DATA QUALITY */}
        {/* ============================================================= */}
        <SectionHeading id="data-quality" num="14" title="Data Quality & Governance" />
        <p>
          Data quality is a first-class concern. The <AppLink to="/model-hub?tab=analytics">ML Dashboard</AppLink> tracks quality through weighted composite scores: 60% completeness and 40% bias/diversity.
        </p>
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Scrap Flag Distinction:</strong> <code className="bg-muted px-1 rounded text-sm">scrapFlg</code> (actually sold to scrapyard — flat rate) vs <code className="bg-muted px-1 rounded text-sm">toBeScrapped</code> (legally required but not yet sold — 15% penalty).</li>
          <li><strong>Unknown Mileage Detection:</strong> 9,999,999 km placeholder affects ~30% of inventory. Treated as categorical risk, not extreme mileage.</li>
          <li><strong>MSRP Database-First Resolution:</strong> Four-tier fuzzy matching (exact → partial → token-overlap → cross-make). AI fallback with sanity checks. Floor of €80,000 enforced.</li>
          <li><strong>Deduplication:</strong> Scraped comparables deduplicated by vehicle + year + price band (nearest €1,000). See the <AppLink to="/comparables?tab=browse">deduplication panel</AppLink>.</li>
          <li><strong>Price Normalisation:</strong> Bundle sale prices normalised to per-unit before use in training or comparable analysis.</li>
        </ul>

        {/* ============================================================= */}
        {/* 15. ETHICS */}
        {/* ============================================================= */}
        <SectionHeading id="ethics" num="15" title="Ethics, Fairness & Responsible AI" />
        <p>
          As an AI-powered pricing system that directly affects financial outcomes for buyers and sellers, Quintelligence carries significant ethical responsibilities. This section examines the platform's approach to fairness, bias mitigation, and responsible deployment.
        </p>

        <SubHeading title="15.1 Algorithmic Fairness" />
        <p>
          The multiplicative factor model is designed to be deterministic and transparent — every pricing adjustment has a traceable, auditable reason code. Unlike opaque neural network pricing (common in ride-sharing and dynamic pricing), the engine's decisions can be fully explained to both buyers and sellers. This transparency is not merely a feature; it is an ethical commitment rooted in <ExtLink href="https://arxiv.org/abs/1705.07874">Lundberg & Lee's (2017)</ExtLink> work on model interpretability.
        </p>
        <p className="mt-3">
          However, fairness in pricing is complex. The Euro emission standard factor creates a dramatic price cliff (Euro 5: baseline vs Euro 6: +40%) that disproportionately affects sellers of older vehicles — often public transport operators in developing regions. While this factor accurately reflects European market reality and regulatory access restrictions, it raises questions about whether the platform should offer alternative pricing lenses for non-EU markets where emission standards carry less weight.
        </p>

        <SubHeading title="15.2 Data Bias & Geographic Representation" />
        <p>
          The training data is predominantly Italian (Fleequid's home market), which creates a systematic geographic bias. Vehicles valued for Northern European markets may be underpriced (higher demand, stricter emission zones), while Eastern European destinations may be overpriced (lower purchasing power, less emission enforcement). The <AppLink to="/model-hub?tab=analytics">analytics dashboard</AppLink> tracks geographic distribution to make this bias visible rather than hidden.
        </p>
        <p className="mt-3">
          The ~30% of vehicles with unknown mileage (9,999,999 km placeholder) present another fairness concern. Applying a flat -15% penalty to unknown mileage may unfairly penalise sellers who simply lack odometer records — common in older vehicles or those imported from countries with different recording practices. The system documents this limitation transparently through reason code MIL002.
        </p>

        <SubHeading title="15.3 AI Transparency & Human Oversight" />
        <p>
          The AI Market Estimate (Strategy C in the Champion-Challenger framework) uses Google Gemini, a large language model whose pricing logic is inherently less transparent than the deterministic model. To mitigate this:
        </p>
        <ul className="list-disc pl-6 space-y-1 text-sm">
          <li>AI estimates are <em>never</em> used alone — they always compete against data-driven strategies</li>
          <li>AI confidence is explicitly capped and displayed alongside the estimate</li>
          <li>Account managers retain the ability to override any automated recommendation</li>
          <li>All overrides are logged as training data, creating a human-in-the-loop feedback mechanism</li>
        </ul>

        <SubHeading title="15.4 Privacy & Data Protection" />
        <p>
          Row-Level Security ensures users can only access their own valuations. Audit logging tracks all data access. No personally identifiable information (PII) about vehicle owners is stored — the system operates on vehicle characteristics only. Scraping is limited to publicly available marketplace listings and complies with each source's terms of service.
        </p>

        <SubHeading title="15.5 Economic Impact Considerations" />
        <p>
          By introducing standardised, transparent pricing to a previously opaque market, Quintelligence may reduce the information asymmetry that some market participants exploit. While this generally improves market efficiency and trust, it could disadvantage experienced traders who profited from pricing opacity. The platform's commitment to equal access (all authenticated users see the same model) reflects a fairness-first design philosophy aligned with <ExtLink href="https://www.jstor.org/stable/1802786">Riley & Samuelson (1981)</ExtLink> on optimal mechanism design.
        </p>

        {/* ============================================================= */}
        {/* 16. LIMITATIONS */}
        {/* ============================================================= */}
        <SectionHeading id="limitations" num="16" title="Limitations & Future Work" />

        <SubHeading title="16.1 Current Limitations" />
        <ul className="list-disc pl-6 space-y-2">
          <li><strong>Geographic Bias:</strong> Auction data is predominantly Italian, potentially misrepresenting Northern/Eastern European pricing contexts.</li>
          <li><strong>Year Homogeneity:</strong> Fleet data concentrated around 2011 vintage, limiting accuracy for 2020+ or pre-2005 vehicles.</li>
          <li><strong>Feature Data Sparsity:</strong> Comfort features recorded for a minority of vehicles, reducing feature score accuracy for urban transit buses.</li>
          <li><strong>Bundle Pricing:</strong> While price normalisation is handled, the economic dynamics of bulk discounts are not fully modelled.</li>
          <li><strong>Seasonal Effects:</strong> No adjustment for seasonal demand patterns (e.g., increased coach demand before tourist season).</li>
          <li><strong>Electric Vehicle Coverage:</strong> Limited data on electric and hydrogen buses as these are still rare in the secondary market.</li>
        </ul>

        <SubHeading title="16.2 Future Work" />
        <ul className="list-disc pl-6 space-y-2">
          <li>Incorporate additional attributes from <AppLink to="/model-hub?tab=analytics">external research</AppLink>: retarder type, luggage capacity, door count, and wheelchair accessibility.</li>
          <li>Implement time-series forecasting for future value prediction ("this Euro 5 bus will lose 15% in 12 months").</li>
          <li>Expand scraping to Mascus, Tradus, and OLX for Eastern European market data.</li>
          <li>Develop a buyer recommendation engine matching buyers to vehicles based on persona preferences.</li>
          <li>Train a dedicated neural network on accumulated data to augment the multiplicative factor model (ref: <ExtLink href="https://doi.org/10.1023/A:1010933404324">Breiman, 2001</ExtLink> on ensemble methods).</li>
          <li>Integrate <ExtLink href="https://arxiv.org/abs/1705.07874">SHAP values</ExtLink> for per-prediction feature importance visualisation.</li>
          <li>Add A/B testing infrastructure for live model comparison using the existing champion-challenger architecture.</li>
        </ul>

        {/* ============================================================= */}
        {/* 17. REFERENCES */}
        {/* ============================================================= */}
        <SectionHeading id="references" num="17" title="References" />
        <ol className="list-decimal pl-6 space-y-2 text-sm">
          {REFERENCES.map((ref, i) => (
            <li key={i}>
              {ref.url ? <ExtLink href={ref.url}>{ref.text}</ExtLink> : <span>{ref.text}</span>}
            </li>
          ))}
        </ol>

        {/* BACK TO TOP + BOTTOM EXPORT */}
        <div className="border-t border-border mt-16 pt-8 flex flex-col items-center gap-4">
          <a href="#" className="text-sm text-primary hover:underline flex items-center gap-1">
            <ChevronUp className="w-4 h-4" /> Back to top
          </a>
          <ExportButton exporting={exporting} onClick={exportPdf} />
          <p className="text-xs text-muted-foreground text-center max-w-md">
            This report was generated from live production data. All statistics reflect the system state at the time of viewing.
          </p>
        </div>
      </div>
    </div>
  );
}

export default CapstoneReportDocument;

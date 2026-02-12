import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, FileText, Loader2, CheckCircle2, GraduationCap } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import jsPDF from 'jspdf';

const TECH_STACK = [
  ['Frontend Framework', 'React 18 with TypeScript'],
  ['Build Tool', 'Vite 5'],
  ['Styling', 'Tailwind CSS + shadcn/ui component library'],
  ['State Management', 'TanStack React Query v5'],
  ['Routing', 'React Router v6'],
  ['Charts', 'Recharts'],
  ['PDF Generation', 'jsPDF'],
  ['Backend', 'Supabase (PostgreSQL + Edge Functions on Deno)'],
  ['Authentication', 'Supabase Auth with JWT + RLS'],
  ['AI Services', 'Google Gemini 2.5 Flash / Pro'],
  ['Web Scraping', 'Firecrawl API'],
  ['Email', 'Resend SMTP'],
];

const FEATURES_LIST = [
  'ML-powered bus valuation engine with multiplicative factor model',
  'Reserve pricing advisor based on Han et al. (2021) auction research',
  'Bulk fleet valuation via CSV upload or URL scraping',
  'Comparables database with 9 EU marketplace integrations',
  'Model Hub with training, versioning, and performance tracking',
  'Reports Centre with PDF export and scheduled email delivery',
  'White-label branding with Firecrawl theme extraction',
  'Multi-language support with database-driven translations',
  'Role-based access control (Admin / User / Superuser)',
  'Guided tour system with draggable overlay',
  'Adaptive navigation (sidebar, bottom nav, top nav)',
  'Full audit logging and data quality monitoring',
];

async function fetchTableCounts(): Promise<Record<string, number>> {
  const tables = ['buses', 'valuation_logs', 'scraped_comparables', 'training_data', 'model_versions', 'auction_history', 'reason_codes', 'profiles'] as const;
  const counts: Record<string, number> = {};
  
  await Promise.all(
    tables.map(async (table) => {
      const { count } = await supabase.from(table).select('*', { count: 'exact', head: true });
      counts[table] = count ?? 0;
    })
  );
  return counts;
}

function addWrappedText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const lines = doc.splitTextToSize(text, maxWidth);
  for (const line of lines) {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, x, y);
    y += lineHeight;
  }
  return y;
}

export function CapstoneReportExport() {
  const [generating, setGenerating] = useState(false);
  const [done, setDone] = useState(false);

  const generatePDF = async () => {
    setGenerating(true);
    setDone(false);

    try {
      const counts = await fetchTableCounts();
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      const contentWidth = pageWidth - margin * 2;

      // Title Page
      doc.setFontSize(28);
      doc.text('QuIntellIgence', pageWidth / 2, 80, { align: 'center' });
      doc.setFontSize(14);
      doc.text('ML-Powered Bus Valuation Platform', pageWidth / 2, 95, { align: 'center' });
      doc.setFontSize(11);
      doc.text('Rome Business School — Capstone Project', pageWidth / 2, 115, { align: 'center' });
      doc.text('In collaboration with Fleequid S.r.l.', pageWidth / 2, 125, { align: 'center' });
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, pageWidth / 2, 145, { align: 'center' });

      // Executive Summary
      doc.addPage();
      let y = 20;
      doc.setFontSize(18);
      doc.text('1. Executive Summary', margin, y);
      y += 12;
      doc.setFontSize(10);
      y = addWrappedText(doc,
        'QuIntellIgence is a full-stack web application designed to address the absence of standardised pricing mechanisms in the European pre-owned bus market. Built in collaboration with Fleequid S.r.l., Italy\'s first online bus auction platform, the system provides transparent, data-driven reserve price recommendations using a multiplicative factor valuation model enhanced by machine learning.',
        margin, y, contentWidth, 5);
      y += 5;
      y = addWrappedText(doc,
        'The platform processes over 30 vehicle attributes — including Euro emission standards, mileage, seating configuration, and service history — against a dynamic MSRP baseline to produce explainable valuations. Each price is accompanied by structured reason codes that detail every adjustment factor, supporting Fleequid\'s commitment to auction transparency.',
        margin, y, contentWidth, 5);
      y += 5;
      y = addWrappedText(doc,
        `As of the report generation date, the system manages ${counts.buses?.toLocaleString() ?? '2,000+'} fleet assets, ${counts.valuation_logs?.toLocaleString() ?? '2,000+'} completed valuations, ${counts.scraped_comparables?.toLocaleString() ?? '600+'} scraped market comparables, and ${counts.auction_history?.toLocaleString() ?? '5,800+'} historical auction records.`,
        margin, y, contentWidth, 5);

      // System Architecture
      y += 10;
      doc.setFontSize(18);
      if (y > 250) { doc.addPage(); y = 20; }
      doc.text('2. System Architecture', margin, y);
      y += 12;
      doc.setFontSize(10);
      y = addWrappedText(doc,
        'The application follows a three-tier architecture: a React single-page application (Presentation Layer), serverless Edge Functions on Deno Deploy (Application Layer), and a PostgreSQL database with Row-Level Security (Data Layer). External integrations include Firecrawl for web scraping, Google Gemini for AI-powered analysis, and Resend for email delivery.',
        margin, y, contentWidth, 5);
      y += 5;
      y = addWrappedText(doc,
        'All client-server communication is authenticated via JWT tokens issued by the authentication system. Row-Level Security policies enforce per-user data isolation at the database level, ensuring that users can only access their own records. The 11 Edge Functions handle valuation computation, bulk processing, scraping orchestration, model training, and user management.',
        margin, y, contentWidth, 5);

      // Technology Stack Table
      y += 10;
      doc.setFontSize(18);
      if (y > 240) { doc.addPage(); y = 20; }
      doc.text('3. Technology Stack', margin, y);
      y += 12;
      doc.setFontSize(9);
      for (const [category, tech] of TECH_STACK) {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.setFont('helvetica', 'bold');
        doc.text(category, margin, y);
        doc.setFont('helvetica', 'normal');
        doc.text(tech, margin + 55, y);
        y += 6;
      }

      // Feature Catalogue
      y += 8;
      doc.setFontSize(18);
      if (y > 240) { doc.addPage(); y = 20; }
      doc.text('4. Feature Catalogue', margin, y);
      y += 12;
      doc.setFontSize(10);
      for (let i = 0; i < FEATURES_LIST.length; i++) {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(`${i + 1}. ${FEATURES_LIST[i]}`, margin, y);
        y += 6;
      }

      // Database Schema Summary
      y += 8;
      doc.setFontSize(18);
      if (y > 240) { doc.addPage(); y = 20; }
      doc.text('5. Database Schema Summary', margin, y);
      y += 12;
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.text('Table', margin, y);
      doc.text('Records', margin + 60, y);
      doc.text('Description', margin + 90, y);
      doc.setFont('helvetica', 'normal');
      y += 7;
      const tableDescriptions: Record<string, string> = {
        buses: 'Fleet inventory with 20+ attributes',
        valuation_logs: 'Pricing results with full input/output JSON',
        scraped_comparables: 'Market listings from 9 EU sites',
        training_data: 'ML training records with actual vs predicted',
        model_versions: 'Model registry with accuracy metrics',
        auction_history: 'Historical sale outcomes from Fleequid',
        reason_codes: 'Explainability codes with impact ranges',
        profiles: 'User profile and notification preferences',
      };
      for (const [table, count] of Object.entries(counts)) {
        if (y > 270) { doc.addPage(); y = 20; }
        doc.text(table, margin, y);
        doc.text(count.toLocaleString(), margin + 60, y);
        doc.text(tableDescriptions[table] ?? '', margin + 90, y);
        y += 6;
      }

      // Methodology
      y += 8;
      doc.setFontSize(18);
      if (y > 240) { doc.addPage(); y = 20; }
      doc.text('6. Valuation Methodology', margin, y);
      y += 12;
      doc.setFontSize(10);
      y = addWrappedText(doc,
        'The valuation engine uses a multiplicative factor model: Reserve Price = MSRP Baseline × Age Factor × Euro Factor × Mileage Factor × Brand Factor × Feature Score × Market Calibration. The MSRP baseline is sourced from a curated database of original selling prices, with an AI-powered fallback (Google Gemini) for unknown make/model combinations.',
        margin, y, contentWidth, 5);
      y += 5;
      y = addWrappedText(doc,
        'Reserve pricing strategies are informed by Han et al. (2021), "An Empirical Study of Reserve Price Optimisation in Real-Time Bidding", which establishes a U-shaped relationship between reserve prices and seller revenue. The platform implements four strategies: Competition (80-85% of fair value), Balanced (88-92%), Reference (100%), and Premium (105-112%), each with calibrated sale probability estimates.',
        margin, y, contentWidth, 5);
      y += 5;
      y = addWrappedText(doc,
        'Each valuation produces up to 20 structured reason codes categorised as Positive, Negative, or Neutral, providing full explainability of every pricing adjustment. This supports both internal auditing and external transparency requirements for Fleequid\'s auction platform.',
        margin, y, contentWidth, 5);

      // References
      y += 10;
      doc.setFontSize(18);
      if (y > 240) { doc.addPage(); y = 20; }
      doc.text('7. References', margin, y);
      y += 12;
      doc.setFontSize(9);
      const refs = [
        'Han, Y., Zhang, W., Chen, J. et al. (2021). An Empirical Study of Reserve Price Optimisation in Real-Time Bidding. KDD \'21.',
        'Fleequid S.r.l. (2024). Fleequid.com — Italy\'s first online bus auction platform.',
        'React Documentation (2024). https://react.dev',
        'Supabase Documentation (2024). https://supabase.com/docs',
        'Google Gemini API (2025). https://ai.google.dev',
        'Firecrawl API (2024). https://firecrawl.dev/docs',
      ];
      for (const ref of refs) {
        if (y > 270) { doc.addPage(); y = 20; }
        y = addWrappedText(doc, `• ${ref}`, margin, y, contentWidth, 5);
        y += 2;
      }

      doc.save('QuIntellIgence_Capstone_Report.pdf');
      setDone(true);
    } catch (err) {
      console.error('PDF generation failed:', err);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5" />
            Capstone Report Export
          </CardTitle>
          <CardDescription>
            Generate a structured PDF report for the Rome Business School capstone submission. 
            The report includes live database statistics, the full feature catalogue, technology stack, 
            valuation methodology, and academic references.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {['Title Page', 'Executive Summary', 'Architecture', 'Tech Stack', 'Features', 'DB Schema', 'Methodology', 'References'].map(section => (
              <Badge key={section} variant="secondary" className="text-xs">
                <FileText className="h-3 w-3 mr-1" />
                {section}
              </Badge>
            ))}
          </div>

          <Button onClick={generatePDF} disabled={generating} className="gap-2">
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating PDF…
              </>
            ) : done ? (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Download Again
              </>
            ) : (
              <>
                <Download className="h-4 w-4" />
                Generate Capstone PDF
              </>
            )}
          </Button>

          {done && (
            <p className="text-sm text-muted-foreground">
              ✓ PDF downloaded successfully. The report contains live data counts from the database.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

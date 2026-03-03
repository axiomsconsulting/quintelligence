import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Download, FileText, Loader2, CheckCircle2, GraduationCap } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import jsPDF from 'jspdf';
import {
  renderTitlePage, renderTableOfContents, renderExecutiveSummary,
  renderProblemStatement, renderArchitecture, renderTechStack,
  renderDataLandscape, renderValuationMethodology, renderChampionChallenger,
  renderReservePricing, renderBuyerSellerSentiment, renderFeatureCatalogue,
  renderMLPipeline, renderExplainability, renderComparablesEngine,
  renderDataQuality, renderLimitations, renderReferences,
} from './capstone-report/sections';

const TABLES_TO_COUNT = [
  'buses', 'valuation_logs', 'scraped_comparables', 'training_data',
  'model_versions', 'auction_history', 'reason_codes', 'profiles',
  'original_selling_prices', 'buyer_personas', 'seller_profiles',
] as const;

async function fetchTableCounts(): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  await Promise.all(
    TABLES_TO_COUNT.map(async (table) => {
      const { count } = await supabase.from(table).select('*', { count: 'exact', head: true });
      counts[table] = count ?? 0;
    })
  );
  return counts;
}

async function fetchMakeDistribution() {
  const { data } = await supabase
    .from('buses')
    .select('make, mileage');
  
  if (!data) return [];
  const map = new Map<string, { count: number; totalMileage: number }>();
  data.forEach(b => {
    const entry = map.get(b.make) || { count: 0, totalMileage: 0 };
    entry.count++;
    entry.totalMileage += b.mileage || 0;
    map.set(b.make, entry);
  });
  return Array.from(map.entries())
    .map(([make, { count, totalMileage }]) => ({ make, count, avgMileage: totalMileage / count }))
    .sort((a, b) => b.count - a.count);
}

async function fetchScrapedSources() {
  const { data } = await supabase
    .from('scraped_comparables')
    .select('source_site, price_eur')
    .not('price_eur', 'is', null);
  
  if (!data) return [];
  const map = new Map<string, { count: number; totalPrice: number }>();
  data.forEach(r => {
    const entry = map.get(r.source_site) || { count: 0, totalPrice: 0 };
    entry.count++;
    entry.totalPrice += Number(r.price_eur) || 0;
    map.set(r.source_site, entry);
  });
  return Array.from(map.entries())
    .map(([source, { count, totalPrice }]) => ({ source, count, avgPrice: totalPrice / count }))
    .sort((a, b) => b.count - a.count);
}

const SECTION_BADGES = [
  'Title Page', 'Executive Summary', 'Problem Statement', 'Architecture',
  'Tech Stack', 'Data Landscape', 'Methodology (Step-by-Step)',
  'Champion-Challenger', 'Reserve Pricing', 'Buyer/Seller Sentiment',
  'Feature Catalogue', 'ML Pipeline', 'Explainability', 'Comparables Engine',
  'Data Quality', 'Limitations', 'References',
];

export function CapstoneReportExport() {
  const [generating, setGenerating] = useState(false);
  const [done, setDone] = useState(false);

  const generatePDF = async () => {
    setGenerating(true);
    setDone(false);

    try {
      const [counts, makeDistribution, scrapedSources] = await Promise.all([
        fetchTableCounts(),
        fetchMakeDistribution(),
        fetchScrapedSources(),
      ]);

      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 20;
      const contentWidth = pageWidth - margin * 2;

      // Page 1: Title
      renderTitlePage(doc, pageWidth);

      // Page 2: TOC
      doc.addPage();
      renderTableOfContents(doc, margin, 20);

      // Section 1: Executive Summary
      doc.addPage();
      renderExecutiveSummary(doc, margin, contentWidth, counts);

      // Section 2: Problem Statement
      doc.addPage();
      renderProblemStatement(doc, margin, contentWidth);

      // Section 3: Architecture
      doc.addPage();
      renderArchitecture(doc, margin, contentWidth);

      // Section 4: Tech Stack
      doc.addPage();
      let y = 20;
      renderTechStack(doc, margin, y);

      // Section 5: Data Landscape
      doc.addPage();
      renderDataLandscape(doc, margin, contentWidth, counts, makeDistribution, scrapedSources);

      // Section 6: Valuation Methodology
      doc.addPage();
      renderValuationMethodology(doc, margin, contentWidth, counts);

      // Section 7: Champion-Challenger
      doc.addPage();
      renderChampionChallenger(doc, margin, contentWidth);

      // Section 8: Reserve Pricing
      doc.addPage();
      renderReservePricing(doc, margin, contentWidth);

      // Section 9: Buyer & Seller Sentiment
      doc.addPage();
      renderBuyerSellerSentiment(doc, margin, contentWidth);

      // Section 10: Feature Catalogue
      doc.addPage();
      renderFeatureCatalogue(doc, margin, contentWidth);

      // Section 11: ML Pipeline
      doc.addPage();
      renderMLPipeline(doc, margin, contentWidth, counts);

      // Section 12: Explainability
      doc.addPage();
      renderExplainability(doc, margin, contentWidth);

      // Section 13: Comparables Engine
      doc.addPage();
      renderComparablesEngine(doc, margin, contentWidth);

      // Section 14: Data Quality
      doc.addPage();
      renderDataQuality(doc, margin, contentWidth);

      // Section 15: Limitations
      doc.addPage();
      renderLimitations(doc, margin, contentWidth);

      // Section 16: References
      doc.addPage();
      renderReferences(doc, margin, contentWidth);

      doc.save('Quintelligence_Capstone_Report.pdf');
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
            Generate a comprehensive academic PDF report for the Rome Business School Master of AI capstone submission.
            The report includes live database statistics, step-by-step valuation methodology with worked examples,
            champion-challenger framework analysis, buyer/seller sentiment justification, and full academic references.
            Approximately 30+ pages.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {SECTION_BADGES.map(section => (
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
              ✓ PDF downloaded successfully. The report contains live data counts and examples from the production database.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

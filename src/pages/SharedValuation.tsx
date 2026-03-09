import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ValuationResultView } from "@/components/valuation/ValuationResult";
import { type ValuationResult } from "@/lib/valuation-engine";
import { Loader2, Download, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";

function getSessionId() {
  let sid = sessionStorage.getItem("guest_session_id");
  if (!sid) {
    sid = crypto.randomUUID();
    sessionStorage.setItem("guest_session_id", sid);
  }
  return sid;
}

export default function SharedValuation() {
  const { token } = useParams<{ token: string }>();
  const reportRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Fetch share link + valuation
  const { data, isLoading, error } = useQuery({
    queryKey: ["shared-valuation", token],
    queryFn: async () => {
      // 1. Resolve token → valuation_id
      const { data: link, error: linkErr } = await supabase
        .from("valuation_share_links")
        .select("valuation_id, is_active")
        .eq("share_token", token!)
        .eq("is_active", true)
        .maybeSingle();

      if (linkErr || !link) throw new Error("Share link not found or expired");

      // 2. Fetch valuation with bus
      const { data: val, error: valErr } = await supabase
        .from("valuation_logs")
        .select(`*, buses (id, make, model, year, mileage, condition_rating, service_history_type, euro_norm, scrap_flg, height, kw, brand)`)
        .eq("id", link.valuation_id)
        .maybeSingle();

      if (valErr || !val) throw new Error("Valuation not found");
      return val;
    },
    enabled: !!token,
  });

  // Fetch branding
  const { data: branding } = useQuery({
    queryKey: ["shared-branding"],
    queryFn: async () => {
      const { data } = await supabase
        .from("branding_settings")
        .select("*")
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  // Log guest access
  useEffect(() => {
    if (!token || !data) return;
    supabase.from("guest_access_logs").insert({
      share_token: token,
      session_id: getSessionId(),
      user_agent: navigator.userAgent,
      pages_accessed: [`/shared/${token}`],
    }).then(); // fire and forget
  }, [token, data?.id]);

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = (canvas.height * pdfW) / canvas.width;
      let position = 0;
      const pageH = pdf.internal.pageSize.getHeight();

      while (position < pdfH) {
        if (position > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, -position, pdfW, pdfH);
        position += pageH;
      }

      const busName = data?.buses
        ? `${data.buses.year}_${data.buses.make}_${data.buses.model}`
        : "valuation";
      pdf.save(`${busName.replace(/\s+/g, "_")}_report.pdf`);
      toast.success("PDF exported successfully");
    } catch {
      toast.error("Failed to export PDF");
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background gap-4">
        <h1 className="text-2xl font-bold text-foreground">Link Not Found</h1>
        <p className="text-muted-foreground">This share link is invalid or has expired.</p>
        <Link to="/auth">
          <Button>Sign Up / Sign In</Button>
        </Link>
      </div>
    );
  }

  // Reconstruct ValuationResult (same logic as ValuationDetail)
  const outputData = data.output_data as Record<string, unknown>;
  const predictedValue = Number(data.recommended_price);
  const startingPricePercent = (outputData?.startingPricePercent as number) || 0.75;
  const storedFactors = outputData?.factors as Array<{
    name: string; weight: number; impact: 'positive' | 'negative' | 'neutral';
    description: string; currencyContribution?: number; priceBeforeFactor?: number; priceAfterFactor?: number;
  }> | undefined;

  const BASE_PRICE = (outputData?.baselineInfo as { originalPrice?: number })?.originalPrice || 280000;
  const enhancedFactors: ValuationResult['factors'] = storedFactors
    ? storedFactors.map((factor, index) => {
        if (factor.currencyContribution !== undefined && factor.currencyContribution !== 0) {
          return factor as ValuationResult['factors'][0];
        }
        let contribution = 0;
        const magnitude = factor.weight * BASE_PRICE * 0.5;
        if (factor.impact === 'positive') contribution = Math.round(magnitude);
        else if (factor.impact === 'negative') contribution = Math.round(-magnitude);
        const previousFactors = storedFactors.slice(0, index);
        const previousTotal = previousFactors.reduce((sum, f) => {
          if (f.currencyContribution !== undefined) return sum + f.currencyContribution;
          const prevMag = f.weight * BASE_PRICE * 0.5;
          return sum + (f.impact === 'positive' ? prevMag : f.impact === 'negative' ? -prevMag : 0);
        }, 0);
        return {
          ...factor,
          currencyContribution: contribution,
          priceBeforeFactor: Math.round(BASE_PRICE + previousTotal),
          priceAfterFactor: Math.round(BASE_PRICE + previousTotal + contribution),
        };
      })
    : [
        { name: 'Vehicle Age', weight: 0.25, impact: 'negative' as const, description: 'Age-based depreciation', currencyContribution: Math.round(-predictedValue * 0.15), priceBeforeFactor: Math.round(predictedValue * 1.15), priceAfterFactor: predictedValue },
        { name: 'Market Demand', weight: 0.15, impact: 'positive' as const, description: 'Current market conditions', currencyContribution: Math.round(predictedValue * 0.08), priceBeforeFactor: Math.round(predictedValue * 0.92), priceAfterFactor: predictedValue },
      ];

  const inputData = data.input_data as Record<string, unknown>;
  const sellerAsk = (inputData?.seller as Record<string, unknown>)?.bookValue as number || predictedValue * 1.1;
  const deviationPercent = ((sellerAsk - predictedValue) / predictedValue) * 100;

  const result: ValuationResult = {
    recommendedReservePrice: predictedValue,
    recommendedStartingPrice: Math.round(predictedValue * startingPricePercent),
    recommendedBuyItNowPrice: Math.round(predictedValue * 1.1),
    startingPricePercent,
    recommendedPrice: predictedValue,
    priceRange: {
      low: (outputData?.priceRange as { low: number; high: number })?.low || Math.round(predictedValue * 0.9),
      high: (outputData?.priceRange as { low: number; high: number })?.high || Math.round(predictedValue * 1.1),
    },
    confidenceScore: Number(data.confidence_score) || 0.75,
    reasoning: data.reasoning || 'Valuation based on market analysis.',
    factors: enhancedFactors,
    marketInsights: (outputData?.marketInsights as ValuationResult['marketInsights']) || {
      demandLevel: 'medium', competitionLevel: 'medium', seasonalAdjustment: 1.0,
    },
    comparables: [],
    reasonablenessScore: {
      sellerAsk,
      marketValue: predictedValue,
      deviationPercent,
      status: deviationPercent < 5 ? 'reasonable' : deviationPercent < 15 ? 'optimistic' : 'aggressive',
      negotiationTip: deviationPercent < 5 ? 'Aligned with market.' : `${deviationPercent.toFixed(0)}% above market.`,
    },
    timestamp: new Date(data.created_at),
    assetCategory: (outputData?.assetCategory as 'active' | 'scrap') || 'active',
  };

  const busData = {
    make: data.buses?.make || 'Unknown',
    model: data.buses?.model || 'Unknown',
    year: data.buses?.year || 2020,
    mileage: data.buses?.mileage || 0,
    conditionRating: data.buses?.condition_rating || 7,
    serviceHistoryType: (data.buses?.service_history_type as 'full' | 'partial' | 'none') || 'partial',
  };

  const appName = branding?.app_name || 'Quintelligence';
  const logoUrl = branding?.logo_url;

  return (
    <div className="min-h-screen bg-background">
      {/* Guest Header */}
      <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60">
        <div className="max-w-7xl mx-auto flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-3">
            {logoUrl ? (
              <img src={logoUrl} alt={appName} className="h-8 w-auto" />
            ) : (
              <div className="h-8 w-8 rounded-md bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
                {appName.charAt(0)}
              </div>
            )}
            <span className="font-semibold text-foreground">{appName}</span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportPDF}
              disabled={isExporting}
              className="gap-2"
            >
              {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              Export PDF
            </Button>

            <div className="flex items-center gap-2 border-l pl-3">
              <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center">
                <UserPlus className="w-3.5 h-3.5 text-muted-foreground" />
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-medium text-foreground leading-none">Guest</p>
                <Link to="/auth" className="text-[10px] text-primary hover:underline">
                  Sign Up
                </Link>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <h1 className="text-2xl font-bold text-foreground">
              {data.buses?.year} {data.buses?.make} {data.buses?.model}
            </h1>
            <Badge variant="secondary" className="text-xs">Shared Report</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Valuation report generated on{" "}
            {new Date(data.created_at).toLocaleDateString("en-GB", {
              day: "numeric", month: "long", year: "numeric",
            })}
          </p>
        </div>

        <div ref={reportRef} id="valuation-report">
          <ValuationResultView
            result={result}
            onReset={() => {}}
            busData={busData}
            imageUrl={data.image_url}
          />
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t py-4 text-center text-xs text-muted-foreground">
        Powered by {appName} &middot; This is a read-only shared report
      </footer>
    </div>
  );
}

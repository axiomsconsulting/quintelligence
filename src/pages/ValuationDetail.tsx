import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ValuationResultView } from "@/components/valuation/ValuationResult";
import { type ValuationResult, findComps } from "@/lib/valuation-engine";
import { ArrowLeft, Loader2, LineChart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";

export default function ValuationDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: valuation, isLoading, error } = useQuery({
    queryKey: ["valuation-detail", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select(`
          *,
          buses (make, model, year, mileage, condition_rating, service_history_type)
        `)
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !valuation) {
    return (
      <div className="animate-fade-in">
        <header className="page-header">
          <Button variant="ghost" onClick={() => navigate(-1)} className="mb-4">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <h1 className="page-title">Valuation Not Found</h1>
          <p className="page-description">
            The requested valuation could not be found.
          </p>
        </header>
      </div>
    );
  }

  // Reconstruct the ValuationResult from stored data
  const outputData = valuation.output_data as Record<string, unknown>;
  const inputData = valuation.input_data as Record<string, unknown>;
  
  // Extract seller ask from input data if available
  const sellerAsk = (inputData?.seller as Record<string, unknown>)?.bookValue as number || 
    Number(valuation.recommended_price) * 1.1;
  
  // Calculate reasonableness
  const predictedValue = Number(valuation.recommended_price);
  const deviationPercent = ((sellerAsk - predictedValue) / predictedValue) * 100;
  
  let reasonablenessStatus: 'reasonable' | 'optimistic' | 'aggressive';
  let negotiationTip: string;
  
  if (deviationPercent < 5) {
    reasonablenessStatus = 'reasonable';
    negotiationTip = 'The seller\'s ask is aligned with market value. Proceed with confidence.';
  } else if (deviationPercent < 15) {
    reasonablenessStatus = 'optimistic';
    negotiationTip = `Consider negotiating down by ${deviationPercent.toFixed(0)}% to align with comparable sales.`;
  } else {
    reasonablenessStatus = 'aggressive';
    negotiationTip = `This ask is ${deviationPercent.toFixed(0)}% above market. Present comparable evidence to justify a lower reserve.`;
  }

  // Get starting price percent
  const startingPricePercent = (outputData?.startingPricePercent as number) || 0.75;
  const recommendedStartingPrice = Math.round(predictedValue * startingPricePercent);

  // Build bus data for comps
  const busData = {
    make: valuation.buses?.make || 'Unknown',
    model: valuation.buses?.model || 'Unknown',
    year: valuation.buses?.year || 2020,
    mileage: valuation.buses?.mileage || 0,
    conditionRating: valuation.buses?.condition_rating || 7,
    serviceHistoryType: (valuation.buses?.service_history_type as 'full' | 'partial' | 'none') || 'partial',
  };

  const comparables = findComps(busData, predictedValue);

  const result: ValuationResult = {
    recommendedReservePrice: predictedValue,
    recommendedStartingPrice,
    recommendedBuyItNowPrice: Math.round(predictedValue * 1.1),
    startingPricePercent,
    recommendedPrice: predictedValue, // deprecated but required
    priceRange: {
      low: (outputData?.priceRange as { low: number; high: number })?.low || Math.round(predictedValue * 0.9),
      high: (outputData?.priceRange as { low: number; high: number })?.high || Math.round(predictedValue * 1.1),
    },
    confidenceScore: Number(valuation.confidence_score) || 0.75,
    reasoning: valuation.reasoning || 'Valuation based on market analysis and comparable sales data.',
    factors: (outputData?.factors as ValuationResult['factors']) || [
      { name: 'Market Demand', weight: 0.25, impact: 'positive', description: 'Strong demand in current market' },
      { name: 'Asset Condition', weight: 0.2, impact: 'neutral', description: 'Average condition for age' },
      { name: 'Mileage', weight: 0.2, impact: 'neutral', description: 'Within expected range' },
    ],
    marketInsights: (outputData?.marketInsights as ValuationResult['marketInsights']) || {
      demandLevel: 'medium',
      competitionLevel: 'medium',
      seasonalAdjustment: 1.0,
    },
    comparables,
    reasonablenessScore: {
      sellerAsk,
      marketValue: predictedValue,
      deviationPercent,
      status: reasonablenessStatus,
      negotiationTip,
    },
    timestamp: new Date(valuation.created_at),
    assetCategory: (outputData?.assetCategory as 'active' | 'scrap') || 'active',
  };

  const handleQuickScenario = () => {
    // Navigate to scenario analysis with bus ID as query param
    navigate(`/scenario-analysis?busId=${valuation.bus_id}`);
  };

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <div className="flex items-center gap-4 mb-4">
          <Button variant="ghost" onClick={() => navigate(-1)}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          {valuation.bus_id && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button variant="outline" onClick={handleQuickScenario} className="gap-2">
                    <LineChart className="w-4 h-4" />
                    Quick Scenario
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Open this bus in Scenario Analysis for what-if exploration</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}
        </div>
        <h1 className="page-title">
          {valuation.buses?.year} {valuation.buses?.make} {valuation.buses?.model}
        </h1>
        <p className="page-description">
          Full valuation report generated on {new Date(valuation.created_at).toLocaleDateString('en-GB', { 
            day: 'numeric', 
            month: 'long', 
            year: 'numeric' 
          })}
        </p>
      </header>

      <div id="valuation-report">
        <ValuationResultView result={result} onReset={() => navigate('/valuation')} />
      </div>
    </div>
  );
}

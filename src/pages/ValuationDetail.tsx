import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ValuationResultView } from "@/components/valuation/ValuationResult";
import { type ValuationResult, type BusData, calculateReservePrice } from "@/lib/valuation-engine";
import { fetchRealComparables } from "@/lib/valuation-engine/comparables";
import { enhanceFactorsWithCurrency } from "@/lib/valuation-engine/batch-recalculate";
import { ArrowLeft, Loader2, RefreshCw, Calculator } from "lucide-react";
import { ShareValuationButton } from "@/components/valuation/ShareValuationButton";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from '@/contexts/TranslationContext';
import type { Json } from "@/integrations/supabase/types";

export default function ValuationDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // First query: fetch valuation data
  const { data: valuation, isLoading, error, refetch } = useQuery({
    queryKey: ["valuation-detail", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select(`
          *,
          buses (id, make, model, year, mileage, condition_rating, service_history_type, euro_norm, scrap_flg, height, kw, brand)
        `)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });

  // Second query: fetch comparables - MUST be before any conditional returns
  const { data: comparablesData, refetch: refetchComparables } = useQuery({
    queryKey: ["valuation-comparables", id, valuation?.buses?.make, valuation?.buses?.model],
    queryFn: async () => {
      return await fetchRealComparables({
        make: valuation?.buses?.make || 'Unknown',
        model: valuation?.buses?.model || undefined,
        year: valuation?.buses?.year || 2020,
        mileage: valuation?.buses?.mileage || 0,
        euroNorm: undefined,
        limit: 6,
      });
    },
    enabled: !!valuation,
  });

  // Refresh valuation mutation
  const refreshMutation = useMutation({
    mutationFn: async () => {
      if (!valuation?.buses) throw new Error('No bus data available');
      
      const bus = valuation.buses;
      
      // Prepare bus data for recalculation
      const busData: BusData = {
        id: bus.id,
        make: bus.make,
        model: bus.model,
        year: bus.year,
        mileage: bus.mileage,
        conditionRating: bus.condition_rating || 7,
        serviceHistoryType: (bus.service_history_type as 'full' | 'partial' | 'none') || 'partial',
        euroNorm: bus.euro_norm || undefined,
        scrapFlg: bus.scrap_flg || false,
        height: bus.height ? Number(bus.height) : undefined,
        kw: bus.kw || undefined,
        brand: bus.brand || undefined,
      };

      // Fetch fresh comparables
      const freshComparables = await fetchRealComparables({
        make: busData.make,
        model: busData.model,
        year: busData.year,
        mileage: busData.mileage,
        euroNorm: busData.euroNorm,
        limit: 10,
      });

      // Inject comparable data for comparable-first methodology
      busData._comparablePrice = freshComparables.weightedAveragePrice;
      busData._comparableCount = freshComparables.totalFound;
      busData._comparableThreshold = 10;

      // Recalculate valuation with latest market data (pass null to skip persona adjustments)
      const newResult = calculateReservePrice(busData, null, null);

      // Update the valuation log in the database
      const { error: updateError } = await supabase
        .from('valuation_logs')
        .update({
          recommended_price: newResult.recommendedReservePrice,
          confidence_score: newResult.confidenceScore,
          reasoning: newResult.reasoning,
          output_data: {
            factors: newResult.factors.map(f => ({
              name: f.name,
              weight: f.weight,
              impact: f.impact,
              description: f.description,
              currencyContribution: f.currencyContribution,
              priceBeforeFactor: f.priceBeforeFactor,
              priceAfterFactor: f.priceAfterFactor,
            })),
            priceRange: newResult.priceRange,
            marketInsights: newResult.marketInsights,
            startingPricePercent: newResult.startingPricePercent,
            assetCategory: newResult.assetCategory,
            comparablesCount: freshComparables.comparables.length,
          },
        })
        .eq('id', id);

      if (updateError) throw updateError;

      return newResult;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['valuation-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['valuation-comparables'] });
      toast.success('Valuation refreshed with latest market data');
    },
    onError: (error) => {
      toast.error('Failed to refresh valuation: ' + error.message);
    },
  });

  // Recalculate factors mutation - updates currency contributions
  const recalculateFactorsMutation = useMutation({
    mutationFn: async () => {
      if (!valuation) throw new Error('No valuation data');
      
      const outputData = valuation.output_data as Record<string, unknown>;
      const existingFactors = outputData?.factors as Array<{
        name: string;
        weight: number;
        impact: 'positive' | 'negative' | 'neutral';
        description: string;
      }> | undefined;

      if (!existingFactors || existingFactors.length === 0) {
        throw new Error('No factors to recalculate');
      }

      // Enhance factors with proper currency contributions
      const enhancedFactors = enhanceFactorsWithCurrency(
        existingFactors,
        Number(valuation.recommended_price)
      );

      // Update the record - cast as Json for Supabase compatibility
      const updatedOutputData = {
        ...outputData,
        factors: enhancedFactors.map(f => ({
          name: f.name,
          weight: f.weight,
          impact: f.impact,
          description: f.description,
          currencyContribution: f.currencyContribution,
          priceBeforeFactor: f.priceBeforeFactor,
          priceAfterFactor: f.priceAfterFactor,
        })),
      } as Json;

      const { error: updateError } = await supabase
        .from('valuation_logs')
        .update({ output_data: updatedOutputData })
        .eq('id', valuation.id);

      if (updateError) throw updateError;
      return enhancedFactors;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['valuation-detail', id] });
      toast.success('Factor contributions recalculated and saved');
    },
    onError: (error) => {
      toast.error('Failed to recalculate: ' + error.message);
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshMutation.mutateAsync();
      await refetch();
      await refetchComparables();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleRecalculateFactors = async () => {
    await recalculateFactorsMutation.mutateAsync();
    await refetch();
  };

  // Early returns AFTER all hooks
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
            {t('common.back', 'Back')}
          </Button>
          <h1 className="page-title">{t('valuation.notFound', 'Valuation Not Found')}</h1>
          <p className="page-description">
            {t('valuation.notFoundDesc', 'The requested valuation could not be found.')}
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

  const comparables = comparablesData?.comparables || [];

  // Enhance stored factors with currency contributions if missing (for legacy records)
  // Use baseline from output_data if available, otherwise use a reasonable default
  const BASE_PRICE = (outputData?.baselineInfo as { originalPrice?: number })?.originalPrice || 280000;
  const storedFactors = outputData?.factors as Array<{
    name: string;
    weight: number;
    impact: 'positive' | 'negative' | 'neutral';
    description: string;
    currencyContribution?: number;
    priceBeforeFactor?: number;
    priceAfterFactor?: number;
  }> | undefined;

  // Calculate currency contributions for factors that don't have them
  const enhancedFactors: ValuationResult['factors'] = storedFactors 
    ? storedFactors.map((factor, index) => {
        // If factor already has currency contribution, use it
        if (factor.currencyContribution !== undefined && factor.currencyContribution !== 0) {
          return factor as ValuationResult['factors'][0];
        }
        
        // Calculate contribution based on weight and impact
        // Use weight * BASE_PRICE as the magnitude, with sign based on impact
        let contribution = 0;
        const magnitude = factor.weight * BASE_PRICE * 0.5; // Scale factor for reasonable values
        
        if (factor.impact === 'positive') {
          contribution = Math.round(magnitude);
        } else if (factor.impact === 'negative') {
          contribution = Math.round(-magnitude);
        }
        
        // Calculate before/after prices for waterfall chart
        const previousFactors = storedFactors.slice(0, index);
        const previousTotal = previousFactors.reduce((sum, f) => {
          if (f.currencyContribution !== undefined) return sum + f.currencyContribution;
          const prevMag = f.weight * BASE_PRICE * 0.5;
          return sum + (f.impact === 'positive' ? prevMag : f.impact === 'negative' ? -prevMag : 0);
        }, 0);
        
        const priceBeforeFactor = Math.round(BASE_PRICE + previousTotal);
        const priceAfterFactor = Math.round(priceBeforeFactor + contribution);
        
        return {
          ...factor,
          currencyContribution: contribution,
          priceBeforeFactor,
          priceAfterFactor
        };
      })
    : [
        { 
          name: 'Vehicle Age', 
          weight: 0.25, 
          impact: 'negative' as const, 
          description: 'Age-based depreciation at 6.5% per year',
          currencyContribution: Math.round(-predictedValue * 0.15),
          priceBeforeFactor: Math.round(predictedValue * 1.15),
          priceAfterFactor: predictedValue
        },
        { 
          name: 'Euro Standard', 
          weight: 0.30, 
          impact: 'positive' as const, 
          description: 'Euro norm adjustment for city zone access',
          currencyContribution: Math.round(predictedValue * 0.20),
          priceBeforeFactor: Math.round(predictedValue * 0.80),
          priceAfterFactor: predictedValue
        },
        { 
          name: 'Mileage Impact', 
          weight: 0.20, 
          impact: 'negative' as const, 
          description: 'Mileage-based depreciation applied',
          currencyContribution: Math.round(-predictedValue * 0.12),
          priceBeforeFactor: Math.round(predictedValue * 1.12),
          priceAfterFactor: predictedValue
        },
        { 
          name: 'Market Demand', 
          weight: 0.15, 
          impact: 'positive' as const, 
          description: 'Strong demand in current market',
          currencyContribution: Math.round(predictedValue * 0.08),
          priceBeforeFactor: Math.round(predictedValue * 0.92),
          priceAfterFactor: predictedValue
        },
        { 
          name: 'Asset Condition', 
          weight: 0.10, 
          impact: 'neutral' as const, 
          description: 'Average condition for age',
          currencyContribution: 0,
          priceBeforeFactor: predictedValue,
          priceAfterFactor: predictedValue
        },
      ];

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
    factors: enhancedFactors,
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

  // Build extended busData for the valuation view
  const extendedBusData = {
    make: valuation.buses?.make || 'Unknown',
    model: valuation.buses?.model || 'Unknown',
    year: valuation.buses?.year || 2020,
    mileage: valuation.buses?.mileage || 0,
    conditionRating: valuation.buses?.condition_rating || 7,
    serviceHistoryType: (valuation.buses?.service_history_type as 'full' | 'partial' | 'none') || 'partial',
  };

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <div className="flex items-center justify-between mb-4">
          <Button variant="ghost" onClick={() => navigate('/')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            {t('valuation.backToDashboard', 'Back to Dashboard')}
          </Button>
          <div className="flex items-center gap-2">
            <ShareValuationButton valuationId={id!} />
            <Button 
              variant="outline" 
              size="sm"
              onClick={handleRecalculateFactors}
              disabled={recalculateFactorsMutation.isPending}
              className="gap-2"
            >
              <Calculator className={`w-4 h-4 ${recalculateFactorsMutation.isPending ? 'animate-pulse' : ''}`} />
              {t('valuation.recalculateFactors', 'Recalculate Factors')}
            </Button>
            <Button 
              variant="outline" 
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              {t('valuation.refreshValuation', 'Refresh Valuation')}
            </Button>
          </div>
        </div>
        <div className="flex items-start justify-between gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3">
              <h1 className="page-title">
                {valuation.buses?.year} {valuation.buses?.make} {valuation.buses?.model}
              </h1>
              {result.assetCategory === 'scrap' && (
                <span className="inline-flex items-center px-3 py-1 rounded-md border-2 border-destructive/60 bg-destructive/10 text-destructive font-black text-xs uppercase tracking-wider rotate-[-3deg]">
                  SCRAP
                </span>
              )}
            </div>
            <p className="page-description">
              Full valuation report generated on {new Date(valuation.created_at).toLocaleDateString('en-GB', { 
                day: 'numeric', 
                month: 'long', 
                year: 'numeric' 
              })}
            </p>
          </div>
          {valuation.image_url && (
            <div className="relative flex-shrink-0">
              <img
                src={valuation.image_url}
                alt={`${valuation.buses?.year} ${valuation.buses?.make} ${valuation.buses?.model}`}
                className="w-40 h-28 md:w-52 md:h-36 object-cover rounded-lg border shadow-sm"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
              {valuation.image_url.includes('/stock/') && (
                <span className="absolute top-1.5 right-1.5 bg-muted/90 text-muted-foreground text-[10px] font-medium px-1.5 py-0.5 rounded">
                  Stock Image
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      <div id="valuation-report">
        <ValuationResultView result={result} onReset={() => navigate('/valuation')} busData={extendedBusData} imageUrl={valuation.image_url} />
      </div>
    </div>
  );
}
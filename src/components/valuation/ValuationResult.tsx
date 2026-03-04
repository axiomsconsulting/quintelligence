import { useState, useMemo, useRef, useEffect } from "react";
import { type ValuationResult, type ReasonablenessScore, type ComparableSale, type BusData, calculateReservePrice, type SellerPersona, type BuyerPersona, DEFAULT_BASELINE_PRICE, type ValuationStrategy } from "@/lib/valuation-engine";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { 
  TrendingUp, 
  TrendingDown, 
  Minus,
  Lightbulb,
  BarChart3,
  Gauge,
  Database,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Lock,
  Gavel,
  Scale,
  Download,
  Loader2,
  Sparkles,
  Calculator,
  RotateCcw
} from "lucide-react";
import { toast } from "sonner";
import { fetchRealComparables, getTrainingDataCount, calculateDataConfidence } from "@/lib/valuation-engine/comparables";
import { AIValuationEnhancer, AIEnhancedBadge, PolarisIcon, type AIEnhancementResult } from "./AIValuationEnhancer";
import { ModelVersionBadge } from "./ModelVersionBadge";

import { PredictorBubbleChart } from "./PredictorBubbleChart";
import { FeatureInfluencePanel } from "./FeatureInfluencePanel";

import { ReserveStrategyMatrix } from "./ReserveStrategyMatrix";
import { MarketPositionChart } from "./MarketPositionChart";
import { AcademicReservePricingPanel } from "./AcademicReservePricingPanel";

interface ValuationOverrides {
  reservePrice?: number;
  startingPrice?: number;
  buyNowPrice?: number;
  confidence?: number;
  reasoning?: string;
}

interface ValuationResultViewProps {
  result: ValuationResult;
  onReset: () => void;
  imageUrl?: string | null;
  overrides?: ValuationOverrides;
  onResetOverrides?: () => void;
  onSelectStrategy?: (strategyId: 'msrp' | 'comparable' | 'ai') => void;
  busData?: {
    make: string;
    model: string;
    year: number;
    mileage: number;
    euroNorm?: string;
    conditionRating?: number;
    serviceHistoryType?: 'full' | 'partial' | 'none';
    height?: number;
    kw?: number;
    scrapFlg?: boolean;
    brand?: string;
  };
}

// Unified sale probability calculation based on reserve price ratio
// This single function is used by both panels to ensure consistent display
const calculateUnifiedSaleProbability = (ratio: number): number => {
  // Continuous interpolation for smooth transitions
  // Based on survival analysis: probability decreases with higher reserve
  if (ratio <= 0.70) return 0.92;
  if (ratio <= 0.85) return 0.92 - ((ratio - 0.70) / 0.15) * 0.14; // 92% → 78%
  if (ratio <= 0.92) return 0.78 - ((ratio - 0.85) / 0.07) * 0.13; // 78% → 65%
  if (ratio <= 1.00) return 0.65 - ((ratio - 0.92) / 0.08) * 0.23; // 65% → 42%
  if (ratio <= 1.10) return 0.42 - ((ratio - 1.00) / 0.10) * 0.17; // 42% → 25%
  return 0.25;
};

// Strategy multipliers for price adjustment based on slider position
const getStrategyMultiplier = (strategyValue: number): number => {
  // Maps 0-100 to price multipliers: 0.85 (aggressive liquidity) to 1.15 (max value)
  if (strategyValue <= 20) return 0.85;
  if (strategyValue <= 40) return 0.92;
  if (strategyValue <= 60) return 1.0;
  if (strategyValue <= 80) return 1.08;
  return 1.15;
};

// Maps strategy slider (0-100) to reserve ratio (0.70-1.10) for syncing
const sliderToRatio = (sliderValue: number): number => {
  return 0.70 + (sliderValue / 100) * 0.40;
};

// Maps reserve ratio (0.70-1.10) to strategy slider (0-100) for syncing
const ratioToSlider = (ratio: number): number => {
  return Math.round(((ratio - 0.70) / 0.40) * 100);
};

export function ValuationResultView({ result, onReset, busData, imageUrl, overrides, onResetOverrides, onSelectStrategy }: ValuationResultViewProps) {
  const [strategyValue, setStrategyValue] = useState([50]);
  const [isExporting, setIsExporting] = useState(false);
  const [realComparables, setRealComparables] = useState<ComparableSale[]>([]);
  const [dataPointsCount, setDataPointsCount] = useState<number>(0);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [aiEnhancement, setAiEnhancement] = useState<AIEnhancementResult | null>(null);
  
  // Price adjustment controls - initialize from calculator values for consistency
  const [startingPriceRatio, setStartingPriceRatio] = useState(result.startingPricePercent || 0.80);
  const [reservePriceRatio, setReservePriceRatio] = useState(1.0);
  const reportRef = useRef<HTMLDivElement>(null);

  // Fetch real data on mount
  useEffect(() => {
    async function loadRealData() {
      setIsLoadingData(true);
      try {
        // Get real comparable sales from database
        if (busData) {
          const { comparables, totalFound } = await fetchRealComparables({
            make: busData.make,
            model: busData.model,
            year: busData.year,
            mileage: busData.mileage,
            euroNorm: busData.euroNorm,
            limit: 8,
          });
          setRealComparables(comparables);
        }
        
        // Get total training data count
        const count = await getTrainingDataCount();
        setDataPointsCount(count);
      } catch (error) {
        console.error('Error loading real data:', error);
      } finally {
        setIsLoadingData(false);
      }
    }
    loadRealData();
  }, [busData]);

  // Use real comparables if available, otherwise fall back to result.comparables
  const displayComparables = useMemo(() => {
    if (aiEnhancement?.aiComparables && aiEnhancement.aiComparables.length > 0) {
      // Merge AI comparables with real ones
      return [...realComparables, ...aiEnhancement.aiComparables];
    }
    return realComparables.length > 0 ? realComparables : result.comparables;
  }, [realComparables, result.comparables, aiEnhancement]);

  // Calculate confidence based on real data
  const effectiveConfidence = useMemo(() => {
    if (realComparables.length > 0) {
      return calculateDataConfidence(realComparables.length, dataPointsCount);
    }
    return result.confidenceScore;
  }, [realComparables, dataPointsCount, result.confidenceScore]);
  
  // Reference price for calculations (seller ask if available, otherwise ML valuation)
  const referencePrice = useMemo(() => {
    return result.reasonablenessScore?.sellerAsk || result.recommendedReservePrice;
  }, [result.reasonablenessScore, result.recommendedReservePrice]);

  const adjustedReservePrice = useMemo(() => {
    if (overrides?.reservePrice) return overrides.reservePrice;
    const basePrice = aiEnhancement?.refinedPrice || result.recommendedReservePrice;
    const multiplier = getStrategyMultiplier(strategyValue[0]);
    const strategyAdjusted = basePrice * multiplier;
    return Math.round((strategyAdjusted * reservePriceRatio) / 100) * 100;
  }, [result.recommendedReservePrice, strategyValue, aiEnhancement, reservePriceRatio, overrides?.reservePrice]);

  const adjustedStartingPrice = useMemo(() => {
    if (overrides?.startingPrice) return overrides.startingPrice;
    // Ensure starting price never exceeds reserve price
    const cappedRatio = Math.min(startingPriceRatio, 0.99);
    return Math.round((adjustedReservePrice * cappedRatio) / 100) * 100;
  }, [adjustedReservePrice, startingPriceRatio, overrides?.startingPrice]);

  // Unified sale probability based on current reserve ratio - used by both panels
  const unifiedSaleProbability = useMemo(() => {
    return calculateUnifiedSaleProbability(reservePriceRatio);
  }, [reservePriceRatio]);

  const adjustedBuyNowPrice = useMemo(() => {
    if (overrides?.buyNowPrice) return overrides.buyNowPrice;
    return Math.round((adjustedReservePrice * 1.10) / 100) * 100;
  }, [adjustedReservePrice, overrides?.buyNowPrice]);

  const effectiveConfidenceScore = useMemo(() => {
    if (overrides?.confidence !== undefined) return overrides.confidence / 100;
    return effectiveConfidence;
  }, [effectiveConfidence, overrides?.confidence]);

  const handleAIEnhancement = (enhancement: AIEnhancementResult) => {
    setAiEnhancement(enhancement);
    toast.success('AI enhancements applied');
  };

  const handleExportPDF = async () => {
    if (!reportRef.current) return;
    
    setIsExporting(true);
    try {
      const canvas = await html2canvas(reportRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      const imgX = (pdfWidth - imgWidth * ratio) / 2;
      const imgY = 10;
      
      pdf.addImage(imgData, 'PNG', imgX, imgY, imgWidth * ratio, imgHeight * ratio);
      pdf.save(`valuation-report-${Date.now()}.pdf`);
      
      toast.success("PDF exported successfully");
    } catch (error) {
      console.error('PDF export error:', error);
      toast.error("Failed to export PDF");
    } finally {
      setIsExporting(false);
    }
  };

  // Use real data count instead of mock

  const getReasonablenessConfig = (status: ReasonablenessScore['status']) => {
    switch (status) {
      case 'reasonable':
        return {
          label: 'Reasonable',
          variant: 'default' as const,
          bgClass: 'bg-emerald-500/10 border-emerald-500/20',
          textClass: 'text-emerald-600 dark:text-emerald-400',
          Icon: CheckCircle2
        };
      case 'optimistic':
        return {
          label: 'Optimistic',
          variant: 'secondary' as const,
          bgClass: 'bg-amber-500/10 border-amber-500/20',
          textClass: 'text-amber-600 dark:text-amber-400',
          Icon: AlertTriangle
        };
      case 'aggressive':
        return {
          label: 'Aggressive – Low Probability',
          variant: 'destructive' as const,
          bgClass: 'bg-red-500/10 border-red-500/20',
          textClass: 'text-red-600 dark:text-red-400',
          Icon: XCircle
        };
    }
  };

  return (
    <div className="space-y-8 animate-scale-in" ref={reportRef}>
      {/* Model Version Badge - Shows which model generated this valuation */}
      <div className="flex items-center justify-between">
        <ModelVersionBadge showDetails />
        {aiEnhancement && <AIEnhancedBadge tooltip="Price refined with AI insights" />}
      </div>

      {/* Inspector Override Banner */}
      {overrides && (
        <div className="flex items-center justify-between p-3 rounded-xl border border-amber-500/30 bg-amber-500/5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-500" />
            <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
              Valuer override active — prices below reflect your selection
            </p>
          </div>
          {onResetOverrides && (
            <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={onResetOverrides}>
              <RotateCcw className="mr-1 h-3 w-3" />
              Reset
            </Button>
          )}
        </div>
      )}

      {result.assetCategory === 'scrap' && (
        <div className="relative rounded-2xl border-2 border-destructive/40 bg-destructive/5 p-5 overflow-hidden">
          <div className="flex items-center gap-4">
            <div className="flex-shrink-0 h-16 w-16 rounded-full border-4 border-destructive/60 flex items-center justify-center rotate-[-12deg]">
              <span className="text-destructive font-black text-xs uppercase tracking-wider leading-tight text-center">SCRAP</span>
            </div>
            <div>
              <h3 className="text-lg font-bold text-destructive">Scrap Vehicle</h3>
              <p className="text-sm text-muted-foreground">
                This vehicle is flagged for scrap sale. Valuation reflects flat-rate scrap pricing (€800–€1,500) rather than market value.
              </p>
            </div>
          </div>
          {/* Watermark stamp */}
          <div className="absolute top-1/2 right-8 -translate-y-1/2 rotate-[-18deg] opacity-[0.07] pointer-events-none select-none">
            <span className="text-destructive font-black text-[80px] uppercase tracking-[0.2em]">SCRAP</span>
          </div>
        </div>
      )}

      {/* Header Stats Row - Four Price Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Original MSRP / Baseline Card */}
        <div className="bg-gradient-to-br from-blue-500/5 to-blue-500/10 rounded-2xl border border-blue-500/20 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-blue-500/20">
              <Scale className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Original MSRP
              </p>
              <p className="text-xs text-muted-foreground">New list price</p>
            </div>
          </div>
          <p className="text-2xl lg:text-3xl font-bold font-mono tracking-tight text-blue-600 dark:text-blue-400">
            €{(result.baselineInfo?.originalPrice || DEFAULT_BASELINE_PRICE).toLocaleString()}
          </p>
          <div className="flex items-center gap-2 mt-3">
            <Badge 
              variant={result.baselineInfo?.source === 'database' ? 'default' : result.baselineInfo?.source === 'ai' ? 'secondary' : 'outline'} 
              className="text-xs"
            >
              {result.baselineInfo?.source === 'database' ? 'DB' : result.baselineInfo?.source === 'ai' ? 'AI' : 'Est'}
            </Badge>
            <span className="text-xs text-muted-foreground">
              {((result.baselineInfo?.confidence || 0.5) * 100).toFixed(0)}%
            </span>
          </div>
        </div>

        {/* Starting Price Card */}
        <div className="bg-gradient-to-br from-amber-500/5 to-amber-500/10 rounded-2xl border border-amber-500/20 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-amber-500/20">
              <Gavel className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Starting Price
              </p>
              <p className="text-xs text-muted-foreground">Opening bid</p>
            </div>
          </div>
          <p className="text-2xl lg:text-3xl font-bold font-mono tracking-tight text-amber-600 dark:text-amber-400">
            €{adjustedStartingPrice.toLocaleString()}
          </p>
          <p className="text-xs text-muted-foreground mt-3">
            {(startingPriceRatio * 100).toFixed(0)}% of reserve
          </p>
        </div>

        {/* Reserve Price Card */}
        <div className="bg-card rounded-2xl border-2 border-primary/30 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Lock className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Reserve Price
              </p>
              <p className="text-xs text-muted-foreground">Hidden minimum</p>
            </div>
          </div>
          <p className="text-2xl lg:text-3xl font-bold font-mono tracking-tight text-foreground">
            €{adjustedReservePrice.toLocaleString()}
          </p>
          <p className="text-xs text-muted-foreground mt-3">
            €{result.priceRange.low.toLocaleString()} – €{result.priceRange.high.toLocaleString()}
          </p>
        </div>

        {/* Buy Now Price Card */}
        <div className="bg-gradient-to-br from-emerald-500/5 to-emerald-500/10 rounded-2xl border border-emerald-500/20 p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="p-2 rounded-lg bg-emerald-500/20">
              <TrendingUp className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-muted-foreground">
                Buy Now / Auction End Price
              </p>
              <p className="text-xs text-muted-foreground">Instant purchase</p>
            </div>
          </div>
          <p className="text-2xl lg:text-3xl font-bold font-mono tracking-tight text-emerald-600 dark:text-emerald-400">
            €{adjustedBuyNowPrice.toLocaleString()}
          </p>
          <p className="text-xs text-muted-foreground mt-3">
            110% of reserve
          </p>
        </div>
      </div>

      {/* Champion-Challenger Strategy Comparison */}
      {(result as any).strategies && (result as any).strategies.length > 0 && (
        <div className="bg-card rounded-2xl border border-border p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-primary/10">
              <Scale className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="text-lg font-semibold">Valuer Override</h3>
              <p className="text-xs text-muted-foreground">
                Select a strategy to use as your valuation driver. Click any card to override the displayed prices.
              </p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {((result as any).strategies as ValuationStrategy[]).map((strategy) => {
              const isSelected = overrides?.reservePrice === strategy.reservePrice && strategy.reservePrice > 0;
              const isModelWinner = strategy.isWinner && !overrides?.reservePrice;
              const isHighlighted = isSelected || isModelWinner;
              return (
              <button
                type="button" 
                key={strategy.id}
                disabled={strategy.reservePrice <= 0}
                onClick={() => {
                  if (strategy.reservePrice > 0 && onSelectStrategy) {
                    onSelectStrategy(strategy.id);
                  }
                }}
                className={`relative p-4 rounded-xl border-2 transition-all text-left w-full ${
                  isHighlighted 
                    ? 'border-primary bg-primary/5 shadow-md' 
                    : strategy.reservePrice > 0 
                      ? 'border-border bg-muted/20 hover:border-primary/40 cursor-pointer' 
                      : 'border-border/50 bg-muted/10 opacity-60 cursor-not-allowed'
                }`}
              >
                {isSelected && (
                  <Badge className="absolute -top-2.5 left-3 text-[10px] bg-amber-500">
                    ★ Valuer Override
                  </Badge>
                )}
                {isModelWinner && !isSelected && (
                  <Badge className="absolute -top-2.5 left-3 text-[10px]">
                    ★ Model Selection
                  </Badge>
                )}
                <div className="flex items-center gap-2 mb-3 mt-1">
                  <div className={`p-1.5 rounded-md ${
                    strategy.id === 'msrp' ? 'bg-blue-500/10' : 
                    strategy.id === 'comparable' ? 'bg-emerald-500/10' : 
                    'bg-purple-500/10'
                  }`}>
                    {strategy.id === 'msrp' ? (
                      <Calculator className={`w-4 h-4 text-blue-500`} />
                    ) : strategy.id === 'comparable' ? (
                      <Database className={`w-4 h-4 text-emerald-500`} />
                    ) : (
                      <Sparkles className={`w-4 h-4 text-purple-500`} />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{strategy.name}</p>
                    {strategy.dataPoints !== undefined && strategy.dataPoints > 0 && (
                      <p className="text-[10px] text-muted-foreground">{strategy.dataPoints} data points</p>
                    )}
                  </div>
                </div>
                
                {strategy.reservePrice > 0 ? (
                  <>
                    <p className={`text-xl font-bold font-mono ${isHighlighted ? 'text-foreground' : 'text-muted-foreground'}`}>
                      €{strategy.reservePrice.toLocaleString()}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                      <Gauge className="w-3 h-3 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">
                        {(strategy.confidence * 100).toFixed(0)}% confidence
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground mt-2 line-clamp-2">
                      {strategy.description}
                    </p>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground italic mt-1">
                    {strategy.reasoning}
                  </p>
                )}
              </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Price Calculation Breakdown */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-2 rounded-lg bg-primary/10">
            <Calculator className="w-5 h-5 text-primary" />
          </div>
          <h3 className="text-lg font-semibold">Price Calculation Breakdown</h3>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Step 1: Baseline */}
          <div className="space-y-3 p-4 bg-muted/30 rounded-xl">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">Step 1</Badge>
              <span className="text-sm font-medium">Baseline Price</span>
            </div>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Original MSRP</span>
                <span className="font-mono font-medium">€{(result.baselineInfo?.originalPrice || DEFAULT_BASELINE_PRICE).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Source</span>
                <Badge variant="outline" className="text-[10px]">
                  {result.baselineInfo?.source === 'database' ? 'DB' : result.baselineInfo?.source === 'ai' ? 'AI' : 'Est'}
                </Badge>
              </div>
            </div>
          </div>

          {/* Step 2: Adjustments */}
          <div className="space-y-3 p-4 bg-muted/30 rounded-xl">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">Step 2</Badge>
              <span className="text-sm font-medium">Apply Adjustments</span>
            </div>
            <div className="space-y-1.5 text-xs">
              {result.factors.slice(0, 4).map((factor, i) => (
                <div key={i} className="flex justify-between items-center">
                  <span className="text-muted-foreground truncate mr-2">{factor.name}</span>
                  <span className={`font-mono ${factor.impact === 'positive' ? 'text-emerald-600' : factor.impact === 'negative' ? 'text-red-600' : 'text-muted-foreground'}`}>
                    {factor.impact === 'positive' ? '+' : factor.impact === 'negative' ? '-' : ''}
                    {factor.currencyContribution ? `€${Math.abs(factor.currencyContribution).toLocaleString()}` : `${Math.round(factor.weight * 100)}%`}
                  </span>
                </div>
              ))}
              {result.factors.length > 4 && (
                <p className="text-[10px] text-muted-foreground italic">+{result.factors.length - 4} more factors</p>
              )}
            </div>
          </div>

          {/* Step 3: Final Prices */}
          <div className="space-y-3 p-4 bg-primary/5 rounded-xl border border-primary/20">
            <div className="flex items-center gap-2">
              <Badge variant="default" className="text-xs">Result</Badge>
              <span className="text-sm font-medium">Final Prices</span>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Reserve Price</span>
                <span className="font-mono font-bold">€{adjustedReservePrice.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Starting ({(startingPriceRatio * 100).toFixed(0)}%)</span>
                <span className="font-mono font-medium text-amber-600">€{adjustedStartingPrice.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Buy Now (est.)</span>
                <span className="font-mono font-medium text-emerald-600">€{adjustedBuyNowPrice.toLocaleString()}</span>
              </div>
            </div>
          </div>
        </div>
        
        {/* Depreciation Formula */}
        <div className="mt-4 pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            <span className="font-medium">Formula:</span> Reserve = MSRP × Age Factor × Mileage Factor × Condition × Euro Standard × Market Adjustments
          </p>
        </div>
      </div>

      {/* Confidence & Data Points Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* AI Enhancement Button */}
        {busData && (
          <div className="flex items-center justify-center bg-card rounded-xl border border-border px-5 py-4">
            <AIValuationEnhancer
              busData={busData}
              currentPrice={result.recommendedReservePrice}
              onEnhancementComplete={handleAIEnhancement}
            />
          </div>
        )}

        {/* Confidence Meter */}
        <div className="flex items-center gap-4 bg-card rounded-xl border border-border px-5 py-4">
          <Gauge className="w-10 h-10 text-primary" />
          <div>
            <p className="text-xs text-muted-foreground">Confidence</p>
            <p className="text-lg font-semibold">{(effectiveConfidenceScore * 100).toFixed(0)}%</p>
          </div>
        </div>
        
        {/* Data Points Badge */}
        <div className="flex items-center gap-3 bg-card rounded-xl border border-border px-5 py-4">
          <Database className="w-8 h-8 text-primary" />
          <div>
            <p className="text-xs text-muted-foreground">Data Points</p>
            {isLoadingData ? (
              <p className="text-sm font-medium flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                Loading...
              </p>
            ) : (
              <p className="text-sm font-medium">
                {realComparables.length > 0 ? (
                  `${realComparables.length} matching sales`
                ) : (
                  `${dataPointsCount} records available`
                )}
              </p>
            )}
          </div>
        </div>
        
        {/* Market Insights */}
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Demand</span>
              <Badge variant={result.marketInsights.demandLevel === 'high' ? 'default' : 'secondary'} className="capitalize text-xs">
                {result.marketInsights.demandLevel}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Competition</span>
              <Badge variant="outline" className="capitalize text-xs">
                {result.marketInsights.competitionLevel}
              </Badge>
            </div>
            {aiEnhancement && (
              <AIEnhancedBadge tooltip="Price refined with AI insights" />
            )}
          </div>
        </div>
      </div>


      {/* Market Position - Full Width */}
      <MarketPositionChart 
        currentPrice={adjustedReservePrice}
        make={busData?.make}
        model={busData?.model}
        year={busData?.year}
      />

      {/* Dual Strategy Methodology Header */}
      <div className="bg-card rounded-2xl border border-border p-6">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Scale className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="text-lg font-semibold mb-1">Dual-Strategy Pricing Comparison</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              We present two complementary reserve pricing approaches side by side. <strong>Reserve Strategy & Trade-off Analysis</strong> uses 
              real-time market calibration from comparable listings to model sale timelines and buyer segmentation. <strong>Academic Reserve Pricing</strong> applies 
              peer-reviewed auction theory (Han et al., 2021) to model bidder competition and reference price psychology. Both panels are fully 
              synchronised — adjusting the slider or selecting a strategy in either one updates the other — allowing you to see how the same 
              pricing decision affects both market-based and research-based outcomes simultaneously.
            </p>
          </div>
        </div>
      </div>

      {/* Reserve Strategy & Academic Pricing Side by Side */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <ReserveStrategyMatrix
          recommendedReservePrice={result.recommendedReservePrice}
          strategyValue={strategyValue}
          onStrategyChange={(value) => {
            setStrategyValue(value);
            // Use linear mapping from slider to ratio for consistent sync
            const ratio = sliderToRatio(value[0]);
            setReservePriceRatio(ratio);
          }}
          comparablesCount={realComparables.length}
          make={busData?.make}
          year={busData?.year}
        />
        
        <AcademicReservePricingPanel
          mlValuation={result.recommendedReservePrice}
          reservePriceRatio={reservePriceRatio}
          onReservePriceRatioChange={(ratio) => {
            setReservePriceRatio(ratio);
            // Use linear mapping from ratio to slider for consistent sync
            setStrategyValue([Math.max(0, Math.min(100, ratioToSlider(ratio)))]);
          }}
          startingPriceRatio={startingPriceRatio}
          onStartingPriceRatioChange={(ratio) => setStartingPriceRatio(Math.min(ratio, 0.99))}
          sellerAskPrice={result.reasonablenessScore?.sellerAsk}
          unifiedSaleProbability={unifiedSaleProbability}
        />
      </div>


      {/* Feature Influence Analysis & Predictor Bubble Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <FeatureInfluencePanel factors={result.factors} basePrice={adjustedReservePrice} />
        <PredictorBubbleChart factors={result.factors} />
      </div>

      {/* Why This Price - Transparency */}
      <div className="bg-card rounded-2xl border border-border p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-amber-500/10">
              <Lightbulb className="w-5 h-5 text-amber-500" />
            </div>
            <h3 className="text-lg font-semibold">Why This Price?</h3>
          </div>
          
          <div className="bg-gradient-to-br from-amber-500/5 to-orange-500/5 rounded-xl p-5 border border-amber-500/20">
            <p className="text-sm leading-relaxed text-foreground/90">
              {result.reasoning}
            </p>
            
            <div className="mt-4 pt-4 border-t border-amber-500/20 space-y-2">
              {result.factors.filter(f => f.impact !== 'neutral').slice(0, 4).map((factor, i) => (
                <div key={i} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    {factor.impact === 'positive' ? (
                      <span className="text-emerald-500">↑</span>
                    ) : (
                      <span className="text-red-500">↓</span>
                    )}
                    <span className="text-muted-foreground">
                      {factor.impact === 'positive' ? 'Increases:' : 'Decreases:'} {factor.name}
                    </span>
                  </div>
                  <span className={`font-mono ${
                    (factor.currencyContribution || 0) > 0 ? 'text-emerald-500' : 'text-red-500'
                  }`}>
                    {(factor.currencyContribution || 0) > 0 ? '+' : ''}€{(factor.currencyContribution || 0).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

      {/* Comparable Sales Section */}
      <div className="bg-card rounded-2xl border border-border p-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Scale className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Comparable Sales</h2>
              <p className="text-sm text-muted-foreground">
                {realComparables.length > 0 
                  ? 'Real transactions from your database'
                  : 'Recent transactions supporting this valuation'}
              </p>
            </div>
          </div>
          {realComparables.length === 0 && !isLoadingData && (
            <Badge variant="outline" className="text-amber-600 border-amber-500/30">
              <AlertTriangle className="w-3 h-3 mr-1" />
              No matching data - using estimates
            </Badge>
          )}
        </div>
        
        {isLoadingData ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : displayComparables.length > 0 ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Vehicle</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Year</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Mileage</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Price</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">vs Reserve</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Match</th>
                    <th className="text-left py-3 px-4 text-sm font-medium text-muted-foreground">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {displayComparables.map((comp, index) => {
                    const isAIComp = aiEnhancement?.aiComparables?.includes(comp);
                    const similarityScore = comp.similarityScore || 0;
                    const matchDetails = comp.matchDetails;
                    
                    // Determine match quality badge
                    let matchBadge: { label: string; className: string };
                    if (similarityScore >= 80) {
                      matchBadge = { label: 'Excellent', className: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300' };
                    } else if (similarityScore >= 60) {
                      matchBadge = { label: 'Good', className: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' };
                    } else if (similarityScore >= 40) {
                      matchBadge = { label: 'Fair', className: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300' };
                    } else {
                      matchBadge = { label: 'Weak', className: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' };
                    }
                    
                    return (
                      <tr 
                        key={index} 
                        className={`border-b border-border/50 transition-colors ${
                          isAIComp ? 'bg-primary/5 hover:bg-primary/10' : 'hover:bg-muted/30'
                        }`}
                      >
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{comp.vehicle}</span>
                            {isAIComp && <PolarisIcon className="w-4 h-4" />}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm">{comp.year}</span>
                            {matchDetails && matchDetails.yearDiff > 0 && (
                              <span className={`text-xs ${matchDetails.yearDiff <= 2 ? 'text-muted-foreground' : 'text-amber-500'}`}>
                                (±{matchDetails.yearDiff}y)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-sm">{comp.mileage.toLocaleString()} km</span>
                            {matchDetails && matchDetails.mileageDiffPercent > 10 && (
                              <span className={`text-xs ${matchDetails.mileageDiffPercent <= 30 ? 'text-muted-foreground' : 'text-amber-500'}`}>
                                (±{matchDetails.mileageDiffPercent}%)
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-mono font-semibold text-primary">
                            €{comp.soldPrice.toLocaleString()}
                          </span>
                        </td>
                        <td className="py-4 px-4">
                          {(() => {
                            const diff = comp.soldPrice - adjustedReservePrice;
                            const pct = ((diff / adjustedReservePrice) * 100).toFixed(0);
                            return (
                              <span className={`font-mono text-sm font-medium ${
                                diff >= 0 ? 'text-emerald-600' : 'text-red-500'
                              }`}>
                                {diff >= 0 ? '+' : ''}{pct}%
                              </span>
                            );
                          })()}
                        </td>
                        <td className="py-4 px-4">
                          <div className="flex flex-col gap-1">
                            <Badge variant="secondary" className={`text-xs ${matchBadge.className}`}>
                              {matchBadge.label} ({similarityScore}%)
                            </Badge>
                            {matchDetails && (
                              <div className="flex gap-1">
                                {matchDetails.makeMatch && (
                                  <span className="text-[10px] px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-600">Make ✓</span>
                                )}
                                {matchDetails.modelMatch && (
                                  <span className="text-[10px] px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-600">Model ✓</span>
                                )}
                                {matchDetails.euroNormMatch && (
                                  <span className="text-[10px] px-1 py-0.5 rounded bg-emerald-500/10 text-emerald-600">Euro ✓</span>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          {isAIComp ? (
                            <AIEnhancedBadge />
                          ) : (
                            <div className="flex flex-col gap-1">
                              <Badge variant="outline" className="text-xs">
                                {comp.source}
                              </Badge>
                              <span className="text-xs text-muted-foreground">
                                {new Date(comp.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: '2-digit' })}
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            
            <div className="mt-4 pt-4 border-t border-border">
              <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                {(() => {
                  const avgPrice = Math.round(displayComparables.reduce((sum, c) => sum + c.soldPrice, 0) / displayComparables.length);
                  const avgDiff = ((avgPrice - adjustedReservePrice) / adjustedReservePrice * 100).toFixed(0);
                  return (
                    <span>
                      Avg comp price: <span className="font-mono font-medium text-foreground">€{avgPrice.toLocaleString()}</span>
                      <span className={`ml-1 font-mono ${Number(avgDiff) >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                        ({Number(avgDiff) >= 0 ? '+' : ''}{avgDiff}% vs reserve)
                      </span>
                    </span>
                  );
                })()}
                <span>• {displayComparables.length} comparable sales found</span>
                {displayComparables.filter(c => (c.similarityScore || 0) >= 60).length > 0 && (
                  <span className="text-emerald-600">
                    • {displayComparables.filter(c => (c.similarityScore || 0) >= 60).length} good+ matches
                  </span>
                )}
                {aiEnhancement && (
                  <span className="ml-2">
                    (includes <PolarisIcon className="inline w-3 h-3 mx-1" /> AI-sourced data)
                  </span>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <Database className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No comparable sales found in database</p>
            <p className="text-sm mt-1">Import historical auction data to improve valuations</p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex justify-center gap-4 pt-4">
        <Button variant="outline" onClick={onReset} size="lg">
          Start New Valuation
        </Button>
        <Button size="lg" onClick={handleExportPDF} disabled={isExporting}>
          {isExporting ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Exporting...
            </>
          ) : (
            <>
              <Download className="w-4 h-4 mr-2" />
              Export PDF
            </>
          )}
        </Button>
      </div>
    </div>
  );
}

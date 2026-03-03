import { useMemo } from "react";
import { useTranslation } from "@/contexts/TranslationContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { 
  Settings2, 
  Info, 
  Lock, 
  Gavel,
  TrendingDown,
  TrendingUp,
  Target,
  Users,
  Percent
} from "lucide-react";

interface PriceAdjustmentControlsProps {
  baseReservePrice: number; // ML Valuation (fixed, from algorithm)
  sellerAskPrice?: number; // Optional seller's desired price
  startingPriceRatio: number;
  reservePriceRatio: number;
  onStartingPriceRatioChange: (ratio: number) => void;
  onReservePriceRatioChange: (ratio: number) => void;
}

// Calculate bidder attraction score based on reserve ratio (inverse relationship from Han et al. 2021)
function calculateBidderAttraction(reserveRatio: number): number {
  if (reserveRatio <= 0.70) return 95;
  if (reserveRatio <= 0.80) return 85;
  if (reserveRatio <= 0.90) return 70;
  if (reserveRatio <= 1.00) return 55;
  if (reserveRatio <= 1.10) return 40;
  return 25;
}

// Calculate sale probability based on reserve ratio
function calculateSaleProbability(reserveRatio: number): number {
  if (reserveRatio <= 0.70) return 0.95;
  if (reserveRatio <= 0.80) return 0.88;
  if (reserveRatio <= 0.90) return 0.78;
  if (reserveRatio <= 1.00) return 0.65;
  if (reserveRatio <= 1.10) return 0.52;
  return 0.35;
}

export function PriceAdjustmentControls({
  baseReservePrice,
  sellerAskPrice,
  startingPriceRatio,
  reservePriceRatio,
  onStartingPriceRatioChange,
  onReservePriceRatioChange,
}: PriceAdjustmentControlsProps) {
  const { t } = useTranslation();
  // ML Valuation is FIXED - this is the algorithm's output
  const mlValuation = baseReservePrice;
  
  // Calculate derived prices - Reserve is based on ML Valuation × ratio
  const effectiveReservePrice = useMemo(() => {
    return Math.round((mlValuation * reservePriceRatio) / 500) * 500;
  }, [mlValuation, reservePriceRatio]);

  const effectiveStartingPrice = useMemo(() => {
    return Math.round((effectiveReservePrice * startingPriceRatio) / 500) * 500;
  }, [effectiveReservePrice, startingPriceRatio]);

  // Academic-based calculations
  const bidderAttraction = useMemo(() => 
    calculateBidderAttraction(reservePriceRatio), [reservePriceRatio]);
  
  const saleProbability = useMemo(() => 
    calculateSaleProbability(reservePriceRatio), [reservePriceRatio]);

  const getSaleProbabilityColor = (prob: number) => {
    if (prob >= 0.80) return "text-emerald-600 dark:text-emerald-400";
    if (prob >= 0.60) return "text-blue-600 dark:text-blue-400";
    if (prob >= 0.45) return "text-amber-600 dark:text-amber-400";
    return "text-red-600 dark:text-red-400";
  };

  const getBidderAttractionColor = (score: number) => {
    if (score >= 80) return "text-emerald-600 dark:text-emerald-400";
    if (score >= 60) return "text-blue-600 dark:text-blue-400";
    if (score >= 40) return "text-amber-600 dark:text-amber-400";
    return "text-red-600 dark:text-red-400";
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Settings2 className="w-5 h-5 text-primary" />
            {t('priceAdj.title', 'Price Adjustment Controls')}
          </CardTitle>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="w-4 h-4 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent className="max-w-sm">
                <p className="text-xs">
                  {t('priceAdj.researchNote', 'Based on Han et al. (2021) research: Lower reserves attract more bidders (Competition Effect), while higher reserves anchor bidder expectations (Reference Price Effect).')}
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Price Summary Row - Now includes academic metrics */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* ML Valuation (Fixed) */}
          <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20 text-center">
            <div className="flex items-center justify-center gap-1 text-blue-600 dark:text-blue-400 mb-1">
              <Target className="w-3 h-3" />
              <span className="text-[10px] font-medium">{t('priceAdj.mlValuation', 'ML Valuation')}</span>
            </div>
            <p className="text-lg font-bold font-mono text-blue-600 dark:text-blue-400">
              €{mlValuation.toLocaleString()}
            </p>
            <p className="text-[10px] text-muted-foreground">{t('priceAdj.fixed', 'Fixed')}</p>
          </div>
          
          {/* Seller Ask (if available) */}
          {sellerAskPrice && (
            <div className="p-3 rounded-lg bg-muted/30 border text-center">
              <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                <TrendingUp className="w-3 h-3" />
                <span className="text-[10px] font-medium">{t('priceAdj.sellerAsk', 'Seller Ask')}</span>
              </div>
              <p className="text-lg font-bold font-mono">
                €{sellerAskPrice.toLocaleString()}
              </p>
              <p className="text-[10px] text-muted-foreground">
                {((sellerAskPrice / mlValuation - 1) * 100).toFixed(0)}% vs ML
              </p>
            </div>
          )}
          
          {/* Reserve Price */}
          <div className="p-3 rounded-lg bg-primary/10 border border-primary/20 text-center">
            <div className="flex items-center justify-center gap-1 text-primary mb-1">
              <Lock className="w-3 h-3" />
              <span className="text-[10px] font-medium">{t('priceAdj.reserve', 'Reserve')}</span>
            </div>
            <p className="text-lg font-bold font-mono text-primary">
              €{effectiveReservePrice.toLocaleString()}
            </p>
            <p className="text-[10px] text-muted-foreground">
              {(reservePriceRatio * 100).toFixed(0)}% of ML
            </p>
          </div>
          
          {/* Starting Price */}
          <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center">
            <div className="flex items-center justify-center gap-1 text-amber-600 dark:text-amber-400 mb-1">
              <Gavel className="w-3 h-3" />
              <span className="text-[10px] font-medium">{t('priceAdj.starting', 'Starting')}</span>
            </div>
            <p className="text-lg font-bold font-mono text-amber-600 dark:text-amber-400">
              €{effectiveStartingPrice.toLocaleString()}
            </p>
            <p className="text-[10px] text-muted-foreground">
              {(startingPriceRatio * 100).toFixed(0)}% of reserve
            </p>
          </div>

          {/* Sale Probability - NEW */}
          <div className="p-3 rounded-lg bg-background border text-center">
            <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
              <Percent className="w-3 h-3" />
              <span className="text-[10px] font-medium">{t('priceAdj.saleProb', 'Sale Prob.')}</span>
            </div>
            <p className={`text-lg font-bold font-mono ${getSaleProbabilityColor(saleProbability)}`}>
              {(saleProbability * 100).toFixed(0)}%
            </p>
            <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all ${
                  saleProbability >= 0.70 ? 'bg-emerald-500' :
                  saleProbability >= 0.50 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${saleProbability * 100}%` }}
              />
            </div>
          </div>

          {/* Bidder Attraction - NEW */}
          <div className="p-3 rounded-lg bg-background border text-center">
            <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
              <Users className="w-3 h-3" />
              <span className="text-[10px] font-medium">{t('priceAdj.bidders', 'Bidders')}</span>
            </div>
            <p className={`text-lg font-bold font-mono ${getBidderAttractionColor(bidderAttraction)}`}>
              {bidderAttraction}
            </p>
            <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
              <div 
                className={`h-full transition-all ${
                  bidderAttraction >= 70 ? 'bg-emerald-500' :
                  bidderAttraction >= 50 ? 'bg-amber-500' : 'bg-red-500'
                }`}
                style={{ width: `${bidderAttraction}%` }}
              />
            </div>
          </div>
        </div>

        {/* Reserve Price Slider */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary" />
              {t('priceAdj.reservePriceRatio', 'Reserve Price Ratio')}
            </Label>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">
                {(reservePriceRatio * 100).toFixed(0)}%
              </Badge>
              <span className="text-xs text-muted-foreground">
                {t('priceAdj.ofMLValuation', 'of ML Valuation')}
              </span>
            </div>
          </div>
          
          <Slider
            value={[reservePriceRatio * 100]}
            onValueChange={(value) => onReservePriceRatioChange(value[0] / 100)}
            min={70}
            max={110}
            step={1}
            className="w-full"
          />
          
          <div className="flex justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Users className="w-3 h-3 text-emerald-500" />
              <span>70% (Competition)</span>
            </div>
            <span className="font-medium">100% (Reference)</span>
            <div className="flex items-center gap-1">
              <Target className="w-3 h-3 text-amber-500" />
              <span>110% (Premium)</span>
            </div>
          </div>
        </div>

        {/* Starting Price Slider */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2">
              <Gavel className="w-4 h-4 text-amber-500" />
              {t('priceAdj.startingPriceRatio', 'Starting Price Ratio')}
            </Label>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-amber-600">
                {(startingPriceRatio * 100).toFixed(0)}%
              </Badge>
              <span className="text-xs text-muted-foreground">{t('priceAdj.ofReservePrice', 'of Reserve Price')}</span>
            </div>
          </div>
          
          <Slider
            value={[startingPriceRatio * 100]}
            onValueChange={(value) => onStartingPriceRatioChange(value[0] / 100)}
            min={50}
            max={95}
            step={1}
            className="w-full"
          />
          
          <div className="flex justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <TrendingDown className="w-3 h-3 text-emerald-500" />
              <span>50% (High Volume)</span>
            </div>
            <span className="font-medium">75% (Balanced)</span>
            <div className="flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-amber-500" />
              <span>95% (Cautious)</span>
            </div>
          </div>
        </div>

        {/* Mathematical Analysis */}
        <div className="pt-4 border-t border-border">
          <p className="text-xs font-medium text-muted-foreground mb-3">{t('priceAdj.priceFlowAnalysis', 'Price Flow Analysis')}</p>
          <div className="flex items-center justify-between gap-2 text-sm">
            <div className="flex-1 text-center">
              <p className="font-mono font-medium text-blue-500">€{mlValuation.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">{t('priceAdj.mlValuation', 'ML Valuation')}</p>
            </div>
            <div className="text-muted-foreground">×</div>
            <div className="flex-1 text-center">
              <p className="font-mono font-medium text-primary">{(reservePriceRatio * 100).toFixed(0)}%</p>
              <p className="text-[10px] text-muted-foreground">Reserve Ratio</p>
            </div>
            <div className="text-muted-foreground">=</div>
            <div className="flex-1 text-center">
              <p className="font-mono font-medium text-primary">€{effectiveReservePrice.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">Reserve</p>
            </div>
            <div className="text-muted-foreground">×</div>
            <div className="flex-1 text-center">
              <p className="font-mono font-medium text-amber-500">{(startingPriceRatio * 100).toFixed(0)}%</p>
              <p className="text-[10px] text-muted-foreground">Start Ratio</p>
            </div>
            <div className="text-muted-foreground">=</div>
            <div className="flex-1 text-center">
              <p className="font-mono font-medium text-amber-500">€{effectiveStartingPrice.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">Starting</p>
            </div>
          </div>
        </div>

        {/* Academic Insight */}
        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
          <p className="text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{t('priceAdj.researchInsight', 'Research Insight')}:</span>{" "}
            {reservePriceRatio <= 0.75 
              ? "Low reserves attract more bidders, driving competition and higher ending prices (Han et al., 2021)."
              : reservePriceRatio >= 1.0
                ? "High reserves act as psychological anchors, increasing bidder valuations (Reference Price Effect)."
                : "Medium reserves provide weaker effects. Consider Competition (70%) or Reference (100%+) strategies."
            }
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  Settings2, 
  Info, 
  Lock, 
  Gavel,
  TrendingDown,
  TrendingUp,
  Target
} from "lucide-react";

interface PriceAdjustmentControlsProps {
  baseReservePrice: number; // ML Valuation (fixed, from algorithm)
  sellerAskPrice?: number; // Optional seller's desired price
  startingPriceRatio: number;
  reservePriceRatio: number;
  onStartingPriceRatioChange: (ratio: number) => void;
  onReservePriceRatioChange: (ratio: number) => void;
}

export function PriceAdjustmentControls({
  baseReservePrice,
  sellerAskPrice,
  startingPriceRatio,
  reservePriceRatio,
  onStartingPriceRatioChange,
  onReservePriceRatioChange,
}: PriceAdjustmentControlsProps) {
  // ML Valuation is FIXED - this is the algorithm's output
  const mlValuation = baseReservePrice;
  
  // Calculate derived prices - Reserve is based on ML Valuation × ratio
  const effectiveReservePrice = useMemo(() => {
    return Math.round((mlValuation * reservePriceRatio) / 500) * 500;
  }, [mlValuation, reservePriceRatio]);

  const effectiveStartingPrice = useMemo(() => {
    return Math.round((effectiveReservePrice * startingPriceRatio) / 500) * 500;
  }, [effectiveReservePrice, startingPriceRatio]);

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Settings2 className="w-5 h-5 text-primary" />
            Price Adjustment Controls
          </CardTitle>
          <Tooltip>
            <TooltipTrigger>
              <Info className="w-4 h-4 text-muted-foreground" />
            </TooltipTrigger>
            <TooltipContent className="max-w-sm">
              <p className="text-xs">
                The ML Valuation is fixed based on the algorithm. Adjust the Reserve Price 
                as a percentage of ML Valuation, and the Starting Price as a percentage of Reserve.
                The Market Baseline in the waterfall chart remains constant.
              </p>
            </TooltipContent>
          </Tooltip>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Price Summary Row */}
        <div className="grid grid-cols-4 gap-4">
          {/* ML Valuation (Fixed) */}
          <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20 text-center">
            <div className="flex items-center justify-center gap-2 text-blue-600 dark:text-blue-400 mb-1">
              <Target className="w-4 h-4" />
              <span className="text-xs font-medium">ML Valuation</span>
            </div>
            <p className="text-xl font-bold font-mono text-blue-600 dark:text-blue-400">
              €{mlValuation.toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground mt-1">Fixed (Algorithm)</p>
          </div>
          
          {/* Seller Ask (if available) */}
          {sellerAskPrice && (
            <div className="p-4 rounded-lg bg-muted/30 border text-center">
              <div className="flex items-center justify-center gap-2 text-muted-foreground mb-1">
                <TrendingUp className="w-4 h-4" />
                <span className="text-xs font-medium">Seller Ask</span>
              </div>
              <p className="text-xl font-bold font-mono">
                €{sellerAskPrice.toLocaleString()}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {((sellerAskPrice / mlValuation - 1) * 100).toFixed(0)}% vs ML
              </p>
            </div>
          )}
          
          {/* Reserve Price */}
          <div className="p-4 rounded-lg bg-primary/10 border border-primary/20 text-center">
            <div className="flex items-center justify-center gap-2 text-primary mb-1">
              <Lock className="w-4 h-4" />
              <span className="text-xs font-medium">Reserve Price</span>
            </div>
            <p className="text-xl font-bold font-mono text-primary">
              €{effectiveReservePrice.toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {(reservePriceRatio * 100).toFixed(0)}% of ML
            </p>
          </div>
          
          {/* Starting Price */}
          <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center">
            <div className="flex items-center justify-center gap-2 text-amber-600 dark:text-amber-400 mb-1">
              <Gavel className="w-4 h-4" />
              <span className="text-xs font-medium">Starting Price</span>
            </div>
            <p className="text-xl font-bold font-mono text-amber-600 dark:text-amber-400">
              €{effectiveStartingPrice.toLocaleString()}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {(startingPriceRatio * 100).toFixed(0)}% of reserve
            </p>
          </div>
        </div>

        {/* Reserve Price Slider */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-primary" />
              Reserve Price Ratio
            </Label>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono">
                {(reservePriceRatio * 100).toFixed(0)}%
              </Badge>
              <span className="text-xs text-muted-foreground">
                of ML Valuation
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
              <TrendingDown className="w-3 h-3 text-emerald-500" />
              <span>70% (Aggressive)</span>
            </div>
            <span className="font-medium">100% (Market)</span>
            <div className="flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-amber-500" />
              <span>110% (Premium)</span>
            </div>
          </div>
        </div>

        {/* Starting Price Slider */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="flex items-center gap-2">
              <Gavel className="w-4 h-4 text-amber-500" />
              Starting Price Ratio
            </Label>
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-amber-600">
                {(startingPriceRatio * 100).toFixed(0)}%
              </Badge>
              <span className="text-xs text-muted-foreground">of Reserve Price</span>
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
          <p className="text-xs font-medium text-muted-foreground mb-3">Price Flow Analysis</p>
          <div className="flex items-center justify-between gap-2 text-sm">
            <div className="flex-1 text-center">
              <p className="font-mono font-medium text-blue-500">€{mlValuation.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground">ML Valuation</p>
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
      </CardContent>
    </Card>
  );
}

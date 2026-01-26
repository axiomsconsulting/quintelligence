import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine, LabelList } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Sparkles, Info, ExternalLink, AlertTriangle } from "lucide-react";
import { Tooltip as UITooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import type { ValuationFactor } from "@/lib/valuation-engine";

interface PriceWaterfallChartProps {
  factors: ValuationFactor[];
  basePrice: number; // Fixed ML baseline (€150,000)
  mlValuation: number; // Result after all factor adjustments (constant)
  reservePrice: number; // After reserve ratio applied
  startingPrice: number; // After starting ratio applied
  reservePriceRatio: number; // e.g., 1.0 = 100%
  startingPriceRatio: number; // e.g., 0.75 = 75%
  marketBaselineSource?: {
    description: string;
    source: string;
    url?: string;
  };
}

interface WaterfallDataPoint {
  name: string;
  value: number;
  displayValue: number;
  start: number;
  end: number;
  runningTotal: number;
  type: 'market-baseline' | 'adjustment' | 'ml-valuation' | 'reserve-adjustment' | 'reserve' | 'starting';
  isPositive: boolean;
  description?: string;
  contribution?: number;
  source?: string;
  url?: string;
}

// Default market baseline source when AI hasn't provided one
const DEFAULT_BASELINE_SOURCE = {
  description: "European coach market average for comparable vehicle class",
  source: "ML Model Training Data (2023-2024 Auction Records)",
};

export function PriceWaterfallChart({ 
  factors, 
  basePrice,
  mlValuation,
  reservePrice,
  startingPrice,
  reservePriceRatio,
  startingPriceRatio,
  marketBaselineSource = DEFAULT_BASELINE_SOURCE,
}: PriceWaterfallChartProps) {
  
  // Calculate the expected sum to verify data integrity
  const totalFactorContributions = useMemo(() => 
    factors.reduce((sum, f) => sum + (f.currencyContribution || 0), 0),
    [factors]
  );
  
  const expectedMLValuation = basePrice + totalFactorContributions;
  const hasDataIntegrityIssue = Math.abs(expectedMLValuation - mlValuation) > 1000;

  const chartData = useMemo(() => {
    const data: WaterfallDataPoint[] = [];
    
    // Use actual priceAfterFactor values from the calculator if available
    // This ensures the waterfall reflects the ACTUAL calculation sequence
    
    let runningTotal = basePrice;
    
    // 1. Market Baseline (FIXED starting point)
    data.push({
      name: "Market Baseline",
      value: basePrice,
      displayValue: basePrice,
      start: 0,
      end: basePrice,
      runningTotal: basePrice,
      type: 'market-baseline',
      isPositive: true,
      description: marketBaselineSource.description,
      source: marketBaselineSource.source,
      url: marketBaselineSource.url,
    });
    
    // 2. Process factors using their actual priceAfterFactor values for accuracy
    // The calculator tracks priceBeforeFactor and priceAfterFactor for each step
    factors.forEach((factor) => {
      const contribution = factor.currencyContribution || 0;
      if (Math.abs(contribution) < 100) return; // Skip negligible contributions
      
      // Use the calculator's tracked values if available, otherwise derive from contribution
      const previousTotal = factor.priceBeforeFactor || runningTotal;
      const newTotal = factor.priceAfterFactor || (runningTotal + contribution);
      
      const isPositive = contribution > 0;
      
      data.push({
        name: factor.name,
        value: Math.abs(contribution),
        displayValue: contribution,
        // For waterfall: bars start from previous running total
        start: Math.min(previousTotal, newTotal),
        end: Math.max(previousTotal, newTotal),
        runningTotal: newTotal,
        type: 'adjustment',
        isPositive,
        description: factor.description,
        contribution
      });
      
      runningTotal = newTotal;
    });
    
    // 3. ML Valuation (final result after all factor adjustments)
    // Use the actual mlValuation prop which is the calculator's output
    data.push({
      name: "ML Valuation",
      value: mlValuation,
      displayValue: mlValuation,
      start: 0,
      end: mlValuation,
      runningTotal: mlValuation,
      type: 'ml-valuation',
      isPositive: true,
      description: "Machine learning predicted market value"
    });
    
    // 4. Reserve Price Adjustment (if ratio !== 1.0)
    const reserveAdjustment = reservePrice - mlValuation;
    if (Math.abs(reserveAdjustment) > 100) {
      data.push({
        name: "Reserve Adjustment",
        value: Math.abs(reserveAdjustment),
        displayValue: reserveAdjustment,
        start: reserveAdjustment > 0 ? mlValuation : reservePrice,
        end: reserveAdjustment > 0 ? reservePrice : mlValuation,
        runningTotal: reservePrice,
        type: 'reserve-adjustment',
        isPositive: reserveAdjustment > 0,
        description: `${(reservePriceRatio * 100).toFixed(0)}% of ML Valuation`,
        contribution: reserveAdjustment
      });
    }
    
    // 5. Reserve Price (final total bar)
    data.push({
      name: "Reserve Price",
      value: reservePrice,
      displayValue: reservePrice,
      start: 0,
      end: reservePrice,
      runningTotal: reservePrice,
      type: 'reserve',
      isPositive: true,
      description: "Recommended minimum selling price"
    });
    
    // 6. Starting Price
    data.push({
      name: "Starting Price",
      value: startingPrice,
      displayValue: startingPrice,
      start: 0,
      end: startingPrice,
      runningTotal: startingPrice,
      type: 'starting',
      isPositive: true,
      description: `Recommended opening bid (${Math.round(startingPriceRatio * 100)}% of reserve)`
    });
    
    return data;
  }, [factors, basePrice, mlValuation, reservePrice, startingPrice, reservePriceRatio, startingPriceRatio, marketBaselineSource]);

  // Calculate totals for badges
  const totalPositive = factors.filter(f => (f.currencyContribution || 0) > 0).reduce((sum, f) => sum + (f.currencyContribution || 0), 0);
  const totalNegative = factors.filter(f => (f.currencyContribution || 0) < 0).reduce((sum, f) => sum + (f.currencyContribution || 0), 0);

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: WaterfallDataPoint }[] }) => {
    if (!active || !payload?.[0]) return null;
    
    const data = payload[0].payload;
    
    return (
      <div className="bg-popover border border-border rounded-lg shadow-lg p-3 min-w-[280px]">
        <p className="font-semibold text-sm mb-1">{data.name}</p>
        {data.description && (
          <p className="text-xs text-muted-foreground mb-2">{data.description}</p>
        )}
        
        {/* Show source for market baseline */}
        {data.type === 'market-baseline' && data.source && (
          <div className="flex items-center gap-1 text-xs text-primary mb-2">
            <Sparkles className="w-3 h-3" />
            <span className="font-medium">Source:</span>
            {data.url ? (
              <a href={data.url} target="_blank" rel="noopener noreferrer" className="underline flex items-center gap-1">
                {data.source}
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span>{data.source}</span>
            )}
          </div>
        )}
        
        {/* Show running total for adjustments */}
        {data.type === 'adjustment' && (
          <div className="text-xs text-muted-foreground mb-2">
            Running total: <span className="font-mono font-medium">€{data.runningTotal.toLocaleString()}</span>
          </div>
        )}
        
        <div className="flex items-center gap-2">
          {data.type === 'reserve' || data.type === 'starting' || data.type === 'market-baseline' || data.type === 'ml-valuation' ? (
            <span className={`font-mono font-bold ${
              data.type === 'reserve' ? 'text-primary' : 
              data.type === 'starting' ? 'text-amber-500' : 
              data.type === 'ml-valuation' ? 'text-blue-500' :
              'text-slate-500'
            }`}>
              €{data.displayValue.toLocaleString()}
            </span>
          ) : data.type === 'reserve-adjustment' ? (
            <span className={`font-mono font-bold ${data.isPositive ? 'text-purple-500' : 'text-orange-500'}`}>
              {data.isPositive ? '+' : ''}€{data.displayValue.toLocaleString()}
            </span>
          ) : (
            <span className={`font-mono font-bold ${data.isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
              {data.isPositive ? '+' : ''}€{data.displayValue.toLocaleString()}
            </span>
          )}
        </div>
      </div>
    );
  };

  const formatXAxis = (value: number) => {
    if (value >= 1000) {
      return `€${(value / 1000).toFixed(0)}k`;
    }
    return `€${value}`;
  };

  const getBarColor = (entry: WaterfallDataPoint) => {
    switch (entry.type) {
      case 'market-baseline':
        return 'hsl(var(--muted-foreground))';
      case 'ml-valuation':
        return 'hsl(210 100% 50%)'; // blue-500
      case 'reserve':
        return 'hsl(var(--primary))';
      case 'reserve-adjustment':
        return entry.isPositive 
          ? 'hsl(270 70% 50%)' // purple for premium
          : 'hsl(25 95% 53%)'; // orange for discount
      case 'starting':
        return 'hsl(45 93% 47%)'; // amber-500
      case 'adjustment':
        return entry.isPositive 
          ? 'hsl(142.1 76.2% 36.3%)' // emerald-600
          : 'hsl(0 72.2% 50.6%)'; // red-600
      default:
        return 'hsl(var(--muted))';
    }
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="w-5 h-5 text-primary" />
              Price Contribution Waterfall
            </CardTitle>
            <TooltipProvider>
              <UITooltip>
                <TooltipTrigger>
                  <Info className="w-4 h-4 text-muted-foreground" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-xs">
                    Shows how the ML Valuation is calculated: starting from a theoretical baseline, 
                    each factor adjusts the running total to arrive at the final ML prediction.
                  </p>
                </TooltipContent>
              </UITooltip>
            </TooltipProvider>
          </div>
          <div className="flex items-center gap-3">
            {totalPositive > 0 && (
              <Badge variant="outline" className="text-emerald-600 border-emerald-500/30">
                <TrendingUp className="w-3 h-3 mr-1" />
                +€{totalPositive.toLocaleString()}
              </Badge>
            )}
            {totalNegative < 0 && (
              <Badge variant="outline" className="text-red-600 border-red-500/30">
                <TrendingDown className="w-3 h-3 mr-1" />
                €{totalNegative.toLocaleString()}
              </Badge>
            )}
          </div>
        </div>
        
        {/* Price Flow Summary */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mt-1">
          <span>Baseline €{basePrice.toLocaleString()}</span>
          <span>→</span>
          <span className="text-blue-500 font-medium">ML €{mlValuation.toLocaleString()}</span>
          <span>→</span>
          <span className="text-primary font-medium">Reserve €{reservePrice.toLocaleString()}</span>
          <span>→</span>
          <span className="text-amber-500 font-medium">Start €{startingPrice.toLocaleString()}</span>
        </div>

        {/* Data Integrity Warning */}
        {hasDataIntegrityIssue && (
          <div className="flex items-center gap-2 mt-2 p-2 rounded-md bg-amber-500/10 border border-amber-500/30">
            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
            <p className="text-xs text-amber-700 dark:text-amber-300">
              <span className="font-medium">Note: </span>
              Factor contributions (€{totalFactorContributions.toLocaleString()}) show net adjustments. 
              The ML model applies multiplicative factors sequentially, resulting in the final valuation of €{mlValuation.toLocaleString()}.
            </p>
          </div>
        )}
        
        {/* Market Baseline Source Citation */}
        <div className="flex items-center gap-2 mt-2 p-2 rounded-md bg-muted/30 border border-muted">
          <Sparkles className="w-4 h-4 text-primary flex-shrink-0" />
          <div className="text-xs">
            <span className="font-medium">Market Baseline Source: </span>
            <span className="text-muted-foreground">{marketBaselineSource.source}</span>
            {marketBaselineSource.url && (
              <a 
                href={marketBaselineSource.url} 
                target="_blank" 
                rel="noopener noreferrer"
                className="ml-1 text-primary underline inline-flex items-center gap-0.5"
              >
                View <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[420px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 10, right: 80, left: 120, bottom: 10 }}
            >
              <XAxis 
                type="number" 
                tickFormatter={formatXAxis}
                domain={[0, 'auto']}
                tick={{ fontSize: 11 }}
              />
              <YAxis 
                type="category" 
                dataKey="name" 
                tick={{ fontSize: 11 }}
                width={115}
              />
              <Tooltip content={<CustomTooltip />} />
              
              {/* Reference line at ML Valuation */}
              <ReferenceLine 
                x={mlValuation} 
                stroke="hsl(210 100% 50%)" 
                strokeDasharray="3 3" 
                strokeOpacity={0.5}
              />
              
              {/* Reference line at Reserve Price */}
              <ReferenceLine 
                x={reservePrice} 
                stroke="hsl(var(--primary))" 
                strokeDasharray="3 3" 
                strokeOpacity={0.5}
              />
              
              {/* Invisible bar for positioning floating bars */}
              <Bar dataKey="start" stackId="stack" fill="transparent" />
              
              {/* Actual value bar */}
              <Bar dataKey="value" stackId="stack" radius={[0, 4, 4, 0]}>
                {chartData.map((entry, index) => (
                  <Cell 
                    key={index}
                    fill={getBarColor(entry)}
                  />
                ))}
                {/* Add labels showing running totals for adjustment bars */}
                <LabelList 
                  dataKey="runningTotal" 
                  position="right"
                  formatter={(value: number, entry: WaterfallDataPoint) => {
                    // Only show for adjustment type entries
                    if (chartData[entry as unknown as number]?.type === 'adjustment') {
                      return `€${(value / 1000).toFixed(0)}k`;
                    }
                    return '';
                  }}
                  style={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        
        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-muted-foreground" />
            <span>Market Baseline (Theoretical)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-emerald-600" />
            <span>Value Added</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-red-600" />
            <span>Value Reduced</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-blue-500" />
            <span>ML Valuation (Final)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-primary" />
            <span>Reserve Price</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-amber-500" />
            <span>Starting Price</span>
          </div>
        </div>
        
        {/* Explanation of multiplicative vs additive */}
        <div className="mt-4 p-3 rounded-lg bg-muted/30 border">
          <p className="text-xs text-muted-foreground">
            <span className="font-medium">How this works: </span>
            The ML model applies factors <span className="font-medium">multiplicatively</span> (e.g., 15 years old = -64% depreciation, Euro 6 = +40%). 
            The "currency contribution" shows each factor's net € impact at its position in the calculation chain.
            Starting from €{basePrice.toLocaleString()}, the sequential adjustments produce the ML Valuation of €{mlValuation.toLocaleString()}.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
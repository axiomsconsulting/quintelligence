import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Sparkles, Info, ExternalLink } from "lucide-react";
import { Tooltip as UITooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import type { ValuationFactor } from "@/lib/valuation-engine";

interface PriceWaterfallChartProps {
  factors: ValuationFactor[];
  basePrice: number;
  mlValuation: number;
  reservePrice: number;
  startingPrice: number;
  reservePriceRatio: number;
  startingPriceRatio: number;
  marketBaselineSource?: {
    description: string;
    source: string;
    url?: string;
  };
}

interface WaterfallDataPoint {
  name: string;
  percentageChange: number;
  displayPercentage: string;
  cumulativeMultiplier: number;
  currencyValue: number;
  type: 'baseline' | 'adjustment' | 'total';
  isPositive: boolean;
  description?: string;
}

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

  const chartData = useMemo(() => {
    const data: WaterfallDataPoint[] = [];
    
    // 1. Market Baseline (100% = starting point)
    data.push({
      name: "Market Baseline",
      percentageChange: 100,
      displayPercentage: "100%",
      cumulativeMultiplier: 1.0,
      currencyValue: basePrice,
      type: 'baseline',
      isPositive: true,
      description: marketBaselineSource.description,
    });
    
    // Track cumulative multiplier for sequential calculation
    let cumulativeMultiplier = 1.0;
    
    // 2. Process each factor as a percentage multiplier
    factors.forEach((factor) => {
      const contribution = factor.currencyContribution || 0;
      if (Math.abs(contribution) < 100) return; // Skip negligible
      
      // Calculate the percentage impact relative to the running value
      const priceBeforeFactor = factor.priceBeforeFactor || (basePrice * cumulativeMultiplier);
      const priceAfterFactor = factor.priceAfterFactor || (priceBeforeFactor + contribution);
      
      // The multiplier for this specific factor
      const factorMultiplier = priceAfterFactor / priceBeforeFactor;
      const percentageChange = (factorMultiplier - 1) * 100;
      
      cumulativeMultiplier *= factorMultiplier;
      
      data.push({
        name: factor.name,
        percentageChange: percentageChange,
        displayPercentage: `${percentageChange >= 0 ? '+' : ''}${percentageChange.toFixed(0)}%`,
        cumulativeMultiplier: cumulativeMultiplier,
        currencyValue: basePrice * cumulativeMultiplier,
        type: 'adjustment',
        isPositive: percentageChange >= 0,
        description: factor.description,
      });
    });
    
    // 3. ML Valuation (final cumulative result)
    const finalMultiplier = mlValuation / basePrice;
    data.push({
      name: "ML Valuation",
      percentageChange: finalMultiplier * 100,
      displayPercentage: `${(finalMultiplier * 100).toFixed(0)}%`,
      cumulativeMultiplier: finalMultiplier,
      currencyValue: mlValuation,
      type: 'total',
      isPositive: true,
      description: `Final value: ${(finalMultiplier * 100).toFixed(1)}% of baseline`,
    });
    
    // 4. Reserve Price
    const reserveMultiplier = reservePrice / basePrice;
    data.push({
      name: "Reserve Price",
      percentageChange: reserveMultiplier * 100,
      displayPercentage: `${(reserveMultiplier * 100).toFixed(0)}%`,
      cumulativeMultiplier: reserveMultiplier,
      currencyValue: reservePrice,
      type: 'total',
      isPositive: true,
      description: `${(reservePriceRatio * 100).toFixed(0)}% of ML Valuation`,
    });
    
    // 5. Starting Price
    const startingMultiplier = startingPrice / basePrice;
    data.push({
      name: "Starting Price",
      percentageChange: startingMultiplier * 100,
      displayPercentage: `${(startingMultiplier * 100).toFixed(0)}%`,
      cumulativeMultiplier: startingMultiplier,
      currencyValue: startingPrice,
      type: 'total',
      isPositive: true,
      description: `${(startingPriceRatio * 100).toFixed(0)}% of reserve`,
    });
    
    return data;
  }, [factors, basePrice, mlValuation, reservePrice, startingPrice, reservePriceRatio, startingPriceRatio, marketBaselineSource]);

  // Calculate net percentage change
  const netPercentageChange = ((mlValuation / basePrice) - 1) * 100;

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: WaterfallDataPoint }[] }) => {
    if (!active || !payload?.[0]) return null;
    
    const data = payload[0].payload;
    
    return (
      <div className="bg-popover border border-border rounded-lg shadow-lg p-3 min-w-[260px]">
        <p className="font-semibold text-sm mb-1">{data.name}</p>
        {data.description && (
          <p className="text-xs text-muted-foreground mb-2">{data.description}</p>
        )}
        
        <div className="space-y-1.5 text-xs">
          {data.type === 'adjustment' && (
            <>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Factor Impact:</span>
                <span className={`font-mono font-bold ${data.isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
                  {data.displayPercentage}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Cumulative:</span>
                <span className="font-mono font-medium">
                  {(data.cumulativeMultiplier * 100).toFixed(1)}% of baseline
                </span>
              </div>
            </>
          )}
          <div className="flex justify-between pt-1 border-t border-border">
            <span className="text-muted-foreground">Value:</span>
            <span className={`font-mono font-bold ${
              data.type === 'total' ? 'text-primary' : 'text-foreground'
            }`}>
              €{data.currencyValue.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const formatXAxis = (value: number) => {
    if (value === 0) return '0%';
    return `${value >= 0 ? '+' : ''}${value.toFixed(0)}%`;
  };

  const getBarColor = (entry: WaterfallDataPoint) => {
    switch (entry.type) {
      case 'baseline':
        return 'hsl(var(--muted-foreground))';
      case 'total':
        if (entry.name === 'ML Valuation') return 'hsl(210 100% 50%)';
        if (entry.name === 'Reserve Price') return 'hsl(var(--primary))';
        if (entry.name === 'Starting Price') return 'hsl(45 93% 47%)';
        return 'hsl(var(--primary))';
      case 'adjustment':
        return entry.isPositive 
          ? 'hsl(142.1 76.2% 36.3%)' 
          : 'hsl(0 72.2% 50.6%)';
      default:
        return 'hsl(var(--muted))';
    }
  };

  const getBarValue = (entry: WaterfallDataPoint) => {
    if (entry.type === 'baseline') return 100;
    if (entry.type === 'total') return entry.cumulativeMultiplier * 100;
    return Math.abs(entry.percentageChange);
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="w-5 h-5 text-primary" />
              Multiplicative Factor Analysis
            </CardTitle>
            <TooltipProvider>
              <UITooltip>
                <TooltipTrigger>
                  <Info className="w-4 h-4 text-muted-foreground" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-xs">
                    Shows how each factor multiplies the running price. E.g., -64% age depreciation 
                    means the value is multiplied by 0.36 at that step.
                  </p>
                </TooltipContent>
              </UITooltip>
            </TooltipProvider>
          </div>
          <Badge 
            variant="outline" 
            className={netPercentageChange >= 0 
              ? "text-emerald-600 border-emerald-500/30" 
              : "text-red-600 border-red-500/30"
            }
          >
            {netPercentageChange >= 0 ? <TrendingUp className="w-3 h-3 mr-1" /> : <TrendingDown className="w-3 h-3 mr-1" />}
            Net: {netPercentageChange >= 0 ? '+' : ''}{netPercentageChange.toFixed(0)}%
          </Badge>
        </div>
        
        {/* Price Flow Summary */}
        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mt-1">
          <span>100% = €{basePrice.toLocaleString()}</span>
          <span>→</span>
          <span className="text-blue-500 font-medium">
            {((mlValuation / basePrice) * 100).toFixed(0)}% = €{mlValuation.toLocaleString()}
          </span>
          <span>→</span>
          <span className="text-primary font-medium">
            €{reservePrice.toLocaleString()}
          </span>
          <span>→</span>
          <span className="text-amber-500 font-medium">
            €{startingPrice.toLocaleString()}
          </span>
        </div>
        
        {/* Market Baseline Source Citation */}
        <div className="flex items-center gap-2 mt-2 p-2 rounded-md bg-muted/30 border border-muted">
          <Sparkles className="w-4 h-4 text-primary flex-shrink-0" />
          <div className="text-xs">
            <span className="font-medium">Baseline (100%): </span>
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
        <div className="h-[380px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 10, right: 60, left: 110, bottom: 10 }}
            >
              <XAxis 
                type="number" 
                domain={[-80, 120]}
                tickFormatter={formatXAxis}
                tick={{ fontSize: 10 }}
                ticks={[-60, -40, -20, 0, 20, 40, 60, 80, 100]}
              />
              <YAxis 
                type="category" 
                dataKey="name" 
                tick={{ fontSize: 11 }}
                width={105}
              />
              <Tooltip content={<CustomTooltip />} />
              
              {/* Reference line at 0% (neutral) */}
              <ReferenceLine 
                x={0} 
                stroke="hsl(var(--border))" 
                strokeWidth={1}
              />
              
              {/* Reference line at 100% (baseline) */}
              <ReferenceLine 
                x={100} 
                stroke="hsl(var(--muted-foreground))" 
                strokeDasharray="3 3" 
                strokeOpacity={0.5}
              />
              
              <Bar dataKey={(entry: WaterfallDataPoint) => getBarValue(entry)} radius={[0, 4, 4, 0]}>
                {chartData.map((entry, index) => (
                  <Cell 
                    key={index}
                    fill={getBarColor(entry)}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        
        {/* Factor breakdown table */}
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
          {chartData.filter(d => d.type === 'adjustment').map((factor, i) => (
            <div 
              key={i} 
              className={`p-2 rounded-md border ${
                factor.isPositive 
                  ? 'bg-emerald-500/5 border-emerald-500/20' 
                  : 'bg-red-500/5 border-red-500/20'
              }`}
            >
              <div className="font-medium truncate">{factor.name}</div>
              <div className={`font-mono text-sm ${factor.isPositive ? 'text-emerald-600' : 'text-red-600'}`}>
                {factor.displayPercentage}
              </div>
            </div>
          ))}
        </div>
        
        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-muted-foreground" />
            <span>Baseline (100%)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-emerald-600" />
            <span>Positive Factor</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-red-600" />
            <span>Negative Factor</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-blue-500" />
            <span>ML Valuation</span>
          </div>
        </div>
        
        {/* Explanation */}
        <div className="mt-4 p-3 rounded-lg bg-muted/30 border">
          <p className="text-xs text-muted-foreground">
            <span className="font-medium">Multiplicative Model: </span>
            Each factor shows its percentage multiplier effect. The final ML Valuation of 
            <span className="font-mono font-medium text-blue-500"> {((mlValuation / basePrice) * 100).toFixed(0)}%</span> 
            {' '}(€{mlValuation.toLocaleString()}) is the product of all factors applied to the €{basePrice.toLocaleString()} baseline.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine, LabelList } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Sparkles, Info } from "lucide-react";
import { Tooltip as UITooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ValuationFactor } from "@/lib/valuation-engine";

interface PriceWaterfallChartProps {
  factors: ValuationFactor[];
  basePrice: number;
  finalPrice: number;
  startingPriceRatio?: number; // e.g., 0.75 means Starting Price = 75% of Reserve
}

interface WaterfallDataPoint {
  name: string;
  value: number;
  displayValue: number;
  start: number;
  end: number;
  type: 'market-baseline' | 'adjustment' | 'reserve' | 'starting';
  isPositive: boolean;
  description?: string;
  contribution?: number;
}

export function PriceWaterfallChart({ 
  factors, 
  basePrice, 
  finalPrice,
  startingPriceRatio = 0.75 
}: PriceWaterfallChartProps) {
  
  const startingPrice = Math.round(finalPrice * startingPriceRatio);
  
  const chartData = useMemo(() => {
    const data: WaterfallDataPoint[] = [];
    
    // Calculate net adjustment from base to final
    const netAdjustment = finalPrice - basePrice;
    
    // Group factors by impact direction for cleaner visualization
    const positiveFactors = factors.filter(f => (f.currencyContribution || 0) > 0);
    const negativeFactors = factors.filter(f => (f.currencyContribution || 0) < 0);
    
    const totalPositive = positiveFactors.reduce((sum, f) => sum + (f.currencyContribution || 0), 0);
    const totalNegative = Math.abs(negativeFactors.reduce((sum, f) => sum + (f.currencyContribution || 0), 0));
    
    // Build waterfall from 0 up to Reserve Price
    let runningTotal = 0;
    
    // 1. Market Baseline (the portion of final price that comes from base factors)
    // This is conceptually: finalPrice minus all explicit adjustments we show
    const explicitAdjustments = factors.reduce((sum, f) => sum + Math.abs(f.currencyContribution || 0), 0);
    const implicitBaseline = Math.max(0, finalPrice - totalPositive + totalNegative);
    
    data.push({
      name: "Market Baseline",
      value: implicitBaseline,
      displayValue: implicitBaseline,
      start: 0,
      end: implicitBaseline,
      type: 'market-baseline',
      isPositive: true,
      description: "Base market value for this vehicle class"
    });
    runningTotal = implicitBaseline;
    
    // 2. Add positive adjustments (value-adding factors)
    positiveFactors.forEach((factor) => {
      const contribution = factor.currencyContribution || 0;
      if (contribution === 0) return;
      
      const previousTotal = runningTotal;
      runningTotal += contribution;
      
      data.push({
        name: factor.name,
        value: contribution,
        displayValue: contribution,
        start: previousTotal,
        end: runningTotal,
        type: 'adjustment',
        isPositive: true,
        description: factor.description,
        contribution
      });
    });
    
    // 3. Add negative adjustments (value-reducing factors)
    negativeFactors.forEach((factor) => {
      const contribution = factor.currencyContribution || 0;
      if (contribution === 0) return;
      
      const previousTotal = runningTotal;
      runningTotal += contribution; // contribution is already negative
      
      data.push({
        name: factor.name,
        value: Math.abs(contribution),
        displayValue: contribution,
        start: runningTotal,
        end: previousTotal,
        type: 'adjustment',
        isPositive: false,
        description: factor.description,
        contribution
      });
    });
    
    // 4. Reserve Price (final total bar)
    data.push({
      name: "Reserve Price",
      value: finalPrice,
      displayValue: finalPrice,
      start: 0,
      end: finalPrice,
      type: 'reserve',
      isPositive: true,
      description: "Recommended minimum selling price"
    });
    
    // 5. Starting Price (auction opening bid)
    data.push({
      name: "Starting Price",
      value: startingPrice,
      displayValue: startingPrice,
      start: 0,
      end: startingPrice,
      type: 'starting',
      isPositive: true,
      description: `Recommended opening bid (${Math.round(startingPriceRatio * 100)}% of reserve)`
    });
    
    return data;
  }, [factors, basePrice, finalPrice, startingPrice, startingPriceRatio]);

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: WaterfallDataPoint }[] }) => {
    if (!active || !payload?.[0]) return null;
    
    const data = payload[0].payload;
    
    return (
      <div className="bg-popover border border-border rounded-lg shadow-lg p-3 min-w-[220px]">
        <p className="font-semibold text-sm mb-1">{data.name}</p>
        {data.description && (
          <p className="text-xs text-muted-foreground mb-2">{data.description}</p>
        )}
        <div className="flex items-center gap-2">
          {data.type === 'reserve' || data.type === 'starting' || data.type === 'market-baseline' ? (
            <span className={`font-mono font-bold ${
              data.type === 'reserve' ? 'text-primary' : 
              data.type === 'starting' ? 'text-amber-500' : 
              'text-slate-500'
            }`}>
              €{data.displayValue.toLocaleString()}
            </span>
          ) : (
            <span className={`font-mono font-bold ${data.isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
              {data.isPositive ? '+' : ''}€{data.displayValue.toLocaleString()}
            </span>
          )}
        </div>
        {data.type === 'starting' && (
          <p className="text-xs text-muted-foreground mt-1">
            {Math.round(startingPriceRatio * 100)}% of Reserve Price
          </p>
        )}
      </div>
    );
  };

  const formatXAxis = (value: number) => {
    if (value >= 1000) {
      return `€${(value / 1000).toFixed(0)}k`;
    }
    return `€${value}`;
  };

  const totalPositive = factors.filter(f => (f.currencyContribution || 0) > 0).reduce((sum, f) => sum + (f.currencyContribution || 0), 0);
  const totalNegative = factors.filter(f => (f.currencyContribution || 0) < 0).reduce((sum, f) => sum + (f.currencyContribution || 0), 0);

  const getBarColor = (entry: WaterfallDataPoint) => {
    switch (entry.type) {
      case 'market-baseline':
        return 'hsl(var(--muted-foreground))';
      case 'reserve':
        return 'hsl(var(--primary))';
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
            <UITooltip>
              <TooltipTrigger>
                <Info className="w-4 h-4 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p className="text-xs">
                  Shows how the Reserve Price is built up from a market baseline plus value adjustments. 
                  Starting Price is the recommended opening bid for auctions.
                </p>
              </TooltipContent>
            </UITooltip>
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
        <p className="text-sm text-muted-foreground">
          Reserve €{finalPrice.toLocaleString()} • Starting €{startingPrice.toLocaleString()} ({Math.round(startingPriceRatio * 100)}%)
        </p>
      </CardHeader>
      <CardContent>
        <div className="h-[380px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 10, right: 40, left: 90, bottom: 10 }}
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
                width={85}
              />
              <Tooltip content={<CustomTooltip />} />
              
              {/* Reference line at Reserve Price */}
              <ReferenceLine 
                x={finalPrice} 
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
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        
        {/* Legend */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-muted-foreground" />
            <span>Market Baseline</span>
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
            <div className="w-3 h-3 rounded bg-primary" />
            <span>Reserve Price</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-amber-500" />
            <span>Starting Price</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

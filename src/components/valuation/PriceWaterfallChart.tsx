import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Minus, Sparkles } from "lucide-react";
import type { ValuationFactor } from "@/lib/valuation-engine";

interface PriceWaterfallChartProps {
  factors: ValuationFactor[];
  basePrice: number;
  finalPrice: number;
}

interface WaterfallDataPoint {
  name: string;
  value: number;
  cumulative: number;
  start: number;
  end: number;
  isPositive: boolean;
  isBase: boolean;
  isFinal: boolean;
  description?: string;
  contribution?: number;
}

export function PriceWaterfallChart({ factors, basePrice, finalPrice }: PriceWaterfallChartProps) {
  const chartData = useMemo(() => {
    const data: WaterfallDataPoint[] = [];
    let runningTotal = basePrice;
    
    // Starting point - Base Price
    data.push({
      name: "Base Price",
      value: basePrice,
      cumulative: basePrice,
      start: 0,
      end: basePrice,
      isPositive: true,
      isBase: true,
      isFinal: false,
      description: "Starting valuation baseline"
    });
    
    // Add each factor's contribution
    factors.forEach((factor) => {
      const contribution = factor.currencyContribution || 0;
      if (contribution === 0) return; // Skip neutral factors
      
      const previousTotal = runningTotal;
      runningTotal += contribution;
      
      data.push({
        name: factor.name,
        value: Math.abs(contribution),
        cumulative: runningTotal,
        start: contribution >= 0 ? previousTotal : runningTotal,
        end: contribution >= 0 ? runningTotal : previousTotal,
        isPositive: contribution >= 0,
        isBase: false,
        isFinal: false,
        description: factor.description,
        contribution
      });
    });
    
    // Final price
    data.push({
      name: "Final Price",
      value: finalPrice,
      cumulative: finalPrice,
      start: 0,
      end: finalPrice,
      isPositive: true,
      isBase: false,
      isFinal: true,
      description: "Recommended Reserve Price"
    });
    
    return data;
  }, [factors, basePrice, finalPrice]);

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: WaterfallDataPoint }[] }) => {
    if (!active || !payload?.[0]) return null;
    
    const data = payload[0].payload;
    
    return (
      <div className="bg-popover border border-border rounded-lg shadow-lg p-3 min-w-[200px]">
        <p className="font-semibold text-sm mb-1">{data.name}</p>
        {data.description && (
          <p className="text-xs text-muted-foreground mb-2">{data.description}</p>
        )}
        <div className="flex items-center gap-2">
          {data.isBase || data.isFinal ? (
            <span className="font-mono font-bold text-primary">
              €{data.value.toLocaleString()}
            </span>
          ) : (
            <span className={`font-mono font-bold ${data.isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
              {data.isPositive ? '+' : '-'}€{data.value.toLocaleString()}
            </span>
          )}
        </div>
        {!data.isBase && !data.isFinal && (
          <p className="text-xs text-muted-foreground mt-1">
            Running total: €{data.cumulative.toLocaleString()}
          </p>
        )}
      </div>
    );
  };

  const formatYAxis = (value: number) => {
    if (value >= 1000) {
      return `€${(value / 1000).toFixed(0)}k`;
    }
    return `€${value}`;
  };

  const totalPositive = factors.filter(f => (f.currencyContribution || 0) > 0).reduce((sum, f) => sum + (f.currencyContribution || 0), 0);
  const totalNegative = factors.filter(f => (f.currencyContribution || 0) < 0).reduce((sum, f) => sum + (f.currencyContribution || 0), 0);

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="w-5 h-5 text-primary" />
            Price Contribution Waterfall
          </CardTitle>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="text-emerald-600 border-emerald-500/30">
              <TrendingUp className="w-3 h-3 mr-1" />
              +€{totalPositive.toLocaleString()}
            </Badge>
            <Badge variant="outline" className="text-red-600 border-red-500/30">
              <TrendingDown className="w-3 h-3 mr-1" />
              -€{Math.abs(totalNegative).toLocaleString()}
            </Badge>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Starting from base €{basePrice.toLocaleString()} → Final €{finalPrice.toLocaleString()}
        </p>
      </CardHeader>
      <CardContent>
        <div className="h-[350px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 10, right: 30, left: 80, bottom: 10 }}
            >
              <XAxis 
                type="number" 
                tickFormatter={formatYAxis}
                domain={[0, 'auto']}
                tick={{ fontSize: 11 }}
              />
              <YAxis 
                type="category" 
                dataKey="name" 
                tick={{ fontSize: 11 }}
                width={75}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine x={basePrice} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
              
              {/* Invisible bar for positioning floating bars */}
              <Bar dataKey="start" stackId="stack" fill="transparent" />
              
              {/* Actual value bar */}
              <Bar dataKey="value" stackId="stack" radius={[0, 4, 4, 0]}>
                {chartData.map((entry, index) => (
                  <Cell 
                    key={index}
                    fill={
                      entry.isBase 
                        ? 'hsl(var(--muted-foreground))' 
                        : entry.isFinal 
                          ? 'hsl(var(--primary))' 
                          : entry.isPositive 
                            ? 'hsl(142.1 76.2% 36.3%)' // emerald-600
                            : 'hsl(0 72.2% 50.6%)' // red-600
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        
        {/* Legend */}
        <div className="flex items-center justify-center gap-6 mt-4 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-muted-foreground" />
            <span>Base/Starting</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-emerald-600" />
            <span>Positive Impact</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-red-600" />
            <span>Negative Impact</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-primary" />
            <span>Final Price</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

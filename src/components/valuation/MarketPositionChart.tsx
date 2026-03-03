import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "@/contexts/TranslationContext";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer,
  ReferenceLine
} from "recharts";
import { TrendingUp, Database, AlertTriangle, Loader2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface MarketPositionChartProps {
  currentPrice: number;
  make?: string;
  model?: string;
  year?: number;
}

interface PriceDistributionPoint {
  price: number;
  frequency: number;
  cumulative: number;
}

export function MarketPositionChart({ 
  currentPrice, 
  make, 
  model, 
  year 
}: MarketPositionChartProps) {
  const { t } = useTranslation();
  // Fetch comparable prices from database
  const { data: marketData, isLoading } = useQuery({
    queryKey: ['market-distribution', make, year],
    queryFn: async () => {
      // Build query for similar vehicles
      let query = supabase
        .from('scraped_comparables')
        .select('price_eur, make, model, year, mileage')
        .not('price_eur', 'is', null)
        .gt('price_eur', 1000) // Filter out likely errors
        .lt('price_eur', 500000); // Filter outliers

      // Filter by make if available
      if (make) {
        query = query.ilike('make', `%${make.split(' ')[0]}%`);
      }

      // Filter by similar year range if available
      if (year) {
        query = query.gte('year', year - 5).lte('year', year + 5);
      }

      const { data, error } = await query.limit(500);
      
      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Calculate distribution statistics
  const distributionData = useMemo(() => {
    if (!marketData || marketData.length === 0) {
      return { distribution: [], stats: null, percentile: null };
    }

    const prices = marketData
      .map(d => d.price_eur)
      .filter((p): p is number => p !== null && p > 0)
      .sort((a, b) => a - b);

    if (prices.length === 0) {
      return { distribution: [], stats: null, percentile: null };
    }

    // Calculate statistics
    const min = prices[0];
    const max = prices[prices.length - 1];
    const median = prices[Math.floor(prices.length / 2)];
    const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
    const q1 = prices[Math.floor(prices.length * 0.25)];
    const q3 = prices[Math.floor(prices.length * 0.75)];

    // Calculate percentile of current price
    const belowCount = prices.filter(p => p <= currentPrice).length;
    const percentile = Math.round((belowCount / prices.length) * 100);

    // Create histogram bins (10 bins)
    const binCount = 12;
    const binWidth = (max - min) / binCount;
    const bins: PriceDistributionPoint[] = [];
    
    for (let i = 0; i < binCount; i++) {
      const binStart = min + (i * binWidth);
      const binEnd = binStart + binWidth;
      const binMid = (binStart + binEnd) / 2;
      
      const count = prices.filter(p => p >= binStart && p < binEnd).length;
      const frequency = count / prices.length;
      const cumulative = prices.filter(p => p < binEnd).length / prices.length;
      
      bins.push({
        price: Math.round(binMid / 1000) * 1000,
        frequency: Math.round(frequency * 100),
        cumulative: Math.round(cumulative * 100),
      });
    }

    return {
      distribution: bins,
      stats: { min, max, median, mean, q1, q3, count: prices.length },
      percentile
    };
  }, [marketData, currentPrice]);

  // Determine position label
  const getPositionLabel = (percentile: number | null) => {
    if (percentile === null) return { label: t('common.noData', 'Unknown'), color: 'text-muted-foreground', badge: 'outline' as const };
    if (percentile <= 25) return { label: t('market.budgetTier', 'Budget Tier'), color: 'text-emerald-600', badge: 'default' as const };
    if (percentile <= 50) return { label: t('market.valueSegment', 'Value Segment'), color: 'text-blue-600', badge: 'secondary' as const };
    if (percentile <= 75) return { label: t('market.midMarket', 'Mid-Market'), color: 'text-amber-600', badge: 'secondary' as const };
    return { label: t('market.premiumTier', 'Premium Tier'), color: 'text-purple-600', badge: 'default' as const };
  };

  const position = getPositionLabel(distributionData.percentile);

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendingUp className="w-5 h-5 text-primary" />
            {t('market.position', 'Market Position')}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-48">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
        </CardContent>
      </Card>
    );
  }

  if (!distributionData.stats || distributionData.distribution.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendingUp className="w-5 h-5 text-primary" />
            {t('market.position', 'Market Position')}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center h-48 text-center">
          <AlertTriangle className="w-8 h-8 text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">
            {t('market.insufficientData', 'Insufficient market data for distribution analysis')}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {t('market.addMoreComparables', 'Add more comparable sales to enable this feature')}
          </p>
        </CardContent>
      </Card>
    );
  }

  const { stats, percentile, distribution } = distributionData;

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <TrendingUp className="w-5 h-5 text-primary" />
            {t('market.position', 'Market Position')}
          </CardTitle>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Badge variant="outline" className="text-xs">
                  <Database className="w-3 h-3 mr-1" />
                  {stats.count} {t('market.listings', 'listings')}
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                <p className="text-xs">{t('market.basedOn', 'Based on')} {stats.count} {t('market.comparableListings', 'comparable listings from database')}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
        <p className="text-sm text-muted-foreground">
          {t('market.whereValuationSits', 'Where this valuation sits in the current market')}
        </p>
      </CardHeader>
      <CardContent>
        {/* Position Summary */}
        <div className="flex items-center justify-between mb-4 p-3 bg-muted/30 rounded-lg">
          <div>
            <p className="text-sm text-muted-foreground">{t('market.yourPricePosition', 'Your Price Position')}</p>
            <p className="text-2xl font-bold font-mono">
              {percentile}<span className="text-base font-normal text-muted-foreground">th percentile</span>
            </p>
          </div>
          <Badge variant={position.badge} className={position.color}>
            {position.label}
          </Badge>
        </div>

        {/* Distribution Chart */}
        <div className="h-40 mb-4">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={distribution} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorFrequency" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                  <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                </linearGradient>
              </defs>
              <XAxis 
                dataKey="price" 
                tickFormatter={(value) => `€${(value / 1000).toFixed(0)}k`}
                tick={{ fontSize: 10 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis 
                tickFormatter={(value) => `${value}%`}
                tick={{ fontSize: 10 }}
                axisLine={false}
                tickLine={false}
                width={35}
              />
              <RechartsTooltip
                formatter={(value: number) => [`${value}%`, 'Frequency']}
                labelFormatter={(label) => `€${Number(label).toLocaleString()}`}
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  fontSize: '12px'
                }}
              />
              <Area 
                type="monotone" 
                dataKey="frequency" 
                stroke="hsl(var(--primary))" 
                strokeWidth={2}
                fillOpacity={1} 
                fill="url(#colorFrequency)" 
              />
              <ReferenceLine 
                x={Math.round(stats.mean / 1000) * 1000} 
                stroke="hsl(var(--chart-3))" 
                strokeWidth={2}
                strokeDasharray="3 3"
                label={{
                  value: `Avg €${(stats.mean / 1000).toFixed(0)}k`,
                  position: 'insideTopRight',
                  fill: 'hsl(var(--chart-3))',
                  fontSize: 10
                }}
              />
              <ReferenceLine 
                x={Math.round(currentPrice / 1000) * 1000} 
                stroke="hsl(var(--destructive))" 
                strokeWidth={2}
                strokeDasharray="5 5"
                label={{
                  value: 'Your Price',
                  position: 'top',
                  fill: 'hsl(var(--destructive))',
                  fontSize: 10
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Statistics Row */}
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground uppercase">Min</p>
            <p className="text-xs font-mono font-medium">€{(stats.min / 1000).toFixed(0)}k</p>
          </div>
          <div className="p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground uppercase">Median</p>
            <p className="text-xs font-mono font-medium">€{(stats.median / 1000).toFixed(0)}k</p>
          </div>
          <div className="p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground uppercase">Mean</p>
            <p className="text-xs font-mono font-medium">€{(stats.mean / 1000).toFixed(0)}k</p>
          </div>
          <div className="p-2 bg-muted/30 rounded">
            <p className="text-[10px] text-muted-foreground uppercase">Max</p>
            <p className="text-xs font-mono font-medium">€{(stats.max / 1000).toFixed(0)}k</p>
          </div>
        </div>

        {/* Interpretation */}
        <div className="mt-4 p-3 bg-primary/5 rounded-lg border border-primary/10">
          <p className="text-xs text-foreground/80">
            {percentile <= 25 && (
              <>Your valuation is in the <strong>lower quartile</strong> of comparable listings. This pricing is competitive and likely to attract value-focused buyers quickly.</>
            )}
            {percentile > 25 && percentile <= 50 && (
              <>Your valuation is <strong>below median</strong> market price. Good balance of competitiveness while maintaining reasonable margins.</>
            )}
            {percentile > 50 && percentile <= 75 && (
              <>Your valuation is <strong>above median</strong> but within normal range. May require more time to find the right buyer.</>
            )}
            {percentile > 75 && (
              <>Your valuation is in the <strong>premium tier</strong>. Ensure vehicle condition and specifications justify this positioning.</>
            )}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

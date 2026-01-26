import { useMemo, useState } from "react";
import { ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, ResponsiveContainer, Cell, Legend } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Activity, Filter } from "lucide-react";
import type { ValuationFactor } from "@/lib/valuation-engine";

interface PredictorData {
  name: string;
  successRate: number; // Y-axis: 0-100
  performance: number; // X-axis: 0-100
  influence: number; // Bubble size: absolute currency impact
  category: PredictorCategory;
  impact: 'positive' | 'negative' | 'neutral';
  currencyContribution?: number;
}

type PredictorCategory = 
  | 'core-attributes'
  | 'technical-specs'
  | 'condition-history'
  | 'convenience-features'
  | 'market-context';

type InfluenceLevel = 'all' | 'definite' | 'partial' | 'minimal';

const CATEGORY_COLORS: Record<PredictorCategory, string> = {
  'core-attributes': '#8b5cf6', // violet
  'technical-specs': '#3b82f6', // blue
  'condition-history': '#22c55e', // green
  'convenience-features': '#f97316', // orange
  'market-context': '#ec4899', // pink
};

const CATEGORY_LABELS: Record<PredictorCategory, string> = {
  'core-attributes': 'Core Attributes',
  'technical-specs': 'Technical Specs',
  'condition-history': 'Condition & History',
  'convenience-features': 'Convenience Features',
  'market-context': 'Market Context',
};

// Map factors to categories
function categorizePredictor(name: string): PredictorCategory {
  const lowerName = name.toLowerCase();
  
  if (['vehicle age', 'euro standard', 'brand premium', 'mileage'].some(k => lowerName.includes(k.toLowerCase()))) {
    return 'core-attributes';
  }
  if (['engine power', 'gearbox', 'fuel', 'deck', 'axle', 'vehicle height'].some(k => lowerName.includes(k.toLowerCase()))) {
    return 'technical-specs';
  }
  if (['condition', 'service history', 'engine condition', 'auction history'].some(k => lowerName.includes(k.toLowerCase()))) {
    return 'condition-history';
  }
  if (['feature', 'wifi', 'toilet', 'cctv', 'monitor', 'leather'].some(k => lowerName.includes(k.toLowerCase()))) {
    return 'convenience-features';
  }
  return 'market-context';
}

function getInfluenceLevel(contribution: number): InfluenceLevel {
  const abs = Math.abs(contribution);
  if (abs >= 10000) return 'definite';
  if (abs >= 2000) return 'partial';
  return 'minimal';
}

interface PredictorBubbleChartProps {
  factors: ValuationFactor[];
}

export function PredictorBubbleChart({ factors }: PredictorBubbleChartProps) {
  const [categoryFilter, setCategoryFilter] = useState<PredictorCategory | 'all'>('all');
  const [influenceFilter, setInfluenceFilter] = useState<InfluenceLevel>('all');

  const predictorData = useMemo(() => {
    // For legacy data without currencyContribution, estimate influence from weight
    const estimatedInfluences = factors.map(f => {
      const contribution = f.currencyContribution ?? 0;
      const absContribution = Math.abs(contribution);
      // Fallback: use weight * base influence (€50k) for missing data
      return absContribution > 0 ? absContribution : f.weight * 50000;
    });
    
    const maxInfluence = Math.max(...estimatedInfluences, 1);
    
    // Transform factors into predictor data with deterministic metrics
    return factors.map((factor, index) => {
      const contribution = factor.currencyContribution ?? 0;
      const absContribution = Math.abs(contribution);
      
      // Use actual contribution if available, otherwise estimate from weight
      const influence = absContribution > 0 ? absContribution : factor.weight * 50000;
      
      // Calculate success rate deterministically based on impact and weight
      // Higher weight + positive impact = higher success rate
      const baseSuccessRate = factor.impact === 'positive' ? 70 : factor.impact === 'neutral' ? 50 : 30;
      const weightBonus = factor.weight * 30;
      // Add index-based offset for visual spread (deterministic)
      const indexOffset = (index % 5) * 2 - 4; // -4 to +4 based on position
      const successRate = Math.min(95, Math.max(5, baseSuccessRate + weightBonus + indexOffset));
      
      // Calculate performance deterministically based on influence relative to max
      const performance = maxInfluence > 0 
        ? 50 + (influence / maxInfluence) * 45
        : 50;
      
      return {
        name: factor.name,
        successRate: Math.round(successRate),
        performance: Math.round(Math.min(100, Math.max(0, performance))),
        influence: influence,
        category: categorizePredictor(factor.name),
        impact: factor.impact,
        currencyContribution: contribution,
      };
    }).filter(p => p.influence > 0); // Include all factors with estimated or actual influence
  }, [factors]);

  const filteredData = useMemo(() => {
    return predictorData.filter(p => {
      const categoryMatch = categoryFilter === 'all' || p.category === categoryFilter;
      const influenceLevel = getInfluenceLevel(p.influence);
      const influenceMatch = influenceFilter === 'all' || influenceLevel === influenceFilter;
      return categoryMatch && influenceMatch;
    });
  }, [predictorData, categoryFilter, influenceFilter]);

  const CustomTooltip = ({ active, payload }: { active?: boolean; payload?: { payload: PredictorData }[] }) => {
    if (!active || !payload?.[0]) return null;
    
    const data = payload[0].payload;
    
    return (
      <div className="bg-popover border border-border rounded-lg shadow-lg p-3 min-w-[220px]">
        <div className="flex items-center gap-2 mb-2">
          <div 
            className="w-3 h-3 rounded-full" 
            style={{ backgroundColor: CATEGORY_COLORS[data.category] }} 
          />
          <p className="font-semibold text-sm">{data.name}</p>
        </div>
        
        <div className="space-y-1 text-xs">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Success Rate:</span>
            <span className="font-mono font-medium">{data.successRate}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Performance:</span>
            <span className="font-mono font-medium">{data.performance}%</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Price Impact:</span>
            <span className={`font-mono font-medium ${(data.currencyContribution || 0) >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
              {(data.currencyContribution || 0) >= 0 ? '+' : ''}€{data.currencyContribution?.toLocaleString()}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Category:</span>
            <span>{CATEGORY_LABELS[data.category]}</span>
          </div>
        </div>
      </div>
    );
  };

  // Calculate bubble size range
  const maxInfluence = Math.max(...predictorData.map(p => p.influence), 1);
  const minBubbleSize = 100;
  const maxBubbleSize = 2000;

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Activity className="w-5 h-5 text-primary" />
              Predictor Performance Matrix
            </CardTitle>
            <CardDescription>
              Success rate vs Performance by predictor influence
            </CardDescription>
          </div>
          
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-muted-foreground" />
            <Select value={categoryFilter} onValueChange={(v) => setCategoryFilter(v as PredictorCategory | 'all')}>
              <SelectTrigger className="w-[160px] h-8 text-xs">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-2 h-2 rounded-full" 
                        style={{ backgroundColor: CATEGORY_COLORS[key as PredictorCategory] }} 
                      />
                      {label}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={influenceFilter} onValueChange={(v) => setInfluenceFilter(v as InfluenceLevel)}>
              <SelectTrigger className="w-[120px] h-8 text-xs">
                <SelectValue placeholder="Influence" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                <SelectItem value="definite">Definite (€10k+)</SelectItem>
                <SelectItem value="partial">Partial (€2k-10k)</SelectItem>
                <SelectItem value="minimal">Minimal (&lt;€2k)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {filteredData.length === 0 ? (
          <div className="h-[400px] flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <Activity className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p className="font-medium">No predictor data available</p>
              <p className="text-sm mt-1">Run a valuation to see performance metrics</p>
            </div>
          </div>
        ) : (
        <div className="h-[400px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 20, bottom: 40, left: 40 }}>
              <XAxis 
                type="number" 
                dataKey="performance" 
                domain={[40, 100]} 
                name="Performance"
                label={{ value: 'Performance (%)', position: 'bottom', offset: 20 }}
                tick={{ fontSize: 11 }}
              />
              <YAxis 
                type="number" 
                dataKey="successRate" 
                domain={[0, 100]} 
                name="Success Rate"
                label={{ value: 'Success Rate (%)', angle: -90, position: 'left', offset: 10 }}
                tick={{ fontSize: 11 }}
              />
              <ZAxis 
                type="number" 
                dataKey="influence" 
                range={[minBubbleSize, maxBubbleSize]} 
                domain={[0, maxInfluence]}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
              
              <Scatter data={filteredData}>
                {filteredData.map((entry, index) => (
                  <Cell 
                    key={index} 
                    fill={CATEGORY_COLORS[entry.category]}
                    fillOpacity={0.7}
                    stroke={CATEGORY_COLORS[entry.category]}
                    strokeWidth={2}
                  />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
        )}
        
        {/* Category Legend */}
        <div className="flex flex-wrap items-center justify-center gap-4 mt-4 pt-4 border-t border-border">
          {Object.entries(CATEGORY_LABELS).map(([key, label]) => {
            const count = predictorData.filter(p => p.category === key).length;
            if (count === 0) return null;
            return (
              <button
                key={key}
                onClick={() => setCategoryFilter(categoryFilter === key ? 'all' : key as PredictorCategory)}
                className={`flex items-center gap-2 text-xs px-2 py-1 rounded-md transition-colors ${
                  categoryFilter === key ? 'bg-muted' : 'hover:bg-muted/50'
                }`}
              >
                <div 
                  className="w-3 h-3 rounded-full" 
                  style={{ backgroundColor: CATEGORY_COLORS[key as PredictorCategory] }} 
                />
                <span>{label}</span>
                <Badge variant="secondary" className="text-[10px] h-4 px-1.5">
                  {count}
                </Badge>
              </button>
            );
          })}
        </div>
        
        {/* Size Legend */}
        <div className="flex items-center justify-center gap-4 mt-3 text-xs text-muted-foreground">
          <span>Bubble size = Price influence (€)</span>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-muted-foreground opacity-50" />
            <span>Small (€1k)</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-muted-foreground opacity-50" />
            <span>Large (€50k+)</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

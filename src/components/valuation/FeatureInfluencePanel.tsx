import { useMemo, useState } from "react";
import { useTranslation } from "@/contexts/TranslationContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Layers, 
  Zap, 
  Settings2, 
  Shield, 
  Star,
  ChevronDown,
  ChevronRight
} from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import type { ValuationFactor } from "@/lib/valuation-engine";

type InfluenceLevel = 'definite' | 'partial' | 'none';
type FeatureCategory = 'core' | 'technical' | 'condition' | 'convenience' | 'market';

interface FeatureGroup {
  id: FeatureCategory;
  label: string;
  icon: React.ReactNode;
  factors: ValuationFactor[];
}

const getCategoryConfig = (t: (key: string, fallback?: string) => string): Record<FeatureCategory, { label: string; icon: React.ReactNode; keywords: string[] }> => ({
  core: {
    label: t('feature.coreAttributes', 'Core Attributes'),
    icon: <Zap className="w-4 h-4" />,
    keywords: ['age', 'euro', 'brand', 'mileage', 'year']
  },
  technical: {
    label: t('feature.technicalSpecs', 'Technical Specifications'),
    icon: <Settings2 className="w-4 h-4" />,
    keywords: ['engine', 'gearbox', 'fuel', 'deck', 'axle', 'height', 'power']
  },
  condition: {
    label: t('feature.conditionHistory', 'Condition & History'),
    icon: <Shield className="w-4 h-4" />,
    keywords: ['condition', 'service', 'history', 'auction']
  },
  convenience: {
    label: t('feature.convenienceFeatures', 'Convenience Features'),
    icon: <Star className="w-4 h-4" />,
    keywords: ['feature', 'wifi', 'toilet', 'cctv', 'monitor', 'leather', 'premium']
  },
  market: {
    label: t('feature.marketContext', 'Market Context'),
    icon: <Layers className="w-4 h-4" />,
    keywords: ['urgency', 'seller', 'buyer', 'market', 'scrap']
  }
});

function categorizeFactors(factors: ValuationFactor[], categoryConfig: Record<FeatureCategory, { label: string; icon: React.ReactNode; keywords: string[] }>): FeatureGroup[] {
  const groups: FeatureGroup[] = Object.entries(categoryConfig).map(([id, config]) => ({
    id: id as FeatureCategory,
    label: config.label,
    icon: config.icon,
    factors: []
  }));

  factors.forEach(factor => {
    const lowerName = factor.name.toLowerCase();
    let assigned = false;
    
    for (const [id, config] of Object.entries(categoryConfig)) {
      if (config.keywords.some(kw => lowerName.includes(kw))) {
        const group = groups.find(g => g.id === id);
        if (group) {
          group.factors.push(factor);
          assigned = true;
          break;
        }
      }
    }
    
    if (!assigned) {
      const marketGroup = groups.find(g => g.id === 'market');
      if (marketGroup) {
        marketGroup.factors.push(factor);
      }
    }
  });

  return groups.filter(g => g.factors.length > 0);
}

function getInfluenceLevel(contribution: number): InfluenceLevel {
  const abs = Math.abs(contribution);
  if (abs >= 5000) return 'definite';
  if (abs >= 1000) return 'partial';
  return 'none';
}

interface FeatureInfluencePanelProps {
  factors: ValuationFactor[];
  basePrice: number;
}

export function FeatureInfluencePanel({ factors, basePrice }: FeatureInfluencePanelProps) {
  const { t } = useTranslation();
  const [expandedGroups, setExpandedGroups] = useState<Set<FeatureCategory>>(new Set(['core']));

  const toggleGroup = (id: FeatureCategory) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const categoryConfig = useMemo(() => getCategoryConfig(t), [t]);
  const groups = useMemo(() => categorizeFactors(factors, categoryConfig), [factors, categoryConfig]);

  const factorsByInfluence = useMemo(() => {
    const definite = factors.filter(f => getInfluenceLevel(f.currencyContribution || 0) === 'definite');
    const partial = factors.filter(f => getInfluenceLevel(f.currencyContribution || 0) === 'partial');
    const none = factors.filter(f => getInfluenceLevel(f.currencyContribution || 0) === 'none');
    return { definite, partial, none };
  }, [factors]);

  const renderFactorItem = (factor: ValuationFactor, showCategory = false) => {
    const contribution = factor.currencyContribution || 0;
    const influence = getInfluenceLevel(contribution);
    
    return (
      <div 
        key={factor.name}
        className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors"
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          {factor.impact === 'positive' ? (
            <TrendingUp className="w-4 h-4 text-emerald-500 flex-shrink-0" />
          ) : factor.impact === 'negative' ? (
            <TrendingDown className="w-4 h-4 text-red-500 flex-shrink-0" />
          ) : (
            <Minus className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium text-sm truncate">{factor.name}</p>
            <p className="text-xs text-muted-foreground truncate">{factor.description}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Currency contribution */}
          <span className={`text-sm font-mono font-medium whitespace-nowrap ${
            contribution > 0 ? 'text-emerald-500' : 
            contribution < 0 ? 'text-red-500' : 'text-muted-foreground'
          }`}>
            {contribution > 0 ? '+' : ''}€{contribution.toLocaleString()}
          </span>
          
          {/* Weight percentage */}
          <span className="text-xs font-mono text-muted-foreground w-12 text-right">
            {(factor.weight * 100).toFixed(0)}%
          </span>
          
          {/* Influence badge */}
          <Badge 
            variant="outline" 
            className={`text-[10px] h-5 ${
              influence === 'definite' ? 'border-emerald-500/50 text-emerald-600' :
              influence === 'partial' ? 'border-amber-500/50 text-amber-600' :
              'border-muted-foreground/30 text-muted-foreground'
            }`}
          >
            {influence === 'definite' ? 'HIGH' : influence === 'partial' ? 'MED' : 'LOW'}
          </Badge>
        </div>
      </div>
    );
  };

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Layers className="w-5 h-5 text-primary" />
          {t('feature.influenceAnalysis', 'Feature Influence Analysis')}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="by-influence" className="w-full">
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="by-influence">{t('feature.byInfluenceLevel', 'By Influence Level')}</TabsTrigger>
            <TabsTrigger value="by-category">{t('feature.byCategory', 'By Category')}</TabsTrigger>
          </TabsList>
          
          {/* By Influence Level */}
          <TabsContent value="by-influence" className="space-y-4">
            {/* Definite Influence */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge className="bg-emerald-500 hover:bg-emerald-600">{t('feature.definiteInfluence', 'Definite Influence')}</Badge>
                <span className="text-xs text-muted-foreground">{t('feature.impact5000', '€5,000+ impact')}</span>
              </div>
              <div className="space-y-2">
                {factorsByInfluence.definite.length > 0 ? (
                  factorsByInfluence.definite.map(f => renderFactorItem(f))
                ) : (
                  <p className="text-sm text-muted-foreground p-3 bg-muted/20 rounded-lg">
                    {t('feature.noFactorsDefinite', 'No factors with definite influence')}
                  </p>
                )}
              </div>
            </div>
            
            {/* Partial Influence */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="secondary" className="bg-amber-500/20 text-amber-700 hover:bg-amber-500/30">
                  {t('feature.partialInfluence', 'Partial Influence')}
                </Badge>
                <span className="text-xs text-muted-foreground">{t('feature.impact1000', '€1,000-5,000 impact')}</span>
              </div>
              <div className="space-y-2">
                {factorsByInfluence.partial.length > 0 ? (
                  factorsByInfluence.partial.map(f => renderFactorItem(f))
                ) : (
                  <p className="text-sm text-muted-foreground p-3 bg-muted/20 rounded-lg">
                    {t('feature.noFactorsPartial', 'No factors with partial influence')}
                  </p>
                )}
              </div>
            </div>
            
            {/* Minimal Influence */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline">{t('feature.minimalInfluence', 'Minimal Influence')}</Badge>
                <span className="text-xs text-muted-foreground">{t('feature.impactLow', '<€1,000 impact')}</span>
              </div>
              <div className="space-y-2">
                {factorsByInfluence.none.length > 0 ? (
                  factorsByInfluence.none.map(f => renderFactorItem(f))
                ) : (
                  <p className="text-sm text-muted-foreground p-3 bg-muted/20 rounded-lg">
                    {t('feature.noFactorsMinimal', 'No factors with minimal influence')}
                  </p>
                )}
              </div>
            </div>
          </TabsContent>
          
          {/* By Category */}
          <TabsContent value="by-category" className="space-y-2">
            {groups.map(group => {
              const isExpanded = expandedGroups.has(group.id);
              const totalContribution = group.factors.reduce((sum, f) => sum + (f.currencyContribution || 0), 0);
              
              return (
                <Collapsible key={group.id} open={isExpanded} onOpenChange={() => toggleGroup(group.id)}>
                  <CollapsibleTrigger className="w-full">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                      <div className="flex items-center gap-3">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="w-4 h-4 text-muted-foreground" />
                        )}
                        <div className="text-primary">{group.icon}</div>
                        <span className="font-medium text-sm">{group.label}</span>
                        <Badge variant="outline" className="text-xs">
                          {group.factors.length}
                        </Badge>
                      </div>
                      <span className={`font-mono text-sm font-medium ${
                        totalContribution > 0 ? 'text-emerald-500' :
                        totalContribution < 0 ? 'text-red-500' : 'text-muted-foreground'
                      }`}>
                        {totalContribution > 0 ? '+' : ''}€{totalContribution.toLocaleString()}
                      </span>
                    </div>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-8 pr-2 py-2 space-y-2">
                    {group.factors.map(f => renderFactorItem(f))}
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
          </TabsContent>
        </Tabs>
        
        {/* Summary */}
        <div className="mt-6 pt-4 border-t border-border">
          <div className="grid grid-cols-3 gap-4 text-center">
            <div>
              <p className="text-xs text-muted-foreground">{t('feature.mlValuation', 'ML Valuation')}</p>
              <p className="font-mono font-semibold text-blue-500">€{basePrice.toLocaleString()}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{t('feature.afterAllFactors', 'After all factors applied')}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('feature.netFactorImpact', 'Net Factor Impact')}</p>
              <p className={`font-mono font-semibold ${
                factors.reduce((sum, f) => sum + (f.currencyContribution || 0), 0) >= 0 
                  ? 'text-emerald-500' : 'text-red-500'
              }`}>
                {factors.reduce((sum, f) => sum + (f.currencyContribution || 0), 0) >= 0 ? '+' : ''}
                €{factors.reduce((sum, f) => sum + (f.currencyContribution || 0), 0).toLocaleString()}
              </p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{t('feature.cumulativeAdjustments', 'Cumulative € adjustments')}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('feature.predictorsUsed', 'Predictors Used')}</p>
              <p className="font-mono font-semibold">{factors.length}</p>
              <p className="text-[10px] text-muted-foreground mt-0.5">{t('feature.mlFeatures', 'ML features')}</p>
            </div>
          </div>
          
          {/* Clarification note */}
          <div className="mt-3 p-2 rounded-lg bg-muted/30 text-center">
            <p className="text-[10px] text-muted-foreground">
              <span className="font-medium">Note:</span> Factors apply <span className="font-medium">multiplicatively</span> from a €150k baseline. 
              The € values shown are each factor's contribution at its position in the calculation chain.
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

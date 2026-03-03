import { useMemo } from "react";
import { useTranslation } from "@/contexts/TranslationContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { TrendingUp, TrendingDown, ArrowRight, Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { ValuationResult } from "@/lib/valuation-engine";

interface ScenarioComparisonProps {
  baseScenario: {
    name: string;
    result: ValuationResult;
    urgency: number;
    market: string;
  };
  currentScenario: {
    name: string;
    result: ValuationResult;
    urgency: number;
    market: string;
  };
}

export function ScenarioComparison({ baseScenario, currentScenario }: ScenarioComparisonProps) {
  const { t } = useTranslation();
  const priceDelta = currentScenario.result.recommendedReservePrice - baseScenario.result.recommendedReservePrice;
  const percentChange = ((priceDelta / baseScenario.result.recommendedReservePrice) * 100);
  const isPositive = priceDelta > 0;
  const isNeutral = Math.abs(priceDelta) < 100;

  const deltaExplanations = useMemo(() => {
    const explanations: string[] = [];
    
    if (currentScenario.urgency > baseScenario.urgency) {
      explanations.push(`Higher urgency (${baseScenario.urgency} → ${currentScenario.urgency}) typically reduces the reserve price as sellers are more motivated to close quickly.`);
    } else if (currentScenario.urgency < baseScenario.urgency) {
      explanations.push(`Lower urgency (${baseScenario.urgency} → ${currentScenario.urgency}) allows for higher reserve pricing due to flexibility in timing.`);
    }

    if (currentScenario.market !== baseScenario.market) {
      if (currentScenario.market.includes("Africa") || currentScenario.market.includes("Asia")) {
        explanations.push(`Export markets (${currentScenario.market}) often accept older Euro standards but factor in higher shipping costs.`);
      } else {
        explanations.push(`Local EU market typically pays premium for Euro 6 compliance and recent service history.`);
      }
    }

    return explanations;
  }, [baseScenario, currentScenario]);

  return (
    <Card className="border-2 border-primary/20">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-lg">
          {t('scenario.title', 'Scenario Comparison')}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger>
                <Info className="h-4 w-4 text-muted-foreground" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p>{t('scenario.tooltip', 'Compare how different seller urgency and buyer markets affect the recommended price.')}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Price Comparison */}
        <div className="grid grid-cols-3 items-center gap-4">
          <div className="text-center p-4 rounded-lg bg-muted/50">
            <p className="text-xs text-muted-foreground mb-1">{baseScenario.name}</p>
            <p className="text-xl font-bold">
              €{baseScenario.result.recommendedReservePrice.toLocaleString()}
            </p>
          </div>
          
          <div className="flex flex-col items-center">
            <ArrowRight className="h-6 w-6 text-muted-foreground mb-2" />
            <Badge 
              variant={isNeutral ? "secondary" : isPositive ? "default" : "destructive"}
              className="text-sm font-mono"
            >
              {isPositive ? "+" : ""}{priceDelta.toLocaleString()}€
            </Badge>
            <span className={`text-xs mt-1 ${
              isNeutral ? "text-muted-foreground" : 
              isPositive ? "text-green-600" : "text-red-600"
            }`}>
              {isPositive ? "+" : ""}{percentChange.toFixed(1)}%
            </span>
          </div>
          
          <div className="text-center p-4 rounded-lg bg-primary/10">
            <p className="text-xs text-muted-foreground mb-1">{currentScenario.name}</p>
            <p className="text-xl font-bold text-primary">
              €{currentScenario.result.recommendedReservePrice.toLocaleString()}
            </p>
          </div>
        </div>

        <Separator />

        {/* Delta Explanation */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium flex items-center gap-2">
            {isPositive ? (
              <TrendingUp className="h-4 w-4 text-green-600" />
            ) : (
              <TrendingDown className="h-4 w-4 text-red-600" />
            )}
            {isPositive ? t('scenario.whyIncrease', 'Why the increase?') : t('scenario.whyDecrease', 'Why the decrease?')}
          </h4>
          
          {deltaExplanations.length > 0 ? (
            <ul className="space-y-2">
              {deltaExplanations.map((exp, i) => (
                <li key={i} className="text-sm text-muted-foreground flex gap-2">
                  <span className="text-primary">•</span>
                  {exp}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('scenario.minimalChange', 'Minimal change detected between scenarios.')}
            </p>
          )}
        </div>

        <Separator />

        {/* Range Comparison */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{baseScenario.name} Range</p>
            <div className="flex items-center gap-2 text-sm">
              <span>€{baseScenario.result.recommendedStartingPrice.toLocaleString()}</span>
              <span className="text-muted-foreground">to</span>
              <span>€{baseScenario.result.recommendedBuyItNowPrice.toLocaleString()}</span>
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">{currentScenario.name} Range</p>
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              <span>€{currentScenario.result.recommendedStartingPrice.toLocaleString()}</span>
              <span className="text-muted-foreground">to</span>
              <span>€{currentScenario.result.recommendedBuyItNowPrice.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

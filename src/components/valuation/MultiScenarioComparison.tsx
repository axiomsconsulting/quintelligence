import { useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TrendingUp, TrendingDown, Plus, X, Sparkles } from "lucide-react";
import type { ValuationResult } from "@/lib/valuation-engine";

export interface ScenarioConfig {
  id: string;
  name: string;
  urgencyScore: number;
  targetMarket: "local-eu" | "export-africa" | "export-asia";
  storageCostPerDay: number;
  maxBudget: number;
  shippingSensitivity: "low" | "medium" | "high";
}

interface ScenarioSlot {
  config: ScenarioConfig;
  result: ValuationResult | null;
}

interface MultiScenarioComparisonProps {
  scenarios: ScenarioSlot[];
  onRemoveScenario: (id: string) => void;
  onAddScenario: () => void;
  maxScenarios?: number;
}

const TARGET_MARKET_LABELS: Record<string, string> = {
  "local-eu": "Local EU",
  "export-africa": "Africa Export",
  "export-asia": "Asia Export",
};

const URGENCY_LABELS: Record<number, string> = {
  1: "No Rush",
  2: "Low",
  3: "Low",
  4: "Moderate",
  5: "Moderate",
  6: "Moderate",
  7: "High",
  8: "High",
  9: "Urgent",
  10: "Critical",
};

export function MultiScenarioComparison({
  scenarios,
  onRemoveScenario,
  onAddScenario,
  maxScenarios = 4,
}: MultiScenarioComparisonProps) {
  // Calculate max and min prices for comparison
  const priceStats = useMemo(() => {
    const prices = scenarios
      .filter((s) => s.result)
      .map((s) => s.result!.recommendedReservePrice);
    if (prices.length === 0) return { max: 0, min: 0, avg: 0 };
    return {
      max: Math.max(...prices),
      min: Math.min(...prices),
      avg: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
    };
  }, [scenarios]);

  const getBestScenario = useMemo(() => {
    if (scenarios.length === 0) return null;
    return scenarios.reduce((best, current) => {
      if (!current.result) return best;
      if (!best || !best.result) return current;
      return current.result.recommendedReservePrice > best.result.recommendedReservePrice
        ? current
        : best;
    }, null as ScenarioSlot | null);
  }, [scenarios]);

  return (
    <Card className="border-2 border-primary/20">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Sparkles className="h-5 w-5 text-primary" />
            Multi-Scenario Comparison
          </CardTitle>
          {scenarios.length < maxScenarios && (
            <Button variant="outline" size="sm" onClick={onAddScenario}>
              <Plus className="w-4 h-4 mr-1" />
              Add Scenario
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Summary Stats */}
        {scenarios.length > 1 && priceStats.max > 0 && (
          <div className="grid grid-cols-3 gap-4 p-4 bg-muted/30 rounded-lg">
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Lowest</p>
              <p className="text-lg font-bold text-red-600">€{priceStats.min.toLocaleString()}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Average</p>
              <p className="text-lg font-bold">€{priceStats.avg.toLocaleString()}</p>
            </div>
            <div className="text-center">
              <p className="text-xs text-muted-foreground">Highest</p>
              <p className="text-lg font-bold text-emerald-600">€{priceStats.max.toLocaleString()}</p>
            </div>
          </div>
        )}

        {/* Scenario Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {scenarios.map((slot) => {
            const isBest =
              getBestScenario?.config.id === slot.config.id && scenarios.length > 1;
            const isWorst =
              slot.result?.recommendedReservePrice === priceStats.min &&
              priceStats.min !== priceStats.max;

            return (
              <div
                key={slot.config.id}
                className={`relative p-4 rounded-lg border-2 transition-all ${
                  isBest
                    ? "border-emerald-500 bg-emerald-500/5"
                    : isWorst
                    ? "border-red-500/50 bg-red-500/5"
                    : "border-border bg-card"
                }`}
              >
                {/* Remove Button */}
                {scenarios.length > 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="absolute top-2 right-2 h-6 w-6"
                    onClick={() => onRemoveScenario(slot.config.id)}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                )}

                {/* Best Badge */}
                {isBest && (
                  <Badge className="absolute top-2 left-2 bg-emerald-500 text-white">
                    <TrendingUp className="w-3 h-3 mr-1" />
                    Best
                  </Badge>
                )}
                {isWorst && (
                  <Badge variant="destructive" className="absolute top-2 left-2">
                    <TrendingDown className="w-3 h-3 mr-1" />
                    Lowest
                  </Badge>
                )}

                <div className={`space-y-3 ${isBest || isWorst ? "mt-6" : ""}`}>
                  {/* Scenario Name */}
                  <h4 className="font-semibold text-sm truncate">{slot.config.name}</h4>

                  {/* Price */}
                  {slot.result ? (
                    <div>
                      <p className="text-2xl font-bold font-mono">
                        €{slot.result.recommendedReservePrice.toLocaleString()}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Range: €{slot.result.priceRange.low.toLocaleString()} - €
                        {slot.result.priceRange.high.toLocaleString()}
                      </p>
                    </div>
                  ) : (
                    <div className="h-12 flex items-center justify-center">
                      <p className="text-sm text-muted-foreground">Calculating...</p>
                    </div>
                  )}

                  {/* Parameters */}
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Urgency</span>
                      <Badge variant="outline" className="text-xs">
                        {URGENCY_LABELS[slot.config.urgencyScore]} ({slot.config.urgencyScore}/10)
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Market</span>
                      <span className="font-medium">
                        {TARGET_MARKET_LABELS[slot.config.targetMarket]}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Storage/day</span>
                      <span className="font-mono">€{slot.config.storageCostPerDay}</span>
                    </div>
                  </div>

                  {/* Starting Price */}
                  {slot.result && (
                    <div className="pt-2 border-t border-border/50">
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Starting</span>
                        <span className="font-mono text-primary">
                          €{slot.result.recommendedStartingPrice.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between text-xs">
                        <span className="text-muted-foreground">Buy Now</span>
                        <span className="font-mono">
                          €{slot.result.recommendedBuyItNowPrice.toLocaleString()}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Add Scenario Placeholder */}
          {scenarios.length < maxScenarios && (
            <div
              onClick={onAddScenario}
              className="flex flex-col items-center justify-center p-8 rounded-lg border-2 border-dashed border-muted-foreground/30 hover:border-primary/50 cursor-pointer transition-colors min-h-[200px]"
            >
              <Plus className="w-8 h-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">Add Scenario</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

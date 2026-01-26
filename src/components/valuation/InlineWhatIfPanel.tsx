import { useState, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { TrendingUp, TrendingDown, ArrowRight, RefreshCw, Lightbulb, HelpCircle } from "lucide-react";
import { 
  calculateReservePrice, 
  type BusData, 
  type SellerPersona, 
  type BuyerPersona,
  type ValuationResult 
} from "@/lib/valuation-engine";

interface InlineWhatIfPanelProps {
  busData: BusData;
  baseResult: ValuationResult;
}

const TARGET_MARKET_LABELS: Record<string, string> = {
  "local-eu": "Local EU",
  "export-africa": "Export Africa",
  "export-asia": "Export Asia",
};

const SHIPPING_COSTS: Record<string, number> = {
  "local-eu": 2500,
  "export-africa": 8500,
  "export-asia": 12000,
};

export function InlineWhatIfPanel({ busData, baseResult }: InlineWhatIfPanelProps) {
  const [urgency, setUrgency] = useState(5);
  const [targetMarket, setTargetMarket] = useState<"local-eu" | "export-africa" | "export-asia">("local-eu");
  const [storageCost, setStorageCost] = useState(15);

  const scenarioResult = useMemo(() => {
    const seller: SellerPersona = {
      orgName: "What-If Scenario",
      urgencyScore: urgency,
      storageCostPerDay: storageCost,
    };
    
    const buyer: BuyerPersona = {
      region: TARGET_MARKET_LABELS[targetMarket],
      maxBudget: 150000,
      shippingSensitivity: targetMarket === "local-eu" ? "low" : "high",
    };
    
    return calculateReservePrice(busData, seller, buyer);
  }, [busData, urgency, targetMarket, storageCost]);

  const priceDelta = scenarioResult.recommendedReservePrice - baseResult.recommendedReservePrice;
  const percentChange = ((priceDelta / baseResult.recommendedReservePrice) * 100);
  const isPositive = priceDelta > 0;
  const isNeutral = Math.abs(priceDelta) < 500;

  const handleReset = () => {
    setUrgency(5);
    setTargetMarket("local-eu");
    setStorageCost(15);
  };

  const getExplanation = () => {
    const explanations: string[] = [];
    
    if (urgency > 6) {
      explanations.push("Higher urgency reduces the recommended reserve as sellers are more motivated to close quickly.");
    } else if (urgency < 4) {
      explanations.push("Lower urgency allows for higher pricing due to flexibility in timing.");
    }
    
    if (targetMarket !== "local-eu") {
      explanations.push(`Export markets (${TARGET_MARKET_LABELS[targetMarket]}) factor in shipping costs of ~€${SHIPPING_COSTS[targetMarket].toLocaleString()}.`);
    }
    
    return explanations.length > 0 ? explanations : ["Current scenario matches the baseline configuration."];
  };

  return (
    <Card className="border-2 border-dashed border-primary/30 bg-gradient-to-br from-primary/5 to-transparent">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Lightbulb className="w-5 h-5 text-amber-500" />
              What-If Scenario
            </CardTitle>
            <CardDescription>
              Explore how different conditions affect pricing
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={handleReset}>
            <RefreshCw className="w-4 h-4 mr-1" />
            Reset
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Scenario Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Urgency Slider */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="flex items-center gap-1 text-sm">
                Sale Urgency
                <TooltipProvider>
                  <Tooltip>
                    <TooltipTrigger>
                      <HelpCircle className="w-3 h-3 text-muted-foreground" />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-xs">
                      <p>Higher urgency = lower reserve price. Sellers under time pressure accept lower bids.</p>
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              </Label>
              <Badge variant={urgency >= 7 ? "destructive" : urgency <= 3 ? "default" : "secondary"}>
                {urgency}/10
              </Badge>
            </div>
            <Slider
              value={[urgency]}
              onValueChange={(v) => setUrgency(v[0])}
              min={1}
              max={10}
              step={1}
            />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>No Rush</span>
              <span>Urgent</span>
            </div>
          </div>

          {/* Target Market */}
          <div className="space-y-3">
            <Label className="text-sm">Target Market</Label>
            <Select value={targetMarket} onValueChange={(v) => setTargetMarket(v as typeof targetMarket)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="local-eu">Local EU Market</SelectItem>
                <SelectItem value="export-africa">Export - Africa</SelectItem>
                <SelectItem value="export-asia">Export - Asia</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[10px] text-muted-foreground">
              Shipping: €{SHIPPING_COSTS[targetMarket].toLocaleString()}
            </p>
          </div>

          {/* Storage Cost */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm">Storage €/day</Label>
              <Badge variant="outline">{storageCost}</Badge>
            </div>
            <Slider
              value={[storageCost]}
              onValueChange={(v) => setStorageCost(v[0])}
              min={0}
              max={50}
              step={5}
            />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>Free</span>
              <span>€50/day</span>
            </div>
          </div>
        </div>

        {/* Price Comparison */}
        <div className="grid grid-cols-3 items-center gap-4 bg-background/50 rounded-xl p-4">
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">Base Scenario</p>
            <p className="text-xl font-bold font-mono">
              €{baseResult.recommendedReservePrice.toLocaleString()}
            </p>
          </div>
          
          <div className="flex flex-col items-center">
            <ArrowRight className="h-5 w-5 text-muted-foreground mb-2" />
            <Badge 
              variant={isNeutral ? "secondary" : isPositive ? "default" : "destructive"}
              className="font-mono"
            >
              {isPositive ? "+" : ""}{priceDelta.toLocaleString()}€
            </Badge>
            <span className={`text-xs mt-1 ${
              isNeutral ? "text-muted-foreground" : 
              isPositive ? "text-emerald-600" : "text-red-600"
            }`}>
              {isPositive ? "+" : ""}{percentChange.toFixed(1)}%
            </span>
          </div>
          
          <div className="text-center">
            <p className="text-xs text-muted-foreground mb-1">What-If Result</p>
            <p className="text-xl font-bold font-mono text-primary">
              €{scenarioResult.recommendedReservePrice.toLocaleString()}
            </p>
          </div>
        </div>

        {/* Explanation */}
        <div className="bg-muted/30 rounded-lg p-3 space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2">
            {isPositive ? (
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            ) : priceDelta < 0 ? (
              <TrendingDown className="h-4 w-4 text-red-600" />
            ) : null}
            Why this change?
          </h4>
          <ul className="space-y-1">
            {getExplanation().map((exp, i) => (
              <li key={i} className="text-xs text-muted-foreground flex gap-2">
                <span className="text-primary">•</span>
                {exp}
              </li>
            ))}
          </ul>
        </div>

        {/* Price Range Comparison */}
        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border">
          <div>
            <p className="text-xs text-muted-foreground mb-1">Base Range</p>
            <p className="text-sm font-mono">
              €{baseResult.recommendedStartingPrice.toLocaleString()} → €{baseResult.recommendedBuyItNowPrice.toLocaleString()}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground mb-1">Scenario Range</p>
            <p className="text-sm font-mono text-primary">
              €{scenarioResult.recommendedStartingPrice.toLocaleString()} → €{scenarioResult.recommendedBuyItNowPrice.toLocaleString()}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

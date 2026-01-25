import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { LineChart, Users, Target, HelpCircle, TrendingUp, TrendingDown, Minus, Loader2, RotateCcw, Package, Columns } from "lucide-react";
import { BusSelector } from "@/components/valuation/BusSelector";
import { ScenarioComparison } from "@/components/valuation/ScenarioComparison";
import { MultiScenarioComparison, type ScenarioConfig } from "@/components/valuation/MultiScenarioComparison";
import { 
  calculateReservePrice, 
  type BusData, 
  type SellerPersona, 
  type BuyerPersona,
  type ValuationResult 
} from "@/lib/valuation-engine";
import type { Tables } from "@/integrations/supabase/types";

type BusRecord = Tables<"buses">;

const SHIPPING_COSTS: Record<string, number> = {
  "local-eu": 2500,
  "export-africa": 8500,
  "export-asia": 12000,
};

const TARGET_MARKET_LABELS: Record<string, string> = {
  "local-eu": "Local EU",
  "export-africa": "Export Africa",
  "export-asia": "Export Asia",
};

interface ScenarioState {
  urgencyScore: number;
  storageCostPerDay: number;
  minimumAsk: number | undefined;
  targetMarket: "local-eu" | "export-africa" | "export-asia";
  maxBudget: number;
  shippingSensitivity: "low" | "medium" | "high";
}

const DEFAULT_SCENARIO: ScenarioState = {
  urgencyScore: 5,
  storageCostPerDay: 15,
  minimumAsk: undefined,
  targetMarket: "local-eu",
  maxBudget: 100000,
  shippingSensitivity: "medium",
};

// Preset scenarios for multi-comparison
const PRESET_SCENARIOS: Omit<ScenarioConfig, "id">[] = [
  { name: "Quick Sale (EU)", urgencyScore: 8, targetMarket: "local-eu", storageCostPerDay: 25, maxBudget: 80000, shippingSensitivity: "low" },
  { name: "Standard (EU)", urgencyScore: 5, targetMarket: "local-eu", storageCostPerDay: 15, maxBudget: 100000, shippingSensitivity: "medium" },
  { name: "Africa Export", urgencyScore: 4, targetMarket: "export-africa", storageCostPerDay: 10, maxBudget: 60000, shippingSensitivity: "high" },
  { name: "Asia Export", urgencyScore: 3, targetMarket: "export-asia", storageCostPerDay: 10, maxBudget: 70000, shippingSensitivity: "high" },
];

export default function ScenarioAnalysis() {
  const [searchParams] = useSearchParams();
  const preselectedBusId = searchParams.get("busId");
  
  const [selectedBus, setSelectedBus] = useState<BusRecord | null>(null);
  const [scenario, setScenario] = useState<ScenarioState>(DEFAULT_SCENARIO);
  const [isCalculating, setIsCalculating] = useState(false);
  const [baseResult, setBaseResult] = useState<ValuationResult | null>(null);
  const [scenarioResult, setScenarioResult] = useState<ValuationResult | null>(null);
  const [activeTab, setActiveTab] = useState<"single" | "multi">("single");
  
  // Multi-scenario state
  const [multiScenarios, setMultiScenarios] = useState<Array<{ config: ScenarioConfig; result: ValuationResult | null }>>([]);


  // Calculate valuation when bus or scenario changes
  useEffect(() => {
    if (!selectedBus) {
      setBaseResult(null);
      setScenarioResult(null);
      return;
    }

    setIsCalculating(true);
    
    const timer = setTimeout(() => {
      const busData: BusData = {
        id: selectedBus.id,
        make: selectedBus.make,
        model: selectedBus.model,
        year: selectedBus.year,
        mileage: selectedBus.mileage,
        vin: selectedBus.vin || undefined,
        serviceHistoryType: (selectedBus.service_history_type as "full" | "partial" | "none") || "partial",
        conditionRating: selectedBus.condition_rating || 7,
        euroNorm: selectedBus.euro_norm || undefined,
        height: selectedBus.height || undefined,
        kw: selectedBus.kw || undefined,
        scrapFlg: selectedBus.scrap_flg || false,
        brand: selectedBus.brand || selectedBus.make,
      };

      // Base scenario (neutral)
      const baseSeller: SellerPersona = {
        orgName: "Scenario Analysis",
        urgencyScore: 5,
        storageCostPerDay: 10,
      };
      const baseBuyer: BuyerPersona = {
        region: "Local EU",
        maxBudget: 150000,
        shippingSensitivity: "medium",
      };
      const base = calculateReservePrice(busData, baseSeller, baseBuyer);
      setBaseResult(base);

      // Current scenario
      const currentSeller: SellerPersona = {
        orgName: "Scenario Analysis",
        urgencyScore: scenario.urgencyScore,
        storageCostPerDay: scenario.storageCostPerDay,
      };
      const currentBuyer: BuyerPersona = {
        region: TARGET_MARKET_LABELS[scenario.targetMarket],
        maxBudget: scenario.maxBudget,
        shippingSensitivity: scenario.shippingSensitivity,
      };
      const current = calculateReservePrice(busData, currentSeller, currentBuyer, scenario.minimumAsk);
      setScenarioResult(current);

      setIsCalculating(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [selectedBus, scenario]);

  // Calculate multi-scenario results when bus or scenarios change
  useEffect(() => {
    if (!selectedBus || multiScenarios.length === 0) return;

    const busData: BusData = {
      id: selectedBus.id,
      make: selectedBus.make,
      model: selectedBus.model,
      year: selectedBus.year,
      mileage: selectedBus.mileage,
      vin: selectedBus.vin || undefined,
      serviceHistoryType: (selectedBus.service_history_type as "full" | "partial" | "none") || "partial",
      conditionRating: selectedBus.condition_rating || 7,
      euroNorm: selectedBus.euro_norm || undefined,
      height: selectedBus.height || undefined,
      kw: selectedBus.kw || undefined,
      scrapFlg: selectedBus.scrap_flg || false,
      brand: selectedBus.brand || selectedBus.make,
    };

    const updatedScenarios = multiScenarios.map((slot) => {
      const seller: SellerPersona = {
        orgName: "Multi-Scenario",
        urgencyScore: slot.config.urgencyScore,
        storageCostPerDay: slot.config.storageCostPerDay,
      };
      const buyer: BuyerPersona = {
        region: TARGET_MARKET_LABELS[slot.config.targetMarket],
        maxBudget: slot.config.maxBudget,
        shippingSensitivity: slot.config.shippingSensitivity,
      };
      const result = calculateReservePrice(busData, seller, buyer);
      return { ...slot, result };
    });

    setMultiScenarios(updatedScenarios);
  }, [selectedBus, multiScenarios.map((s) => JSON.stringify(s.config)).join(",")]);

  // Initialize with preset scenarios when switching to multi mode
  const initializeMultiScenarios = () => {
    const scenarios = PRESET_SCENARIOS.slice(0, 2).map((preset, idx) => ({
      config: { ...preset, id: `scenario-${idx}-${Date.now()}` },
      result: null as ValuationResult | null,
    }));
    setMultiScenarios(scenarios);
  };

  const addScenario = () => {
    if (multiScenarios.length >= 4) return;
    const nextPreset = PRESET_SCENARIOS[multiScenarios.length] || PRESET_SCENARIOS[0];
    const newScenario = {
      config: { ...nextPreset, id: `scenario-${multiScenarios.length}-${Date.now()}` },
      result: null as ValuationResult | null,
    };
    setMultiScenarios([...multiScenarios, newScenario]);
  };

  const removeScenario = (id: string) => {
    setMultiScenarios(multiScenarios.filter((s) => s.config.id !== id));
  };

  const handleReset = () => {
    setScenario(DEFAULT_SCENARIO);
  };

  const shippingCost = SHIPPING_COSTS[scenario.targetMarket] || 0;

  const getImpactIcon = (impact: "positive" | "negative" | "neutral") => {
    switch (impact) {
      case "positive":
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "negative":
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="container mx-auto py-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          <LineChart className="h-8 w-8 text-primary" />
          Scenario Analysis
        </h1>
        <p className="text-muted-foreground mt-2">
          Explore "what-if" pricing scenarios for existing buses without creating new records
        </p>
      </div>

      {/* Bus Selector */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="text-lg">Select a Bus</CardTitle>
          <CardDescription>
            Choose an existing bus from your inventory to analyze pricing scenarios
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BusSelector 
            onSelect={setSelectedBus} 
            selectedBusId={selectedBus?.id || preselectedBusId || undefined} 
          />
        </CardContent>
      </Card>

      {selectedBus && (
        <Tabs value={activeTab} onValueChange={(v) => {
          setActiveTab(v as "single" | "multi");
          if (v === "multi" && multiScenarios.length === 0) {
            initializeMultiScenarios();
          }
        }}>
          <TabsList className="mb-6">
            <TabsTrigger value="single" className="gap-2">
              <Target className="w-4 h-4" />
              Single Scenario
            </TabsTrigger>
            <TabsTrigger value="multi" className="gap-2">
              <Columns className="w-4 h-4" />
              Multi-Comparison
            </TabsTrigger>
          </TabsList>

          <TabsContent value="single">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left: Scenario Controls */}
          <div className="space-y-6">
            {/* Seller Persona */}
            <Card>
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Users className="h-5 w-5 text-amber-500" />
                    Hypothetical Seller Context
                  </CardTitle>
                  <Button variant="ghost" size="sm" onClick={handleReset}>
                    <RotateCcw className="h-4 w-4 mr-1" />
                    Reset
                  </Button>
                </div>
                <CardDescription>
                  Adjust seller motivations to see price impact
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <Label className="flex items-center gap-2">
                      Sale Urgency
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger>
                            <HelpCircle className="h-3 w-3 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p>Higher urgency = lower reserve price. Sellers under pressure accept lower bids.</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    </Label>
                    <Badge variant={
                      scenario.urgencyScore >= 7 ? "destructive" :
                      scenario.urgencyScore >= 4 ? "secondary" : "default"
                    }>
                      {scenario.urgencyScore}/10
                    </Badge>
                  </div>
                  <Slider
                    value={[scenario.urgencyScore]}
                    onValueChange={(v) => setScenario(s => ({ ...s, urgencyScore: v[0] }))}
                    min={1}
                    max={10}
                    step={1}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>No Rush</span>
                    <span>Moderate</span>
                    <span>Urgent</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="storage-cost">Storage Cost / Day (€)</Label>
                    <Input
                      id="storage-cost"
                      type="number"
                      value={scenario.storageCostPerDay}
                      onChange={(e) => setScenario(s => ({ ...s, storageCostPerDay: Number(e.target.value) }))}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="min-ask">Seller's Minimum Ask (€)</Label>
                    <Input
                      id="min-ask"
                      type="number"
                      placeholder="Optional"
                      value={scenario.minimumAsk || ""}
                      onChange={(e) => setScenario(s => ({ 
                        ...s, 
                        minimumAsk: e.target.value ? Number(e.target.value) : undefined 
                      }))}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Buyer Persona */}
            <Card>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Target className="h-5 w-5 text-primary" />
                  Hypothetical Buyer Context
                </CardTitle>
                <CardDescription>
                  Adjust target market and budget constraints
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Target Market</Label>
                  <Select 
                    value={scenario.targetMarket} 
                    onValueChange={(v: "local-eu" | "export-africa" | "export-asia") => 
                      setScenario(s => ({ 
                        ...s, 
                        targetMarket: v,
                        shippingSensitivity: v === "local-eu" ? "low" : v === "export-africa" ? "medium" : "high"
                      }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="local-eu">Local EU Market</SelectItem>
                      <SelectItem value="export-africa">Export - Africa</SelectItem>
                      <SelectItem value="export-asia">Export - Asia</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Est. shipping cost: <span className="font-mono font-medium">€{shippingCost.toLocaleString()}</span>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="max-budget">Max Buyer Budget (€)</Label>
                  <Input
                    id="max-budget"
                    type="number"
                    value={scenario.maxBudget}
                    onChange={(e) => setScenario(s => ({ ...s, maxBudget: Number(e.target.value) }))}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right: Results */}
          <div className="space-y-6">
            {isCalculating ? (
              <Card className="flex items-center justify-center py-20">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </Card>
            ) : scenarioResult && baseResult ? (
              <>
                {/* Scenario Comparison */}
                <ScenarioComparison 
                  baseScenario={{
                    name: "Base (Neutral)",
                    result: baseResult,
                    urgency: 5,
                    market: "Local EU"
                  }}
                  currentScenario={{
                    name: "Your Scenario",
                    result: scenarioResult,
                    urgency: scenario.urgencyScore,
                    market: TARGET_MARKET_LABELS[scenario.targetMarket]
                  }}
                />

                {/* Price Factors */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-lg">Price Factors</CardTitle>
                    <CardDescription>
                      Factors influencing the current scenario valuation
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {scenarioResult.factors.map((factor, idx) => (
                      <TooltipProvider key={idx}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <div className="flex items-center justify-between p-2 rounded-md bg-muted/30 hover:bg-muted/50 transition-colors cursor-help">
                              <div className="flex items-center gap-2">
                                {getImpactIcon(factor.impact)}
                                <span className="text-sm">{factor.name}</span>
                              </div>
                              <Badge variant="outline" className="text-xs">
                                {(factor.weight * 100).toFixed(0)}%
                              </Badge>
                            </div>
                          </TooltipTrigger>
                          <TooltipContent className="max-w-xs">
                            <p>{factor.description}</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    ))}
                  </CardContent>
                </Card>

                {/* Reasonableness Score */}
                {scenarioResult.reasonablenessScore && (
                  <Card>
                    <CardContent className="pt-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm text-muted-foreground">Reasonableness Score</p>
                          <p className="text-sm">{scenarioResult.reasonablenessScore.negotiationTip}</p>
                        </div>
                        <Badge variant={
                          scenarioResult.reasonablenessScore.status === "reasonable" ? "default" :
                          scenarioResult.reasonablenessScore.status === "optimistic" ? "secondary" : "destructive"
                        }>
                          {scenarioResult.reasonablenessScore.deviationPercent.toFixed(0)}% deviation
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Bundle Recommendation */}
                {scenarioResult.bundleRecommendation && (
                  <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-900/10">
                    <CardContent className="pt-6">
                      <div className="flex items-center gap-3">
                        <Package className="h-5 w-5 text-amber-600" />
                        <div>
                          <p className="font-medium text-amber-800 dark:text-amber-200">
                            Bundle Recommendation
                          </p>
                          <p className="text-sm text-amber-700 dark:text-amber-300">
                            {scenarioResult.bundleRecommendation.reason}
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            ) : (
              <Card className="flex flex-col items-center justify-center py-20 text-center">
                <LineChart className="h-12 w-12 text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground">
                  Select a bus to start scenario analysis
                </p>
              </Card>
            )}
          </div>
        </div>
          </TabsContent>

          <TabsContent value="multi">
            <MultiScenarioComparison
              scenarios={multiScenarios}
              onAddScenario={addScenario}
              onRemoveScenario={removeScenario}
              maxScenarios={4}
            />
          </TabsContent>
        </Tabs>
      )}

      {/* Help Text */}
      {!selectedBus && (
        <Card className="mt-6 bg-muted/30">
          <CardContent className="pt-6">
            <div className="text-center">
              <h3 className="font-semibold mb-2">How Scenario Analysis Works</h3>
              <p className="text-sm text-muted-foreground max-w-2xl mx-auto">
                Select an existing bus from your inventory, then adjust hypothetical seller urgency 
                and buyer market parameters to see how they affect the recommended price range. 
                This is a read-only analysis tool — no records are created or modified.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

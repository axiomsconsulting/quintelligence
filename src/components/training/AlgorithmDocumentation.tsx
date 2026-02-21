import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { 
  Brain, 
  Calculator,
  TrendingUp,
  TrendingDown,
  BookOpen,
  Beaker,
  Layers,
  Scale,
  FileText,
  ExternalLink,
  Info,
  Zap,
  BarChart3
} from "lucide-react";
import { format } from "date-fns";

// Algorithm constants from calculator.ts
const ALGORITHM_DETAILS = {
  name: "Comparable-First Multiplicative Factor Model",
  version: "4.0",
  type: "Ensemble (Comparable-Weighted + Factor-Adjusted)",
  description: "A hybrid valuation model that prioritises real comparable sales and historical auction data as the primary pricing signal. When sufficient comparables are available (tunable threshold, default ≥10), the weighted average of comparable sales becomes the baseline price. For unknown or rare bus models with insufficient comparables, the system falls back to MSRP as an initial propensity estimate, which is then refined by multiplicative pricing factors.",
  
  methodology: {
    title: "Comparable-First Methodology",
    steps: [
      "1. Fetch all comparable sales from auction_history and scraped_comparables tables.",
      "2. Score each comparable by similarity (Make 40%, Model 20%, Year 20%, Mileage 15%, Euro Norm 5%) and recency (exponential decay).",
      "3. If comparable count ≥ threshold (configurable: 10, 25, 50, 100), compute a weighted average price as the baseline.",
      "4. If comparables are insufficient, fall back to curated 2025/2026 MSRP database with fuzzy matching (exact make+model → partial model → token-overlap similarity → cross-make fuzzy) as initial propensity.",
      "5. Apply multiplicative factor adjustments (age, emission standard, features, condition, etc.) to the chosen baseline.",
      "6. Round to nearest €500 and derive Starting Price (70-80% of reserve) and Buy Now Price (110% of reserve).",
    ],
    rationale: "MSRP of used buses is often unavailable, unreliable, or AI-fabricated. Real comparable sales from auctions and marketplaces provide a factual market signal. The curated 2025/2026 MSRP database with fuzzy string matching ensures accurate baseline pricing when comparables are insufficient. As the comparable database grows, the model self-calibrates to market reality."
  },
  
  factors: [
    { name: "Euro Norm", weight: "High", type: "Categorical", impact: "Euro 6: +40%, Euro 5: baseline, Euro 4: -25%, Euro 3: -45%", rationale: "City zone regulations create sharp value cliffs between emission standards" },
    { name: "Age Depreciation", weight: "High", type: "Continuous", impact: "-6.5% per year compound", rationale: "Linear depreciation observed in auction data (correlation: -0.46)" },
    { name: "Scrap Status", weight: "Critical", type: "Binary", impact: "Flat €800-1,500 value", rationale: "Separate pricing regime for end-of-life assets" },
    { name: "Height Premium", weight: "Medium", type: "Threshold", impact: ">3.4m: +15% (luxury coach)", rationale: "Taller coaches indicate touring/luxury segment" },
    { name: "Brand Premium", weight: "Medium", type: "Categorical", impact: "Van Hool, Neoplan, Irizar, Setra: +20%", rationale: "Premium manufacturers command higher resale values" },
    { name: "Mileage", weight: "Medium", type: "Continuous", impact: "-2% per 100k km above average", rationale: "Above-average mileage reduces mechanical life expectancy" },
    { name: "Gearbox Type", weight: "Low", type: "Categorical", impact: "Automatic: +8%, Semi-auto: +5%", rationale: "Operator preference for automatic transmission" },
    { name: "Fuel Type", weight: "Low", type: "Categorical", impact: "Electric: +25%, Hybrid: +15%, CNG: +10%", rationale: "Green fleet initiatives drive premium pricing" },
    { name: "Engine Condition", weight: "Low", type: "Categorical", impact: "Excellent: +10%, Critical: -30%", rationale: "Running condition directly impacts immediate usability" },
    { name: "Premium Features", weight: "Tie-breaker", type: "Additive", impact: "+0.8% per feature, max +7%", rationale: "WiFi, toilet, A/C, CCTV, leather seats etc. provide marginal differentiation for touring coaches" },
    { name: "MSRP Database Match", weight: "High", type: "Fuzzy Lookup", impact: "4-tier: exact → partial → token → cross-make", rationale: "Curated 2025/2026 MSRP database with string similarity scoring replaces hardcoded fallback maps for accurate baseline pricing" },
  ],
  
  formula: `
Baseline Selection:
  IF comparable_count ≥ threshold THEN
    baseline = Σ(price_i × similarity_i × recency_i) / Σ(similarity_i × recency_i)
  ELSE
    baseline = MSRP Lookup (DB → AI → Make Fallback)

Reserve Price = baseline
  × Euro Norm Multiplier 
  × (1 - Age × 0.065)
  × Height Premium (if applicable)
  × Brand Premium (if applicable)
  × Mileage Adjustment
  × Gearbox Multiplier
  × Fuel Multiplier
  × Engine State Multiplier
  × (1 + Feature Bonus)
  × Failed Auction Discount (if applicable)
  `,
  
  academicReferences: [
    { 
      title: "Optimal Reserve Prices in Name-Your-Own-Price Auctions", 
      authors: "Han et al.", 
      year: 2021,
      link: "/papers/han-et-al-2021-reserve-pricing.pdf",
      relevance: "Informs reserve-to-starting price ratio recommendations"
    },
  ],
  
  temporalBias: {
    method: "Exponential Decay Weighting",
    formula: "weight = e^(-0.003 × days_since_sale)",
    rationale: "Recent sales (< 90 days) weighted more heavily to capture current market conditions. This prevents stale data from distorting the comparable average."
  }
};

export function AlgorithmDocumentation({ defaultTab }: { defaultTab?: string }) {
  const [activeTab, setActiveTab] = useState(defaultTab || "overview");

  // Fetch historical valuation performance
  const { data: valuationStats } = useQuery({
    queryKey: ["valuation-performance-stats"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("recommended_price, output_data, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      
      if (error) throw error;
      
      // Analyze factor usage across valuations
      const factorUsage: Record<string, { count: number; avgContribution: number }> = {};
      let totalValuations = 0;
      
      data?.forEach(log => {
        totalValuations++;
        const output = log.output_data as Record<string, unknown>;
        const factors = output?.factors as Array<{ name: string; currencyContribution?: number }> | undefined;
        
        factors?.forEach(factor => {
          if (!factorUsage[factor.name]) {
            factorUsage[factor.name] = { count: 0, avgContribution: 0 };
          }
          factorUsage[factor.name].count++;
          if (factor.currencyContribution) {
            factorUsage[factor.name].avgContribution += factor.currencyContribution;
          }
        });
      });
      
      // Calculate averages
      Object.keys(factorUsage).forEach(key => {
        if (factorUsage[key].count > 0) {
          factorUsage[key].avgContribution /= factorUsage[key].count;
        }
      });
      
      return { totalValuations, factorUsage };
    },
  });

  const { data: activeModel } = useQuery({
    queryKey: ["active-model-version"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("model_versions")
        .select("*")
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
                <Brain className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-xl">{ALGORITHM_DETAILS.name}</CardTitle>
                <CardDescription className="flex items-center gap-2 mt-1">
                  <Badge variant="outline">v{ALGORITHM_DETAILS.version}</Badge>
                  <Badge variant="secondary">{ALGORITHM_DETAILS.type}</Badge>
                  {activeModel && (
                    <Badge variant="default" className="gap-1">
                      <Zap className="w-3 h-3" />
                      {activeModel.name} Active
                    </Badge>
                  )}
                </CardDescription>
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">{ALGORITHM_DETAILS.description}</p>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid grid-cols-4 w-full max-w-lg">
          <TabsTrigger value="overview" className="gap-1.5">
            <Layers className="h-4 w-4" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="factors" className="gap-1.5">
            <Calculator className="h-4 w-4" />
            Factors
          </TabsTrigger>
          <TabsTrigger value="performance" className="gap-1.5">
            <BarChart3 className="h-4 w-4" />
            Performance
          </TabsTrigger>
          <TabsTrigger value="research" className="gap-1.5">
            <BookOpen className="h-4 w-4" />
            Research
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Beaker className="h-5 w-5" />
                How the Model Works
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                  <div className="flex items-center gap-2 mb-2">
                    <Scale className="h-5 w-5 text-primary" />
                    <span className="font-medium">Base Price</span>
                  </div>
                  <p className="text-lg font-bold">Comparable-First</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Weighted average from real sales; MSRP only as fallback for rare buses
                  </p>
                </div>
                
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <div className="flex items-center gap-2 mb-2">
                    <Calculator className="h-5 w-5 text-primary" />
                    <span className="font-medium">Pricing Factors</span>
                  </div>
                  <p className="text-2xl font-bold">{ALGORITHM_DETAILS.factors.length}</p>
                  <p className="text-xs text-muted-foreground mt-1">Multiplicative adjustments applied</p>
                </div>
                
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <div className="flex items-center gap-2 mb-2">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    <span className="font-medium">Model Accuracy</span>
                  </div>
                  <p className="text-2xl font-bold font-mono">
                    {activeModel?.accuracy_score 
                      ? `${(Number(activeModel.accuracy_score) * 100).toFixed(1)}%`
                      : 'N/A'}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">On validation dataset</p>
                </div>
              </div>

              <div className="p-4 rounded-lg bg-card border">
                <h4 className="font-medium mb-3">Valuation Formula</h4>
                <pre className="text-sm font-mono bg-muted/50 p-4 rounded-lg overflow-x-auto whitespace-pre-wrap">
                  {ALGORITHM_DETAILS.formula.trim()}
                </pre>
              </div>

              {/* Comparable-First Methodology */}
              <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                <h4 className="font-medium mb-2">{ALGORITHM_DETAILS.methodology.title}</h4>
                <p className="text-sm text-muted-foreground mb-3">{ALGORITHM_DETAILS.methodology.rationale}</p>
                <ol className="text-sm space-y-1 text-muted-foreground">
                  {ALGORITHM_DETAILS.methodology.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>

              <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20">
                <div className="flex items-start gap-3">
                  <Info className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-medium text-amber-600 dark:text-amber-400">Temporal Bias Correction</h4>
                    <p className="text-sm text-muted-foreground mt-1">
                      {ALGORITHM_DETAILS.temporalBias.rationale}
                    </p>
                    <code className="text-xs font-mono mt-2 block bg-muted/50 px-2 py-1 rounded">
                      {ALGORITHM_DETAILS.temporalBias.formula}
                    </code>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Factors Tab */}
        <TabsContent value="factors">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Pricing Factor Weights</CardTitle>
              <CardDescription>
                Each factor multiplies the base price. Factors are applied sequentially in order of importance.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>Factor</TableHead>
                      <TableHead>Weight</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Impact</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {ALGORITHM_DETAILS.factors.map((factor, idx) => (
                      <TableRow key={idx}>
                        <TableCell className="font-medium">{factor.name}</TableCell>
                        <TableCell>
                          <Badge variant={
                            factor.weight === 'Critical' ? 'destructive' :
                            factor.weight === 'High' ? 'default' :
                            factor.weight === 'Medium' ? 'secondary' : 'outline'
                          }>
                            {factor.weight}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{factor.type}</TableCell>
                        <TableCell className="text-sm font-mono">{factor.impact}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <Accordion type="single" collapsible className="mt-6">
                {ALGORITHM_DETAILS.factors.map((factor, idx) => (
                  <AccordionItem key={idx} value={`factor-${idx}`}>
                    <AccordionTrigger className="hover:no-underline">
                      <div className="flex items-center gap-2">
                        <span>{factor.name}</span>
                        <Badge variant="outline" className="text-xs">{factor.weight}</Badge>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-2 pt-2">
                        <p className="text-sm text-muted-foreground">{factor.rationale}</p>
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-muted-foreground">Impact:</span>
                          <code className="bg-muted px-2 py-0.5 rounded text-xs font-mono">
                            {factor.impact}
                          </code>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Performance Tab */}
        <TabsContent value="performance">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Historical Valuation Performance</CardTitle>
              <CardDescription>
                Analysis of {valuationStats?.totalValuations || 0} recent valuations
              </CardDescription>
            </CardHeader>
            <CardContent>
              {valuationStats && valuationStats.totalValuations > 0 ? (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="p-4 rounded-lg bg-muted/50 border">
                      <p className="text-xs text-muted-foreground">Total Valuations</p>
                      <p className="text-2xl font-bold">{valuationStats.totalValuations}</p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50 border">
                      <p className="text-xs text-muted-foreground">Factors Tracked</p>
                      <p className="text-2xl font-bold">{Object.keys(valuationStats.factorUsage).length}</p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50 border">
                      <p className="text-xs text-muted-foreground">Model MAE</p>
                      <p className="text-2xl font-bold font-mono">
                        €{activeModel?.mae ? Number(activeModel.mae).toLocaleString() : 'N/A'}
                      </p>
                    </div>
                    <div className="p-4 rounded-lg bg-muted/50 border">
                      <p className="text-xs text-muted-foreground">R² Score</p>
                      <p className="text-2xl font-bold font-mono">
                        {activeModel?.r_squared ? Number(activeModel.r_squared).toFixed(3) : 'N/A'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="font-medium mb-3">Factor Usage & Average Contribution</h4>
                    <div className="rounded-lg border overflow-hidden">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-muted/50">
                            <TableHead>Factor</TableHead>
                            <TableHead>Usage Count</TableHead>
                            <TableHead>Avg Contribution</TableHead>
                            <TableHead>Direction</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {Object.entries(valuationStats.factorUsage)
                            .sort((a, b) => b[1].count - a[1].count)
                            .map(([name, stats]) => (
                              <TableRow key={name}>
                                <TableCell className="font-medium">{name}</TableCell>
                                <TableCell>{stats.count}</TableCell>
                                <TableCell className={`font-mono ${
                                  stats.avgContribution > 0 ? 'text-emerald-500' :
                                  stats.avgContribution < 0 ? 'text-red-500' : ''
                                }`}>
                                  {stats.avgContribution > 0 ? '+' : ''}€{Math.round(stats.avgContribution).toLocaleString()}
                                </TableCell>
                                <TableCell>
                                  {stats.avgContribution > 0 ? (
                                    <TrendingUp className="h-4 w-4 text-emerald-500" />
                                  ) : stats.avgContribution < 0 ? (
                                    <TrendingDown className="h-4 w-4 text-red-500" />
                                  ) : (
                                    <span className="text-muted-foreground">—</span>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <BarChart3 className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No valuation data available yet</p>
                  <p className="text-sm">Run some valuations to see performance analytics</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Research Tab */}
        <TabsContent value="research">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <BookOpen className="h-5 w-5" />
                Academic Research & References
              </CardTitle>
              <CardDescription>
                Peer-reviewed research informing our pricing methodology
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {ALGORITHM_DETAILS.academicReferences.map((ref, idx) => (
                <div key={idx} className="p-4 rounded-lg border bg-card hover:bg-accent/50 transition-colors">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <FileText className="h-4 w-4 text-primary" />
                        <span className="font-medium">{ref.title}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {ref.authors} ({ref.year})
                      </p>
                      <p className="text-sm mt-2">{ref.relevance}</p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <a href={ref.link} target="_blank" rel="noopener noreferrer" className="gap-1">
                        <ExternalLink className="h-4 w-4" />
                        View PDF
                      </a>
                    </Button>
                  </div>
                </div>
              ))}

              <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
                <h4 className="font-medium mb-2">Key Findings Applied</h4>
                <ul className="text-sm space-y-2 text-muted-foreground">
                  <li className="flex items-start gap-2">
                    <span className="text-primary">•</span>
                    <span>U-shaped relationship between reserve price ratio and expected revenue</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary">•</span>
                    <span>Optimal reserve typically 75-85% of estimated market value for auction success</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary">•</span>
                    <span>Starting price should target 70-80% of reserve to drive bidding momentum</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="text-primary">•</span>
                    <span>Higher reserves increase per-sale revenue but decrease sale probability</span>
                  </li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

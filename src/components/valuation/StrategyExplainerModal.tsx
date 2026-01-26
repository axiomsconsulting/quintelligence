import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  HelpCircle, 
  Users, 
  Target, 
  Scale, 
  Zap,
  TrendingUp,
  TrendingDown,
  FileText,
  ExternalLink,
  BookOpen
} from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  ReferenceLine,
  ReferenceDot,
  CartesianGrid,
  ResponsiveContainer
} from "recharts";

// Generate U-shaped curve data points
const generateUShapedData = () => {
  const data = [];
  for (let x = 50; x <= 120; x += 2) {
    // U-shaped function: higher at extremes, lower in middle
    const normalized = (x - 85) / 35; // Center at 85%
    const yValue = 75 + (normalized * normalized) * 20 + Math.random() * 2;
    data.push({
      reserveRatio: x,
      expectedOutcome: Math.min(100, Math.max(70, yValue)),
      label: `${x}%`
    });
  }
  return data;
};

const uShapedData = generateUShapedData();

const strategyMarkers = [
  { ratio: 70, label: "Competition", color: "hsl(var(--chart-2))" },
  { ratio: 85, label: "Balanced", color: "hsl(var(--chart-1))" },
  { ratio: 100, label: "Reference", color: "hsl(var(--primary))" },
  { ratio: 110, label: "Premium", color: "hsl(var(--chart-4))" },
];

const chartConfig = {
  expectedOutcome: {
    label: "Expected Outcome",
    color: "hsl(var(--primary))",
  },
};

interface StrategyExplainerModalProps {
  trigger?: React.ReactNode;
}

export function StrategyExplainerModal({ trigger }: StrategyExplainerModalProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="ghost" size="sm" className="text-xs gap-1">
            <HelpCircle className="w-3 h-3" />
            Learn More
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            Academic Basis for Reserve Pricing Strategies
          </DialogTitle>
          <DialogDescription>
            Strategy recommendations based on findings from Han, Popkowski Leszczyc & Zhang (2021)
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 mt-4">
          {/* Key Finding Summary */}
          <div className="p-4 rounded-lg bg-primary/5 border border-primary/20">
            <h3 className="font-semibold text-sm mb-2 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              Core Research Finding
            </h3>
            <p className="text-sm text-muted-foreground">
              The research identifies a <strong>U-shaped relationship</strong> between reserve prices and final auction outcomes. 
              Both low and high reserve prices can lead to favorable results, but through different mechanisms. 
              Intermediate reserves often underperform because they fail to fully leverage either effect.
            </p>
          </div>

          <Separator />

          {/* Competition Strategy */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-500/10">
                <Users className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h3 className="font-semibold">Competition Strategy</h3>
                <Badge variant="outline" className="text-emerald-600 border-emerald-500/30">
                  70% of ML Valuation
                </Badge>
              </div>
            </div>
            
            <div className="pl-12 space-y-2">
              <h4 className="text-sm font-medium">The Competition Effect</h4>
              <p className="text-sm text-muted-foreground">
                Lower reserve prices reduce the barrier to entry, attracting a larger pool of potential bidders. 
                The research demonstrates that increased bidder participation creates competitive pressure, 
                often resulting in final prices that exceed what would be achieved with higher starting points.
              </p>
              
              <div className="p-3 rounded-md bg-muted/50 text-xs space-y-1">
                <p><strong>Mechanism:</strong> More bidders → Increased competition → Higher ending prices</p>
                <p><strong>Best for:</strong> Items with broad appeal, uncertain value, or when quick sale is important</p>
                <p><strong>Trade-off:</strong> Higher sale probability but accepts more downside risk</p>
              </div>
            </div>
          </div>

          {/* Interactive U-Shaped Curve Chart */}
          <div className="p-4 rounded-lg bg-muted/30 border border-border">
            <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              Reserve Price vs. Expected Outcome (U-Shaped Relationship)
            </h3>
            <p className="text-xs text-muted-foreground mb-4">
              This chart illustrates the key finding: both low and high reserve prices can achieve favorable outcomes through different mechanisms.
            </p>
            <ChartContainer config={chartConfig} className="h-[220px] w-full">
              <AreaChart data={uShapedData} margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                <defs>
                  <linearGradient id="outcomeGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.05}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis 
                  dataKey="reserveRatio" 
                  tickFormatter={(value) => `${value}%`}
                  label={{ value: 'Reserve Price (% of ML Value)', position: 'bottom', offset: 0, className: 'text-xs fill-muted-foreground' }}
                  className="text-xs"
                />
                <YAxis 
                  domain={[70, 100]}
                  tickFormatter={(value) => `${value}%`}
                  label={{ value: 'Expected Outcome', angle: -90, position: 'insideLeft', className: 'text-xs fill-muted-foreground' }}
                  className="text-xs"
                />
                <ChartTooltip 
                  content={<ChartTooltipContent 
                    labelFormatter={(value) => `Reserve: ${value}% of ML Value`}
                    formatter={(value) => [`${Number(value).toFixed(1)}%`, 'Expected Outcome']}
                  />} 
                />
                <Area 
                  type="monotone" 
                  dataKey="expectedOutcome" 
                  stroke="hsl(var(--primary))" 
                  strokeWidth={2}
                  fill="url(#outcomeGradient)" 
                />
                {/* Strategy marker lines */}
                {strategyMarkers.map((marker) => (
                  <ReferenceLine 
                    key={marker.label}
                    x={marker.ratio} 
                    stroke={marker.color}
                    strokeDasharray="4 4"
                    strokeWidth={2}
                  />
                ))}
              </AreaChart>
            </ChartContainer>
            
            {/* Legend for strategy markers */}
            <div className="flex flex-wrap items-center justify-center gap-4 mt-3 pt-3 border-t border-border">
              {strategyMarkers.map((marker) => (
                <div key={marker.label} className="flex items-center gap-1.5">
                  <div 
                    className="w-3 h-0.5 rounded-full" 
                    style={{ backgroundColor: marker.color }}
                  />
                  <span className="text-xs text-muted-foreground">
                    {marker.label} ({marker.ratio}%)
                  </span>
                </div>
              ))}
            </div>
          </div>

          <Separator />

          {/* Balanced Strategy */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <Scale className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold">Balanced Strategy</h3>
                <Badge variant="outline" className="text-blue-600 border-blue-500/30">
                  85% of ML Valuation
                </Badge>
              </div>
            </div>
            
            <div className="pl-12 space-y-2">
              <h4 className="text-sm font-medium">The Trade-off Zone</h4>
              <p className="text-sm text-muted-foreground">
                The research suggests that middle-ground reserves often represent a suboptimal choice. 
                They don't attract as many bidders as low reserves, yet don't provide the strong 
                psychological anchoring of high reserves. This creates a "valley" in the U-shaped curve.
              </p>
              
              <div className="p-3 rounded-md bg-muted/50 text-xs space-y-1">
                <p><strong>Mechanism:</strong> Moderate competition + Weak anchoring = Reduced effectiveness</p>
                <p><strong>Best for:</strong> Risk-averse sellers who prefer predictable outcomes over optimization</p>
                <p><strong>Trade-off:</strong> Lower variance but potentially suboptimal expected value</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Reference Strategy */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Target className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold">Reference Strategy</h3>
                <Badge variant="outline" className="text-primary border-primary/30">
                  100% of ML Valuation
                </Badge>
              </div>
            </div>
            
            <div className="pl-12 space-y-2">
              <h4 className="text-sm font-medium">The Reference Price Effect</h4>
              <p className="text-sm text-muted-foreground">
                High reserve prices serve as psychological anchors that influence bidder valuation. 
                The research shows that bidders often use the reserve as a reference point when 
                forming their own willingness to pay, leading them to bid higher than they otherwise would.
              </p>
              
              <div className="p-3 rounded-md bg-muted/50 text-xs space-y-1">
                <p><strong>Mechanism:</strong> High anchor → Elevated perceived value → Higher bids from participating bidders</p>
                <p><strong>Best for:</strong> Premium items, niche markets, sellers who can afford to wait</p>
                <p><strong>Trade-off:</strong> Fewer bidders but higher per-bidder willingness to pay</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Premium Strategy */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-500/10">
                <Zap className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <h3 className="font-semibold">Premium Strategy</h3>
                <Badge variant="outline" className="text-purple-600 border-purple-500/30">
                  110% of ML Valuation
                </Badge>
              </div>
            </div>
            
            <div className="pl-12 space-y-2">
              <h4 className="text-sm font-medium">Maximum Reference Effect</h4>
              <p className="text-sm text-muted-foreground">
                Setting reserves above market value maximizes the psychological anchoring effect 
                but significantly reduces sale probability. This aggressive approach is only 
                suitable when the seller has strong holding power and the item has unique appeal.
              </p>
              
              <div className="p-3 rounded-md bg-muted/50 text-xs space-y-1">
                <p><strong>Mechanism:</strong> Premium anchor → Signals exclusivity → Attracts value-focused buyers</p>
                <p><strong>Best for:</strong> Rare vehicles, no urgency to sell, testing market ceiling</p>
                <p><strong>Trade-off:</strong> Highest per-unit return when sold, but significant no-sale risk</p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Practical Application */}
          <div className="p-4 rounded-lg bg-amber-500/5 border border-amber-500/20">
            <h3 className="font-semibold text-sm mb-2 flex items-center gap-2">
              <TrendingDown className="w-4 h-4 text-amber-600" />
              Practical Considerations for Vehicle Auctions
            </h3>
            <ul className="text-sm text-muted-foreground space-y-2">
              <li>• <strong>Storage costs</strong> favor Competition Strategy to minimize holding time</li>
              <li>• <strong>Unique specifications</strong> (low mileage, rare brand) favor Reference Strategy</li>
              <li>• <strong>Market conditions</strong> affect which effect dominates — high demand amplifies competition</li>
              <li>• <strong>Seller urgency</strong> should shift strategy toward higher sale probability</li>
            </ul>
          </div>

          {/* Source Citation */}
          <div className="p-3 rounded-lg border bg-card">
            <p className="text-xs text-muted-foreground mb-2">
              <strong>Source:</strong> Han, Popkowski Leszczyc & Zhang (2021). 
              "Empirical Analyses of Nonlinear Effects of Reserve Prices on Ending Prices in Online Auctions." 
              <em> Journal of Interactive Marketing.</em>
            </p>
            <a 
              href="/papers/han-et-al-2021-reserve-pricing.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <FileText className="w-3 h-3" />
              View Full Paper (PDF)
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

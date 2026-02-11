import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  BarChart3, Clock, Target, Calculator, TrendingUp, BookOpen,
  Truck, Database, Upload, History, Brain, Layers, FlaskConical,
  Sparkles, FileText, CalendarClock, LineChart, Palette, Users,
  PieChart, ArrowRight, CheckCircle2, AlertCircle
} from "lucide-react";

const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  BarChart3, Clock, Target, Calculator, TrendingUp, BookOpen,
  Truck, Database, Upload, History, Brain, Layers, FlaskConical,
  Sparkles, FileText, CalendarClock, LineChart, Palette, Users, PieChart,
};

interface CardContentProps {
  cardId: string;
  route?: string;
}

function StatValue({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-bold font-mono">{value}</p>
      {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

function FleetSummaryCard() {
  const { data: buses } = useQuery({
    queryKey: ["home-fleet-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("buses").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });
  const { data: valuations } = useQuery({
    queryKey: ["home-valuation-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("valuation_logs").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });
  return (
    <div className="flex items-center gap-6">
      <StatValue label="Total Fleet" value={buses ?? "—"} />
      <StatValue label="Valuations" value={valuations ?? "—"} />
    </div>
  );
}

function ActiveModelCard() {
  const { data: model } = useQuery({
    queryKey: ["home-active-model"],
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
  if (!model) return <p className="text-sm text-muted-foreground">No active model</p>;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Badge variant="outline">{model.name}</Badge>
        <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border-0">Active</Badge>
      </div>
      <div className="flex gap-4">
        <StatValue label="Accuracy" value={model.accuracy_score ? `${(Number(model.accuracy_score) * 100).toFixed(1)}%` : "—"} />
        <StatValue label="MAE" value={model.mae ? `€${Number(model.mae).toLocaleString()}` : "—"} />
      </div>
    </div>
  );
}

function TrainingDataStatsCard() {
  const { data } = useQuery({
    queryKey: ["home-training-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("training_data").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });
  return <StatValue label="Training Data Points" value={data ?? "—"} sub="Available for model training" />;
}

function RecentValuationsCard() {
  const { data: valuations } = useQuery({
    queryKey: ["home-recent-valuations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("id, recommended_price, confidence_score, created_at, input_data")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });
  if (!valuations?.length) return <p className="text-sm text-muted-foreground">No valuations yet</p>;
  return (
    <div className="space-y-2">
      {valuations.map((v) => {
        const input = v.input_data as any;
        return (
          <div key={v.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30 text-sm">
            <span className="truncate">{input?.make || "Bus"} {input?.model || ""}</span>
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold">€{Number(v.recommended_price).toLocaleString()}</span>
              {v.confidence_score && (
                <Badge variant="outline" className="text-xs">
                  {(Number(v.confidence_score) * 100).toFixed(0)}%
                </Badge>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DataQualityCard() {
  const { data: buses } = useQuery({
    queryKey: ["home-data-quality"],
    queryFn: async () => {
      const { data, error } = await supabase.from("buses").select("vin, euro_norm, mileage, condition_rating, year").limit(500);
      if (error) throw error;
      return data;
    },
  });
  if (!buses?.length) return <p className="text-sm text-muted-foreground">No fleet data</p>;
  const withVin = buses.filter(b => b.vin).length;
  const withEuro = buses.filter(b => b.euro_norm).length;
  const withCondition = buses.filter(b => b.condition_rating != null).length;
  const total = buses.length;
  const completeness = Math.round(((withVin + withEuro + withCondition) / (total * 3)) * 100);
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">Completeness</span>
        <span className="text-sm font-mono font-bold">{completeness}%</span>
      </div>
      <Progress value={completeness} className="h-2" />
      <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">
        <div>VIN: {withVin}/{total}</div>
        <div>Euro: {withEuro}/{total}</div>
        <div>Cond: {withCondition}/{total}</div>
      </div>
    </div>
  );
}

function ModelAccuracyCard() {
  const { data: models } = useQuery({
    queryKey: ["home-model-accuracy"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("model_versions")
        .select("name, accuracy_score, r_squared, version_number")
        .order("version_number", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });
  if (!models?.length) return <p className="text-sm text-muted-foreground">No models trained yet</p>;
  return (
    <div className="space-y-2">
      {models.map((m) => (
        <div key={m.version_number} className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">v{m.version_number}</span>
          <div className="flex gap-3">
            <span className="font-mono">{m.accuracy_score ? `${(Number(m.accuracy_score) * 100).toFixed(0)}%` : "—"}</span>
            <span className="font-mono text-muted-foreground">R²={m.r_squared ? Number(m.r_squared).toFixed(2) : "—"}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function MarketPositionCard() {
  const { data } = useQuery({
    queryKey: ["home-market-position"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("recommended_price, confidence_score")
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
  });
  if (!data?.length) return <p className="text-sm text-muted-foreground">No market data yet</p>;
  const prices = data.map(d => Number(d.recommended_price)).filter(Boolean);
  const avg = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const avgConf = data.filter(d => d.confidence_score).map(d => Number(d.confidence_score));
  const meanConf = avgConf.length ? Math.round((avgConf.reduce((a, b) => a + b, 0) / avgConf.length) * 100) : 0;
  return (
    <div className="space-y-3">
      <StatValue label="Avg. Valuation" value={`€${avg.toLocaleString()}`} />
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span>Min: €{min.toLocaleString()}</span>
        <span>Max: €{max.toLocaleString()}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Avg Confidence</span>
        <Badge variant="outline" className="text-xs">{meanConf}%</Badge>
      </div>
    </div>
  );
}

function ComparablesOverviewCard() {
  const { data: count } = useQuery({
    queryKey: ["home-comparables-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("scraped_comparables").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });
  const { data: recent } = useQuery({
    queryKey: ["home-comparables-recent"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("scraped_comparables")
        .select("make, model, price_eur, year")
        .order("scraped_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="space-y-3">
      <StatValue label="Total Comparables" value={count ?? "—"} />
      {recent?.map((c, i) => (
        <div key={i} className="flex justify-between text-xs p-1.5 rounded bg-muted/30">
          <span className="truncate">{c.make} {c.model} ({c.year})</span>
          <span className="font-mono">{c.price_eur ? `€${Number(c.price_eur).toLocaleString()}` : "—"}</span>
        </div>
      ))}
    </div>
  );
}

function AuctionHistoryCard() {
  const { data: auctions } = useQuery({
    queryKey: ["home-auction-history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("auction_history")
        .select("vin, final_price, sold, auction_date")
        .order("auction_date", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });
  if (!auctions?.length) return <p className="text-sm text-muted-foreground">No auction history</p>;
  const soldCount = auctions.filter(a => a.sold).length;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-2">
        <Badge variant="outline" className="text-xs">{soldCount}/{auctions.length} sold</Badge>
      </div>
      {auctions.map((a, i) => (
        <div key={i} className="flex items-center justify-between text-xs p-1.5 rounded bg-muted/30">
          <span className="truncate font-mono">{a.vin?.slice(0, 10)}…</span>
          <div className="flex items-center gap-2">
            <span className="font-mono">{a.final_price ? `€${Number(a.final_price).toLocaleString()}` : "—"}</span>
            {a.sold ? <CheckCircle2 className="w-3 h-3 text-emerald-500" /> : <AlertCircle className="w-3 h-3 text-amber-500" />}
          </div>
        </div>
      ))}
    </div>
  );
}

function ImportDataCard() {
  const { data: imports } = useQuery({
    queryKey: ["home-import-history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("import_history")
        .select("status, success_count, error_count, import_type, created_at")
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      return data;
    },
  });
  if (!imports?.length) return <p className="text-sm text-muted-foreground">No imports yet</p>;
  return (
    <div className="space-y-2">
      {imports.map((imp, i) => (
        <div key={i} className="flex items-center justify-between text-xs p-1.5 rounded bg-muted/30">
          <span className="capitalize">{imp.import_type}</span>
          <div className="flex items-center gap-2">
            <span className="text-emerald-600">{imp.success_count} ok</span>
            {imp.error_count > 0 && <span className="text-destructive">{imp.error_count} err</span>}
            <Badge variant={imp.status === 'completed' ? 'outline' : 'secondary'} className="text-[10px]">{imp.status}</Badge>
          </div>
        </div>
      ))}
    </div>
  );
}

function FleetValuationCard() {
  const { data } = useQuery({
    queryKey: ["home-fleet-valuation"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("recommended_price, confidence_score");
      if (error) throw error;
      return data;
    },
  });
  if (!data?.length) return <p className="text-sm text-muted-foreground">No valuations available</p>;
  const prices = data.map(d => Number(d.recommended_price)).filter(Boolean);
  const total = prices.reduce((a, b) => a + b, 0);
  const avg = Math.round(total / prices.length);
  return (
    <div className="flex items-center gap-8">
      <StatValue label="Total Fleet Value" value={`€${total.toLocaleString()}`} />
      <StatValue label="Avg per Asset" value={`€${avg.toLocaleString()}`} />
      <StatValue label="Assets Valued" value={prices.length} />
    </div>
  );
}

function ValuationReportsCard() {
  const { data: count } = useQuery({
    queryKey: ["home-valuation-reports-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("valuation_logs").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });
  return <StatValue label="Reports Available" value={count ?? "—"} sub="Exportable valuation reports" />;
}

function ScheduledReportsCard() {
  const { data } = useQuery({
    queryKey: ["home-scheduled-reports"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("scheduled_reports")
        .select("report_name, frequency, is_active, next_run_at")
        .order("created_at", { ascending: false })
        .limit(3);
      if (error) throw error;
      return data;
    },
  });
  if (!data?.length) return <p className="text-sm text-muted-foreground">No scheduled reports</p>;
  return (
    <div className="space-y-2">
      {data.map((r, i) => (
        <div key={i} className="flex items-center justify-between text-xs p-1.5 rounded bg-muted/30">
          <span className="truncate">{r.report_name}</span>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-[10px]">{r.frequency}</Badge>
            <div className={`w-2 h-2 rounded-full ${r.is_active ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

function AnalyticsReportsCard() {
  const { data } = useQuery({
    queryKey: ["home-analytics-trends"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("recommended_price, created_at")
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      return data;
    },
  });
  if (!data?.length) return <p className="text-sm text-muted-foreground">No trend data</p>;
  const prices = data.map(d => Number(d.recommended_price)).filter(Boolean);
  const recent = prices.slice(0, 10);
  const older = prices.slice(10, 20);
  const recentAvg = recent.length ? Math.round(recent.reduce((a, b) => a + b, 0) / recent.length) : 0;
  const olderAvg = older.length ? Math.round(older.reduce((a, b) => a + b, 0) / older.length) : 0;
  const change = olderAvg ? Math.round(((recentAvg - olderAvg) / olderAvg) * 100) : 0;
  return (
    <div className="space-y-2">
      <StatValue label="Recent Avg Price" value={`€${recentAvg.toLocaleString()}`} />
      <div className="flex items-center gap-2 text-xs">
        <span className={change >= 0 ? "text-emerald-600" : "text-destructive"}>
          {change >= 0 ? "↑" : "↓"} {Math.abs(change)}% vs prior period
        </span>
        <span className="text-muted-foreground">({data.length} valuations)</span>
      </div>
    </div>
  );
}

function ResearchInsightsCard() {
  const { data } = useQuery({
    queryKey: ["home-research-insights"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("research_analyses")
        .select("name, description, data_limitations")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (!data) return <p className="text-sm text-muted-foreground">No research data</p>;
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{data.name}</p>
      <p className="text-xs text-muted-foreground line-clamp-2">{data.description}</p>
      {(data.data_limitations as string[])?.length > 0 && (
        <div className="flex items-center gap-1 text-xs text-amber-600">
          <AlertCircle className="w-3 h-3" />
          {(data.data_limitations as string[]).length} limitations noted
        </div>
      )}
    </div>
  );
}

function FeatureInfluenceCard() {
  const factors = [
    { name: "Euro Norm", weight: 35 },
    { name: "Age", weight: 25 },
    { name: "Brand", weight: 20 },
    { name: "Mileage", weight: 15 },
    { name: "Height", weight: 5 },
  ];
  return (
    <div className="space-y-2">
      {factors.map((f) => (
        <div key={f.name} className="space-y-1">
          <div className="flex justify-between text-xs">
            <span>{f.name}</span>
            <span className="font-mono">{f.weight}%</span>
          </div>
          <Progress value={f.weight} className="h-1.5" />
        </div>
      ))}
    </div>
  );
}

function ReservePricingCard() {
  const { data } = useQuery({
    queryKey: ["home-reserve-pricing"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("recommended_price, output_data")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (!data) return <p className="text-sm text-muted-foreground">No pricing data</p>;
  const reserve = Number(data.recommended_price);
  const output = data.output_data as any;
  const startPct = output?.startingPricePercent || 0.75;
  const starting = Math.round(reserve * startPct);
  const buyNow = Math.round(reserve * 1.15 / 500) * 500;
  return (
    <div className="space-y-2">
      <StatValue label="Reserve Price" value={`€${reserve.toLocaleString()}`} />
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span>Start: €{starting.toLocaleString()}</span>
        <span>Buy Now: €{buyNow.toLocaleString()}</span>
      </div>
    </div>
  );
}

function QuickValuationCard() {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-center justify-center h-full text-center gap-3">
      <Calculator className="w-8 h-8 text-muted-foreground" />
      <p className="text-sm text-muted-foreground">Start a new bus valuation</p>
      <Button size="sm" onClick={() => navigate("/valuation")} className="gap-2">
        <Calculator className="w-4 h-4" /> New Valuation
      </Button>
    </div>
  );
}

function BrandingCard() {
  const { data } = useQuery({
    queryKey: ["home-branding"],
    queryFn: async () => {
      const { data, error } = await supabase.from("branding_settings").select("app_name, client_name, tagline").limit(1).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  return (
    <div className="space-y-1">
      <StatValue label="App Name" value={data?.app_name || "—"} />
      {data?.client_name && <p className="text-xs text-muted-foreground">Client: {data.client_name}</p>}
      {data?.tagline && <p className="text-xs text-muted-foreground italic">"{data.tagline}"</p>}
    </div>
  );
}

function UserManagementCard() {
  const { data: count } = useQuery({
    queryKey: ["home-user-count"],
    queryFn: async () => {
      const { count, error } = await supabase.from("profiles").select("*", { count: "exact", head: true });
      if (error) throw error;
      return count || 0;
    },
  });
  const { data: roles } = useQuery({
    queryKey: ["home-role-count"],
    queryFn: async () => {
      const { data, error } = await supabase.from("user_roles").select("role");
      if (error) throw error;
      return data;
    },
  });
  const admins = roles?.filter(r => r.role === 'admin').length || 0;
  return (
    <div className="flex items-center gap-6">
      <StatValue label="Total Users" value={count ?? "—"} />
      <StatValue label="Admins" value={admins} />
    </div>
  );
}

function PlaceholderCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full text-center p-4">
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

/**
 * Renders the inner content for a given card ID.
 * Adding a new card? Add a case here and an entry in card-registry.ts.
 */
export function CardContentRenderer({ cardId, route }: CardContentProps) {
  const navigate = useNavigate();

  const content = (() => {
    switch (cardId) {
      case "fleet-summary": return <FleetSummaryCard />;
      case "active-model": return <ActiveModelCard />;
      case "training-data-stats": return <TrainingDataStatsCard />;
      case "recent-valuations": return <RecentValuationsCard />;
      case "data-quality": return <DataQualityCard />;
      case "model-accuracy": return <ModelAccuracyCard />;
      case "market-position": return <MarketPositionCard />;
      case "comparables-overview": return <ComparablesOverviewCard />;
      case "auction-history": return <AuctionHistoryCard />;
      case "import-data": return <ImportDataCard />;
      case "fleet-valuation": return <FleetValuationCard />;
      case "valuation-reports": return <ValuationReportsCard />;
      case "scheduled-reports": return <ScheduledReportsCard />;
      case "analytics-reports": return <AnalyticsReportsCard />;
      case "research-insights": return <ResearchInsightsCard />;
      case "feature-influence": return <FeatureInfluenceCard />;
      case "reserve-pricing": return <ReservePricingCard />;
      case "quick-valuation": return <QuickValuationCard />;
      case "branding": return <BrandingCard />;
      case "user-management": return <UserManagementCard />;
      default:
        const def = (window as any).__CARD_REGISTRY__?.find((c: any) => c.id === cardId);
        return <PlaceholderCard title={def?.title || cardId} description={def?.description || "Card content"} />;
    }
  })();

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-auto">{content}</div>
      {route && (
        <div className="pt-2 mt-auto border-t border-border/50">
          <Button variant="ghost" size="sm" className="w-full gap-2 text-xs" onClick={() => navigate(route)}>
            Open full view <ArrowRight className="w-3 h-3" />
          </Button>
        </div>
      )}
    </div>
  );
}

export function getIconComponent(iconName: string) {
  return ICONS[iconName] || BarChart3;
}

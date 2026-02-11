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
  PieChart, ArrowRight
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
      case "fleet-summary":
        return <FleetSummaryCard />;
      case "active-model":
        return <ActiveModelCard />;
      case "training-data-stats":
        return <TrainingDataStatsCard />;
      case "recent-valuations":
        return <RecentValuationsCard />;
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

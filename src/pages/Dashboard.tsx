import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { 
  Bus, 
  TrendingUp, 
  Clock, 
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink
} from "lucide-react";
import { format } from "date-fns";

export default function Dashboard() {
  const { data: buses } = useQuery({
    queryKey: ["buses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("buses")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: valuations } = useQuery({
    queryKey: ["valuation_logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });

  const totalBuses = buses?.length || 0;
  const pendingBuses = buses?.filter(b => b.status === "pending").length || 0;
  const valuedBuses = buses?.filter(b => b.status === "valued").length || 0;
  const soldBuses = buses?.filter(b => b.status === "sold").length || 0;

  const stats = [
    {
      label: "Total Fleet",
      value: totalBuses,
      icon: Bus,
      change: "+12%",
      positive: true,
    },
    {
      label: "Pending Valuation",
      value: pendingBuses,
      icon: Clock,
      change: "-5%",
      positive: true,
    },
    {
      label: "Valued",
      value: valuedBuses,
      icon: TrendingUp,
      change: "+23%",
      positive: true,
    },
    {
      label: "Sold",
      value: soldBuses,
      icon: CheckCircle2,
      change: "+8%",
      positive: true,
    },
  ];

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-description">
          Overview of your bus valuation operations
        </p>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => (
          <div 
            key={stat.label} 
            className="stat-card animate-slide-up"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-start justify-between mb-4">
              <div className="p-2 rounded-lg bg-primary/10">
                <stat.icon className="w-5 h-5 text-primary" />
              </div>
              <span className={`flex items-center text-sm font-medium ${stat.positive ? 'text-success' : 'text-destructive'}`}>
                {stat.positive ? (
                  <ArrowUpRight className="w-4 h-4 mr-0.5" />
                ) : (
                  <ArrowDownRight className="w-4 h-4 mr-0.5" />
                )}
                {stat.change}
              </span>
            </div>
            <div className="stat-value">{stat.value}</div>
            <div className="stat-label mt-1">{stat.label}</div>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Buses */}
        <div className="stat-card">
          <h2 className="text-lg font-semibold mb-4">Recent Buses</h2>
          {buses && buses.length > 0 ? (
            <div className="space-y-3">
              {buses.slice(0, 5).map((bus) => (
                <div 
                  key={bus.id} 
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                >
                  <div>
                    <p className="font-medium">
                      {bus.year} {bus.make} {bus.model}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {bus.mileage?.toLocaleString()} km
                    </p>
                  </div>
                  <span className={`badge-status ${
                    bus.status === 'pending' ? 'badge-pending' :
                    bus.status === 'valued' ? 'badge-valued' :
                    'badge-sold'
                  }`}>
                    {bus.status}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Bus className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No buses added yet</p>
              <p className="text-sm">Start by adding a new valuation</p>
            </div>
          )}
        </div>

        {/* Recent Valuations */}
        <div className="stat-card">
          <h2 className="text-lg font-semibold mb-4">Recent Valuations</h2>
          {valuations && valuations.length > 0 ? (
            <div className="space-y-3">
              {valuations.map((val) => (
                <Link 
                  key={val.id} 
                  to={`/valuation/${val.id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                >
                  <div>
                    <p className="font-medium font-mono">
                      €{Number(val.recommended_price).toLocaleString()}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Confidence: {(Number(val.confidence_score) * 100).toFixed(0)}%
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                      {format(new Date(val.created_at), "MMM d, HH:mm")}
                    </span>
                    <ExternalLink className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No valuations yet</p>
              <p className="text-sm">Run your first valuation to see results</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

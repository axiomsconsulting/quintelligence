import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart, Legend, ReferenceLine } from "recharts";
import { Brain, TrendingUp, TrendingDown, Minus, Target, Activity, Database } from "lucide-react";
import { format } from "date-fns";

interface ModelVersion {
  id: string;
  version_number: number;
  name: string;
  accuracy_score: number | null;
  mae: number | null;
  rmse: number | null;
  r_squared: number | null;
  training_data_count: number;
  trained_at: string | null;
  is_active: boolean;
  created_at: string;
}

interface TrainingDataStats {
  total_count: number;
  with_actual_price: number;
  by_source: Record<string, number>;
  recent_additions: number;
}

export function ModelAccuracyTracker() {
  const { data: modelVersions, isLoading: versionsLoading } = useQuery({
    queryKey: ["model-accuracy-versions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("model_versions")
        .select("*")
        .order("version_number", { ascending: true });
      if (error) throw error;
      return data as ModelVersion[];
    },
  });

  const { data: trainingStats } = useQuery({
    queryKey: ["training-data-stats"],
    queryFn: async () => {
      // Get total count
      const { count: totalCount } = await supabase
        .from("training_data")
        .select("*", { count: "exact", head: true });

      // Get count with actual prices
      const { count: withActualPrice } = await supabase
        .from("training_data")
        .select("*", { count: "exact", head: true })
        .not("actual_price", "is", null);

      // Get recent additions (last 7 days)
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const { count: recentCount } = await supabase
        .from("training_data")
        .select("*", { count: "exact", head: true })
        .gte("created_at", weekAgo.toISOString());

      // Get by source
      const { data: sourceData } = await supabase
        .from("training_data")
        .select("source");

      const bySource: Record<string, number> = {};
      sourceData?.forEach((item) => {
        const source = item.source || "unknown";
        bySource[source] = (bySource[source] || 0) + 1;
      });

      return {
        total_count: totalCount || 0,
        with_actual_price: withActualPrice || 0,
        by_source: bySource,
        recent_additions: recentCount || 0,
      } as TrainingDataStats;
    },
  });

  // Calculate trend
  const getTrend = (current: number | null, previous: number | null) => {
    if (current === null || previous === null) return "neutral";
    if (current > previous) return "up";
    if (current < previous) return "down";
    return "neutral";
  };

  const latestVersion = modelVersions?.[modelVersions.length - 1];
  const previousVersion = modelVersions?.[modelVersions.length - 2];
  const activeVersion = modelVersions?.find((v) => v.is_active);

  // Prepare chart data
  const chartData = modelVersions?.map((version) => ({
    name: `v${version.version_number}`,
    accuracy: version.accuracy_score ? (version.accuracy_score * 100).toFixed(1) : null,
    mae: version.mae ? Math.round(version.mae) : null,
    r_squared: version.r_squared ? (version.r_squared * 100).toFixed(1) : null,
    dataPoints: version.training_data_count,
    date: version.trained_at ? format(new Date(version.trained_at), "MMM d") : "",
  })) || [];

  const accuracyTrend = getTrend(latestVersion?.accuracy_score ?? null, previousVersion?.accuracy_score ?? null);
  const maeTrend = getTrend(previousVersion?.mae ?? null, latestVersion?.mae ?? null); // Inverted for MAE (lower is better)

  if (versionsLoading) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-center h-48">
            <Activity className="w-8 h-8 animate-pulse text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Current Accuracy */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Model Accuracy</p>
                <p className="text-2xl font-bold">
                  {activeVersion?.accuracy_score 
                    ? `${(activeVersion.accuracy_score * 100).toFixed(1)}%`
                    : "N/A"}
                </p>
              </div>
              <div className={`p-3 rounded-full ${
                accuracyTrend === "up" ? "bg-green-100 dark:bg-green-900/30" :
                accuracyTrend === "down" ? "bg-red-100 dark:bg-red-900/30" :
                "bg-muted"
              }`}>
                {accuracyTrend === "up" && <TrendingUp className="w-5 h-5 text-green-600" />}
                {accuracyTrend === "down" && <TrendingDown className="w-5 h-5 text-red-600" />}
                {accuracyTrend === "neutral" && <Minus className="w-5 h-5 text-muted-foreground" />}
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Active: {activeVersion?.name || "None"}
            </p>
          </CardContent>
        </Card>

        {/* MAE */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Mean Absolute Error</p>
                <p className="text-2xl font-bold">
                  {activeVersion?.mae 
                    ? `€${Math.round(activeVersion.mae).toLocaleString()}`
                    : "N/A"}
                </p>
              </div>
              <div className={`p-3 rounded-full ${
                maeTrend === "up" ? "bg-green-100 dark:bg-green-900/30" :
                maeTrend === "down" ? "bg-red-100 dark:bg-red-900/30" :
                "bg-muted"
              }`}>
                <Target className="w-5 h-5 text-primary" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Lower is better
            </p>
          </CardContent>
        </Card>

        {/* R-Squared */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">R² Score</p>
                <p className="text-2xl font-bold">
                  {activeVersion?.r_squared 
                    ? `${(activeVersion.r_squared * 100).toFixed(1)}%`
                    : "N/A"}
                </p>
              </div>
              <div className="p-3 rounded-full bg-purple-100 dark:bg-purple-900/30">
                <Brain className="w-5 h-5 text-purple-600" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              Variance explained
            </p>
          </CardContent>
        </Card>

        {/* Training Data */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Training Data Points</p>
                <p className="text-2xl font-bold">
                  {trainingStats?.total_count.toLocaleString() || "0"}
                </p>
              </div>
              <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900/30">
                <Database className="w-5 h-5 text-blue-600" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground mt-2">
              +{trainingStats?.recent_additions || 0} this week
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Accuracy Over Time Chart */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5" />
                Prediction Accuracy Over Time
              </CardTitle>
              <CardDescription>
                Model performance metrics across versions as training data is added
              </CardDescription>
            </div>
            <Badge variant="outline">
              {modelVersions?.length || 0} versions trained
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {chartData.length > 0 ? (
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="accuracyGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="r2Gradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="name" 
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                  />
                  <YAxis 
                    domain={[0, 100]}
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => `${value}%`}
                    className="text-muted-foreground"
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    labelStyle={{ color: 'hsl(var(--foreground))' }}
                    formatter={(value: number, name: string) => {
                      if (name === "accuracy") return [`${value}%`, "Accuracy"];
                      if (name === "r_squared") return [`${value}%`, "R² Score"];
                      return [value, name];
                    }}
                  />
                  <Legend />
                  <ReferenceLine y={85} stroke="hsl(var(--muted-foreground))" strokeDasharray="5 5" label="Target: 85%" />
                  <Area
                    type="monotone"
                    dataKey="accuracy"
                    name="Accuracy"
                    stroke="hsl(var(--primary))"
                    fill="url(#accuracyGradient)"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="r_squared"
                    name="R² Score"
                    stroke="#8b5cf6"
                    fill="url(#r2Gradient)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex items-center justify-center h-[300px] text-muted-foreground">
              <div className="text-center">
                <Brain className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p>No model versions trained yet</p>
                <p className="text-sm">Train your first model to see accuracy trends</p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Data Points vs Accuracy Correlation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="w-5 h-5" />
            Training Data Impact
          </CardTitle>
          <CardDescription>
            How accuracy improves with more training data
          </CardDescription>
        </CardHeader>
        <CardContent>
          {chartData.length > 0 ? (
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="dataPoints" 
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => value.toLocaleString()}
                    label={{ value: 'Training Data Points', position: 'bottom', offset: -5 }}
                  />
                  <YAxis 
                    domain={[0, 100]}
                    tick={{ fontSize: 12 }}
                    tickFormatter={(value) => `${value}%`}
                    label={{ value: 'Accuracy %', angle: -90, position: 'insideLeft' }}
                  />
                  <Tooltip 
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                    formatter={(value: number, name: string) => {
                      if (name === "accuracy") return [`${value}%`, "Accuracy"];
                      return [value.toLocaleString(), "Data Points"];
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="accuracy"
                    name="Accuracy"
                    stroke="hsl(var(--primary))"
                    strokeWidth={3}
                    dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex items-center justify-center h-[250px] text-muted-foreground">
              No data available
            </div>
          )}
        </CardContent>
      </Card>

      {/* Version History Table */}
      <Card>
        <CardHeader>
          <CardTitle>Model Version History</CardTitle>
          <CardDescription>
            Complete history of trained models with performance metrics
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-3 px-2">Version</th>
                  <th className="text-left py-3 px-2">Trained</th>
                  <th className="text-right py-3 px-2">Data Points</th>
                  <th className="text-right py-3 px-2">Accuracy</th>
                  <th className="text-right py-3 px-2">MAE</th>
                  <th className="text-right py-3 px-2">R²</th>
                  <th className="text-center py-3 px-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {modelVersions?.slice().reverse().map((version) => (
                  <tr key={version.id} className="border-b hover:bg-muted/50">
                    <td className="py-3 px-2 font-medium">{version.name}</td>
                    <td className="py-3 px-2 text-muted-foreground">
                      {version.trained_at 
                        ? format(new Date(version.trained_at), "MMM d, yyyy")
                        : "Not trained"}
                    </td>
                    <td className="py-3 px-2 text-right font-mono">
                      {version.training_data_count.toLocaleString()}
                    </td>
                    <td className="py-3 px-2 text-right font-mono">
                      {version.accuracy_score 
                        ? `${(version.accuracy_score * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td className="py-3 px-2 text-right font-mono">
                      {version.mae 
                        ? `€${Math.round(version.mae).toLocaleString()}`
                        : "—"}
                    </td>
                    <td className="py-3 px-2 text-right font-mono">
                      {version.r_squared 
                        ? `${(version.r_squared * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td className="py-3 px-2 text-center">
                      {version.is_active ? (
                        <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                          Active
                        </Badge>
                      ) : (
                        <Badge variant="outline">Inactive</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

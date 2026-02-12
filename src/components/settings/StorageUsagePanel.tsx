import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Database, Image, BarChart3, FileText, Brain, RefreshCw, Loader2, HardDrive } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface StorageItem {
  label: string;
  icon: React.ReactNode;
  sizeBytes: number;
  count: number;
}

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function StorageUsagePanel() {
  const [items, setItems] = useState<StorageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalBytes, setTotalBytes] = useState(0);

  const fetchUsage = async () => {
    setLoading(true);
    try {
      // Fetch row counts and estimate sizes for each category
      const [
        valuationRes,
        busesRes,
        comparablesRes,
        trainingRes,
        modelsRes,
        reportsRes,
        auctionRes,
      ] = await Promise.all([
        supabase.from("valuation_logs").select("id, image_url", { count: "exact", head: false }),
        supabase.from("buses").select("id", { count: "exact", head: true }),
        supabase.from("scraped_comparables").select("id, image_url", { count: "exact", head: false }),
        supabase.from("training_data").select("id", { count: "exact", head: true }),
        supabase.from("model_versions").select("id", { count: "exact", head: true }),
        supabase.from("scheduled_reports").select("id", { count: "exact", head: true }),
        supabase.from("auction_history").select("id", { count: "exact", head: true }),
      ]);

      // Estimate ~2KB per row for structured data
      const KB_PER_ROW = 2048;

      // Count images with URLs
      const valImageCount = (valuationRes.data || []).filter(r => r.image_url).length;
      const compImageCount = (comparablesRes.data || []).filter(r => r.image_url).length;

      // Estimate ~100KB per optimized image
      const IMG_SIZE_EST = 100 * 1024;

      const storageItems: StorageItem[] = [
        {
          label: "Valuation Data",
          icon: <BarChart3 className="w-4 h-4 text-primary" />,
          sizeBytes: (valuationRes.count || 0) * KB_PER_ROW,
          count: valuationRes.count || 0,
        },
        {
          label: "Valuation Images",
          icon: <Image className="w-4 h-4 text-blue-500" />,
          sizeBytes: valImageCount * IMG_SIZE_EST,
          count: valImageCount,
        },
        {
          label: "Comparable Data",
          icon: <Database className="w-4 h-4 text-emerald-500" />,
          sizeBytes: (comparablesRes.count || 0) * KB_PER_ROW,
          count: comparablesRes.count || 0,
        },
        {
          label: "Comparable Images",
          icon: <Image className="w-4 h-4 text-teal-500" />,
          sizeBytes: compImageCount * IMG_SIZE_EST,
          count: compImageCount,
        },
        {
          label: "Asset Inventory",
          icon: <HardDrive className="w-4 h-4 text-amber-500" />,
          sizeBytes: (busesRes.count || 0) * KB_PER_ROW,
          count: busesRes.count || 0,
        },
        {
          label: "Training Data",
          icon: <Brain className="w-4 h-4 text-purple-500" />,
          sizeBytes: (trainingRes.count || 0) * KB_PER_ROW,
          count: trainingRes.count || 0,
        },
        {
          label: "Auction History",
          icon: <BarChart3 className="w-4 h-4 text-orange-500" />,
          sizeBytes: (auctionRes.count || 0) * KB_PER_ROW,
          count: auctionRes.count || 0,
        },
        {
          label: "ML Models",
          icon: <Brain className="w-4 h-4 text-indigo-500" />,
          sizeBytes: (modelsRes.count || 0) * KB_PER_ROW,
          count: modelsRes.count || 0,
        },
        {
          label: "Reports Config",
          icon: <FileText className="w-4 h-4 text-muted-foreground" />,
          sizeBytes: (reportsRes.count || 0) * KB_PER_ROW,
          count: reportsRes.count || 0,
        },
      ];

      setItems(storageItems);
      setTotalBytes(storageItems.reduce((sum, i) => sum + i.sizeBytes, 0));
    } catch (err) {
      console.error("Error fetching storage usage:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsage();
  }, []);

  const maxBytes = Math.max(totalBytes, 1);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="w-5 h-5 text-primary" />
            Storage Usage
          </CardTitle>
          <Button variant="ghost" size="sm" onClick={fetchUsage} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          </Button>
        </div>
        <div className="flex items-baseline gap-2 mt-1">
          <span className="text-2xl font-bold">{formatSize(totalBytes)}</span>
          <span className="text-sm text-muted-foreground">total estimated</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="h-8 bg-muted animate-pulse rounded" />
            ))}
          </div>
        ) : (
          items
            .filter(i => i.count > 0)
            .sort((a, b) => b.sizeBytes - a.sizeBytes)
            .map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    {item.icon}
                    <span>{item.label}</span>
                    <Badge variant="outline" className="text-[10px] h-4 px-1.5">
                      {item.count} {item.count === 1 ? "item" : "items"}
                    </Badge>
                  </div>
                  <span className="text-xs font-mono text-muted-foreground">{formatSize(item.sizeBytes)}</span>
                </div>
                <Progress value={Math.max((item.sizeBytes / maxBytes) * 100, 1)} className="h-1.5" />
              </div>
            ))
        )}
        {!loading && items.filter(i => i.count > 0).length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-4">No data stored yet</p>
        )}
      </CardContent>
    </Card>
  );
}

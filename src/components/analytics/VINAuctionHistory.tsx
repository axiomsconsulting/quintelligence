import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  TrendingUp,
  TrendingDown,
  History,
  Search,
  ChevronDown,
  ChevronUp,
  Package,
  Recycle,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";

interface AuctionRecord {
  id: string;
  vin: string;
  sale_event_id: string | null;
  auction_date: string | null;
  listing_price: number | null;
  final_price: number | null;
  sold: boolean | null;
  assets_in_sale_event: number | null;
  price_per_unit: number | null;
  source: string | null;
}

interface BusRecord {
  id: string;
  vin: string | null;
  make: string;
  model: string;
  year: number;
  scrap_flg: boolean | null;
}

interface VINSummary {
  vin: string;
  bus: BusRecord | null;
  auctions: AuctionRecord[];
  totalAttempts: number;
  soldAlone: boolean;
  soldInBundle: boolean;
  scrapped: boolean;
  finalOutcome: "sold_alone" | "sold_bundle" | "scrapped" | "unsold";
  priceTrend: "up" | "down" | "stable" | "unknown";
  firstPrice: number | null;
  lastPrice: number | null;
  finalPrice: number | null;
}

export function VINAuctionHistory() {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedVINs, setExpandedVINs] = useState<Set<string>>(new Set());

  // Fetch all auction history
  const { data: auctionData, isLoading: auctionsLoading } = useQuery({
    queryKey: ["vin-auction-history"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("auction_history")
        .select("*")
        .order("auction_date", { ascending: false });
      if (error) throw error;
      return data as AuctionRecord[];
    },
  });

  // Fetch all buses
  const { data: busesData, isLoading: busesLoading } = useQuery({
    queryKey: ["vin-buses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("buses")
        .select("id, vin, make, model, year, scrap_flg");
      if (error) throw error;
      return data as BusRecord[];
    },
  });

  // Group by VIN and calculate summaries
  const vinSummaries = useMemo(() => {
    if (!auctionData) return [];

    const vinGroups: Record<string, AuctionRecord[]> = {};
    auctionData.forEach((auction) => {
      if (!vinGroups[auction.vin]) {
        vinGroups[auction.vin] = [];
      }
      vinGroups[auction.vin].push(auction);
    });

    const busMap = new Map<string, BusRecord>();
    busesData?.forEach((bus) => {
      if (bus.vin) busMap.set(bus.vin, bus);
    });

    const summaries: VINSummary[] = Object.entries(vinGroups).map(([vin, auctions]) => {
      const sortedAuctions = [...auctions].sort((a, b) => {
        const dateA = a.auction_date ? new Date(a.auction_date).getTime() : 0;
        const dateB = b.auction_date ? new Date(b.auction_date).getTime() : 0;
        return dateA - dateB;
      });

      const bus = busMap.get(vin) || null;
      const soldRecord = auctions.find((a) => a.sold);
      const soldAlone = !!soldRecord && (soldRecord.assets_in_sale_event || 1) === 1;
      const soldInBundle = !!soldRecord && (soldRecord.assets_in_sale_event || 1) > 1;
      const scrapped = bus?.scrap_flg === true;

      let finalOutcome: VINSummary["finalOutcome"] = "unsold";
      if (scrapped) finalOutcome = "scrapped";
      else if (soldAlone) finalOutcome = "sold_alone";
      else if (soldInBundle) finalOutcome = "sold_bundle";

      const prices = sortedAuctions
        .filter((a) => a.final_price || a.listing_price)
        .map((a) => a.final_price || a.listing_price || 0);

      let priceTrend: VINSummary["priceTrend"] = "unknown";
      if (prices.length >= 2) {
        const first = prices[0];
        const last = prices[prices.length - 1];
        const diff = ((last - first) / first) * 100;
        if (diff > 5) priceTrend = "up";
        else if (diff < -5) priceTrend = "down";
        else priceTrend = "stable";
      }

      return {
        vin,
        bus,
        auctions: sortedAuctions,
        totalAttempts: auctions.length,
        soldAlone,
        soldInBundle,
        scrapped,
        finalOutcome,
        priceTrend,
        firstPrice: prices[0] || null,
        lastPrice: prices[prices.length - 1] || null,
        finalPrice: soldRecord?.final_price || null,
      };
    });

    return summaries.sort((a, b) => b.totalAttempts - a.totalAttempts);
  }, [auctionData, busesData]);

  // Filter by search
  const filteredSummaries = useMemo(() => {
    if (!searchQuery.trim()) return vinSummaries;
    const query = searchQuery.toLowerCase();
    return vinSummaries.filter(
      (s) =>
        s.vin.toLowerCase().includes(query) ||
        s.bus?.make.toLowerCase().includes(query) ||
        s.bus?.model.toLowerCase().includes(query)
    );
  }, [vinSummaries, searchQuery]);

  const toggleVIN = (vin: string) => {
    const newExpanded = new Set(expandedVINs);
    if (newExpanded.has(vin)) {
      newExpanded.delete(vin);
    } else {
      newExpanded.add(vin);
    }
    setExpandedVINs(newExpanded);
  };

  const getOutcomeConfig = (outcome: VINSummary["finalOutcome"]) => {
    switch (outcome) {
      case "sold_alone":
        return {
          label: "Sold Individually",
          icon: CheckCircle2,
          className: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20",
        };
      case "sold_bundle":
        return {
          label: "Sold in Bundle",
          icon: Package,
          className: "bg-blue-500/10 text-blue-600 border-blue-500/20",
        };
      case "scrapped":
        return {
          label: "Scrapped",
          icon: Recycle,
          className: "bg-amber-500/10 text-amber-600 border-amber-500/20",
        };
      default:
        return {
          label: "Unsold",
          icon: XCircle,
          className: "bg-muted text-muted-foreground",
        };
    }
  };

  const isLoading = auctionsLoading || busesLoading;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="w-5 h-5" />
          VIN Auction History
        </CardTitle>
        <CardDescription>
          Track each bus's complete sale history: attempts, price trends, and final outcomes
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by VIN, make, or model..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg border bg-card">
            <p className="text-sm text-muted-foreground">Unique VINs</p>
            <p className="text-2xl font-bold font-mono">{vinSummaries.length}</p>
          </div>
          <div className="p-4 rounded-lg border bg-emerald-500/5">
            <p className="text-sm text-emerald-600">Sold Individually</p>
            <p className="text-2xl font-bold font-mono text-emerald-600">
              {vinSummaries.filter((s) => s.finalOutcome === "sold_alone").length}
            </p>
          </div>
          <div className="p-4 rounded-lg border bg-blue-500/5">
            <p className="text-sm text-blue-600">Sold in Bundles</p>
            <p className="text-2xl font-bold font-mono text-blue-600">
              {vinSummaries.filter((s) => s.finalOutcome === "sold_bundle").length}
            </p>
          </div>
          <div className="p-4 rounded-lg border bg-amber-500/5">
            <p className="text-sm text-amber-600">Scrapped</p>
            <p className="text-2xl font-bold font-mono text-amber-600">
              {vinSummaries.filter((s) => s.finalOutcome === "scrapped").length}
            </p>
          </div>
        </div>

        {/* VIN List */}
        <div className="space-y-2">
          {filteredSummaries.slice(0, 50).map((summary) => {
            const outcomeConfig = getOutcomeConfig(summary.finalOutcome);
            const OutcomeIcon = outcomeConfig.icon;
            const isExpanded = expandedVINs.has(summary.vin);

            return (
              <Collapsible
                key={summary.vin}
                open={isExpanded}
                onOpenChange={() => toggleVIN(summary.vin)}
              >
                <CollapsibleTrigger asChild>
                  <div className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 cursor-pointer transition-colors">
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="font-mono font-medium">{summary.vin}</p>
                        {summary.bus && (
                          <p className="text-sm text-muted-foreground">
                            {summary.bus.year} {summary.bus.make} {summary.bus.model}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      {/* Attempts */}
                      <div className="text-center">
                        <p className="text-lg font-bold font-mono">{summary.totalAttempts}</p>
                        <p className="text-xs text-muted-foreground">attempts</p>
                      </div>

                      {/* Price Trend */}
                      {summary.priceTrend !== "unknown" && (
                        <div className="flex items-center gap-1">
                          {summary.priceTrend === "up" ? (
                            <TrendingUp className="w-4 h-4 text-emerald-500" />
                          ) : summary.priceTrend === "down" ? (
                            <TrendingDown className="w-4 h-4 text-red-500" />
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </div>
                      )}

                      {/* Outcome Badge */}
                      <Badge className={outcomeConfig.className}>
                        <OutcomeIcon className="w-3 h-3 mr-1" />
                        {outcomeConfig.label}
                      </Badge>

                      {/* Expand Icon */}
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </CollapsibleTrigger>

                <CollapsibleContent>
                  <div className="mt-2 ml-4 rounded-lg border overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          <TableHead>Date</TableHead>
                          <TableHead>Sale Event</TableHead>
                          <TableHead className="text-right">Listing</TableHead>
                          <TableHead className="text-right">Final</TableHead>
                          <TableHead className="text-center">Bundle Size</TableHead>
                          <TableHead className="text-center">Sold</TableHead>
                          <TableHead>Source</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {summary.auctions.map((auction) => (
                          <TableRow key={auction.id}>
                            <TableCell className="text-muted-foreground">
                              {auction.auction_date
                                ? format(new Date(auction.auction_date), "dd MMM yyyy")
                                : "—"}
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {auction.sale_event_id?.substring(0, 8) || "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono">
                              {auction.listing_price
                                ? `€${auction.listing_price.toLocaleString()}`
                                : "—"}
                            </TableCell>
                            <TableCell className="text-right font-mono font-medium">
                              {auction.final_price
                                ? `€${auction.final_price.toLocaleString()}`
                                : "—"}
                            </TableCell>
                            <TableCell className="text-center">
                              {(auction.assets_in_sale_event || 1) > 1 ? (
                                <Badge variant="secondary" className="text-xs">
                                  {auction.assets_in_sale_event} units
                                </Badge>
                              ) : (
                                <span className="text-muted-foreground">1</span>
                              )}
                            </TableCell>
                            <TableCell className="text-center">
                              {auction.sold ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
                              ) : (
                                <XCircle className="w-4 h-4 text-muted-foreground/50 mx-auto" />
                              )}
                            </TableCell>
                            <TableCell className="text-muted-foreground text-xs">
                              {auction.source || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </CollapsibleContent>
              </Collapsible>
            );
          })}

          {filteredSummaries.length > 50 && (
            <div className="text-center p-4 text-sm text-muted-foreground">
              Showing first 50 of {filteredSummaries.length} VINs
            </div>
          )}

          {filteredSummaries.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <History className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No auction history data available</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

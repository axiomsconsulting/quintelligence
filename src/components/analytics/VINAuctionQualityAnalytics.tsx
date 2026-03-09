import { useMemo, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { usePagination } from "@/hooks/usePagination";
import { PaginationControls } from "@/components/ui/PaginationControls";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { VINQualityFilters, VINQualityFilterState, defaultFilters } from "./VINQualityFilters";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useRolePermissions } from "@/hooks/useRolePermissions";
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
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  TrendingUp,
  TrendingDown,
  History,
  ChevronDown,
  ChevronUp,
  Package,
  Recycle,
  CheckCircle2,
  XCircle,
  Trash2,
  Loader2,
  Clock,
  AlertTriangle,
  Award,
  Target,
  Info,
} from "lucide-react";
import { format, differenceInDays, parseISO } from "date-fns";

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

interface ScrapedComparable {
  id: string;
  vin: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  price_eur: number | null;
}

interface VINQualitySummary {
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
  // Quality metrics
  qualityScore: number;
  qualityGrade: "A" | "B" | "C" | "D" | "F";
  timeToSell: number | null; // days from first listing to sale
  priceDropPercent: number | null;
  qualityFactors: QualityFactor[];
}

interface QualityFactor {
  name: string;
  impact: "positive" | "negative" | "neutral";
  score: number;
  description: string;
}

/**
 * Calculate quality score based on auction history patterns
 * Higher score = better quality / easier to sell
 * Lower score = harder to sell / potential issues
 */
function calculateQualityMetrics(
  auctions: AuctionRecord[],
  bus: BusRecord | null,
  comparableAvgPrice: number | null
): {
  qualityScore: number;
  qualityGrade: "A" | "B" | "C" | "D" | "F";
  timeToSell: number | null;
  priceDropPercent: number | null;
  qualityFactors: QualityFactor[];
} {
  const factors: QualityFactor[] = [];
  let totalScore = 50; // Start at neutral

  // Sort auctions chronologically
  const sortedAuctions = [...auctions].sort((a, b) => {
    const dateA = a.auction_date ? new Date(a.auction_date).getTime() : 0;
    const dateB = b.auction_date ? new Date(b.auction_date).getTime() : 0;
    return dateA - dateB;
  });

  const soldAuction = auctions.find((a) => a.sold);
  const firstAuction = sortedAuctions[0];
  const lastAuction = sortedAuctions[sortedAuctions.length - 1];

  // 1. Number of auction attempts (fewer = better quality)
  const attempts = auctions.length;
  const wasSold = !!soldAuction;
  
  if (attempts === 1 && wasSold) {
    totalScore += 20;
    factors.push({
      name: "First-Time Sale",
      impact: "positive",
      score: 20,
      description: "Sold on first attempt - high demand",
    });
  } else if (attempts === 1 && !wasSold) {
    factors.push({
      name: "Single Listing",
      impact: "neutral",
      score: 0,
      description: "Listed once - not yet sold",
    });
  } else if (attempts === 2 && wasSold) {
    totalScore += 10;
    factors.push({
      name: "Quick Sale",
      impact: "positive",
      score: 10,
      description: "Sold within 2 attempts - good market fit",
    });
  } else if (attempts <= 3 && wasSold) {
    factors.push({
      name: "Moderate Interest",
      impact: "neutral",
      score: 0,
      description: `Sold after ${attempts} attempts`,
    });
  } else if (attempts <= 3 && !wasSold) {
    totalScore -= 5;
    factors.push({
      name: "Multiple Listings",
      impact: "negative",
      score: -5,
      description: `Listed ${attempts} times without selling`,
    });
  } else if (attempts <= 5 && wasSold) {
    totalScore -= 10;
    factors.push({
      name: "Slow Mover",
      impact: "negative",
      score: -10,
      description: `Took ${attempts} attempts to sell - lower demand`,
    });
  } else if (attempts <= 5 && !wasSold) {
    totalScore -= 15;
    factors.push({
      name: "Slow Mover",
      impact: "negative",
      score: -15,
      description: `${attempts} listings without a sale - low demand`,
    });
  } else if (wasSold) {
    totalScore -= 20;
    factors.push({
      name: "Hard to Sell",
      impact: "negative",
      score: -20,
      description: `Required ${attempts} attempts to sell - significant issues`,
    });
  } else {
    totalScore -= 25;
    factors.push({
      name: "Unsellable",
      impact: "negative",
      score: -25,
      description: `${attempts} listings without a sale - major issues`,
    });
  }

  // 2. Time to sell (faster = better)
  let timeToSell: number | null = null;
  if (soldAuction && firstAuction?.auction_date) {
    const soldDate = soldAuction.auction_date
      ? parseISO(soldAuction.auction_date)
      : null;
    const firstDate = parseISO(firstAuction.auction_date);
    if (soldDate) {
      timeToSell = differenceInDays(soldDate, firstDate);
      if (timeToSell <= 30) {
        totalScore += 15;
        factors.push({
          name: "Fast Turnaround",
          impact: "positive",
          score: 15,
          description: `Sold within ${timeToSell} days`,
        });
      } else if (timeToSell <= 90) {
        totalScore += 5;
        factors.push({
          name: "Normal Timeline",
          impact: "neutral",
          score: 5,
          description: `Sold in ${timeToSell} days - typical cycle`,
        });
      } else if (timeToSell <= 180) {
        totalScore -= 10;
        factors.push({
          name: "Extended Listing",
          impact: "negative",
          score: -10,
          description: `${timeToSell} days on market`,
        });
      } else {
        totalScore -= 15;
        factors.push({
          name: "Prolonged Sale",
          impact: "negative",
          score: -15,
          description: `${timeToSell}+ days - may have issues`,
        });
      }
    }
  }

  // 3. Price stability / drop analysis
  let priceDropPercent: number | null = null;
  const prices = sortedAuctions
    .filter((a) => a.listing_price || a.final_price)
    .map((a) => a.listing_price || a.final_price || 0);

  if (prices.length >= 2) {
    const firstPrice = prices[0];
    const lastPrice = prices[prices.length - 1];
    priceDropPercent = ((firstPrice - lastPrice) / firstPrice) * 100;

    if (priceDropPercent <= 0) {
      totalScore += 15;
      factors.push({
        name: "Price Maintained/Increased",
        impact: "positive",
        score: 15,
        description: "Strong value retention",
      });
    } else if (priceDropPercent <= 10) {
      totalScore += 5;
      factors.push({
        name: "Minimal Depreciation",
        impact: "positive",
        score: 5,
        description: `Only ${priceDropPercent.toFixed(1)}% price reduction`,
      });
    } else if (priceDropPercent <= 25) {
      factors.push({
        name: "Normal Depreciation",
        impact: "neutral",
        score: 0,
        description: `${priceDropPercent.toFixed(1)}% price drop - market standard`,
      });
    } else if (priceDropPercent <= 40) {
      totalScore -= 10;
      factors.push({
        name: "Significant Drop",
        impact: "negative",
        score: -10,
        description: `${priceDropPercent.toFixed(1)}% price reduction`,
      });
    } else {
      totalScore -= 20;
      factors.push({
        name: "Severe Devaluation",
        impact: "negative",
        score: -20,
        description: `${priceDropPercent.toFixed(1)}% drop indicates major issues`,
      });
    }
  }

  // 4. Sale outcome analysis
  if (soldAuction) {
    const bundleSize = soldAuction.assets_in_sale_event || 1;
    if (bundleSize === 1) {
      totalScore += 10;
      factors.push({
        name: "Individual Sale",
        impact: "positive",
        score: 10,
        description: "Sold as standalone unit - good demand",
      });
    } else if (bundleSize <= 3) {
      factors.push({
        name: "Small Bundle",
        impact: "neutral",
        score: 0,
        description: `Sold in bundle of ${bundleSize}`,
      });
    } else {
      totalScore -= 10;
      factors.push({
        name: "Bulk Sale",
        impact: "negative",
        score: -10,
        description: `Required bundling with ${bundleSize} units`,
      });
    }
  }

  // 5. Scrap flag impact
  if (bus?.scrap_flg) {
    totalScore -= 25;
    factors.push({
      name: "Scrapped",
      impact: "negative",
      score: -25,
      description: "Ended as scrap - lowest value outcome",
    });
  }

  // 6. Compare to market price (if comparable data available)
  if (comparableAvgPrice && soldAuction?.final_price) {
    const priceDiff =
      ((soldAuction.final_price - comparableAvgPrice) / comparableAvgPrice) * 100;
    if (priceDiff >= 10) {
      totalScore += 10;
      factors.push({
        name: "Above Market",
        impact: "positive",
        score: 10,
        description: `Sold ${priceDiff.toFixed(0)}% above comparable average`,
      });
    } else if (priceDiff >= -10) {
      factors.push({
        name: "Market Price",
        impact: "neutral",
        score: 0,
        description: "Sold at market value",
      });
    } else {
      totalScore -= 10;
      factors.push({
        name: "Below Market",
        impact: "negative",
        score: -10,
        description: `Sold ${Math.abs(priceDiff).toFixed(0)}% below comparable average`,
      });
    }
  }

  // Clamp score to 0-100
  totalScore = Math.max(0, Math.min(100, totalScore));

  // Determine grade
  let qualityGrade: "A" | "B" | "C" | "D" | "F";
  if (totalScore >= 80) qualityGrade = "A";
  else if (totalScore >= 65) qualityGrade = "B";
  else if (totalScore >= 50) qualityGrade = "C";
  else if (totalScore >= 35) qualityGrade = "D";
  else qualityGrade = "F";

  return {
    qualityScore: totalScore,
    qualityGrade,
    timeToSell,
    priceDropPercent,
    qualityFactors: factors,
  };
}

export function VINAuctionQualityAnalytics() {
  const [filters, setFilters] = useState<VINQualityFilterState>(defaultFilters);
  const [expandedVINs, setExpandedVINs] = useState<Set<string>>(new Set());
  const [showDedupeDialog, setShowDedupeDialog] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAdmin } = useRolePermissions();

  // Fetch all auction history
  const { data: auctionData, isLoading: auctionsLoading } = useQuery({
    queryKey: ["vin-auction-quality-history"],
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
    queryKey: ["vin-quality-buses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("buses")
        .select("id, vin, make, model, year, scrap_flg");
      if (error) throw error;
      return data as BusRecord[];
    },
  });

  // Fetch comparable pricing data
  const { data: comparablesData } = useQuery({
    queryKey: ["vin-quality-comparables"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("scraped_comparables")
        .select("id, vin, make, model, year, price_eur");
      if (error) throw error;
      return data as ScrapedComparable[];
    },
  });

  // Calculate average price by make/model/year for comparison
  const priceAverages = useMemo(() => {
    if (!comparablesData) return new Map<string, number>();
    
    const groups: Record<string, { total: number; count: number }> = {};
    comparablesData.forEach((c) => {
      if (c.make && c.year && c.price_eur) {
        const key = `${c.make.toLowerCase()}_${c.year}`;
        if (!groups[key]) groups[key] = { total: 0, count: 0 };
        groups[key].total += c.price_eur;
        groups[key].count += 1;
      }
    });

    const averages = new Map<string, number>();
    Object.entries(groups).forEach(([key, data]) => {
      averages.set(key, data.total / data.count);
    });
    return averages;
  }, [comparablesData]);

  // Detect duplicate auction records (same VIN + sale_event_id)
  const { deduplicatedAuctions, duplicateIds, duplicateCount } = useMemo(() => {
    if (!auctionData) return { deduplicatedAuctions: [] as AuctionRecord[], duplicateIds: [] as string[], duplicateCount: 0 };

    const seen = new Map<string, AuctionRecord>();
    const dupeIds: string[] = [];

    // Sort so we keep the most complete record (prefer ones with final_price, then listing_price)
    const sorted = [...auctionData].sort((a, b) => {
      const scoreA = (a.final_price ? 2 : 0) + (a.listing_price ? 1 : 0);
      const scoreB = (b.final_price ? 2 : 0) + (b.listing_price ? 1 : 0);
      return scoreB - scoreA;
    });

    sorted.forEach((auction) => {
      const key = `${auction.vin}__${auction.sale_event_id || 'no_event'}`;
      if (seen.has(key)) {
        dupeIds.push(auction.id);
      } else {
        seen.set(key, auction);
      }
    });

    return {
      deduplicatedAuctions: Array.from(seen.values()),
      duplicateIds: dupeIds,
      duplicateCount: dupeIds.length,
    };
  }, [auctionData]);

  // Deduplication mutation - removes duplicate auction_history entries from DB
  const deduplicateMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      // Delete in batches of 100
      let deleted = 0;
      for (let i = 0; i < ids.length; i += 100) {
        const batch = ids.slice(i, i + 100);
        const { error } = await supabase
          .from("auction_history")
          .delete()
          .in("id", batch);
        if (error) throw error;
        deleted += batch.length;
      }
      return { deleted };
    },
    onSuccess: (data) => {
      toast({
        title: "Duplicates removed",
        description: `Removed ${data.deleted} duplicate auction records from the database.`,
      });
      setShowDedupeDialog(false);
      queryClient.invalidateQueries({ queryKey: ["vin-auction-quality-history"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Deduplication failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Group by VIN and calculate quality summaries (using deduplicated data)
  const vinSummaries = useMemo(() => {
    if (!deduplicatedAuctions.length) return [];

    const vinGroups: Record<string, AuctionRecord[]> = {};
    deduplicatedAuctions.forEach((auction) => {
      if (!vinGroups[auction.vin]) {
        vinGroups[auction.vin] = [];
      }
      vinGroups[auction.vin].push(auction);
    });

    const busMap = new Map<string, BusRecord>();
    busesData?.forEach((bus) => {
      if (bus.vin) busMap.set(bus.vin, bus);
    });

    const summaries: VINQualitySummary[] = Object.entries(vinGroups).map(
      ([vin, auctions]) => {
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

        let finalOutcome: VINQualitySummary["finalOutcome"] = "unsold";
        if (scrapped) finalOutcome = "scrapped";
        else if (soldAlone) finalOutcome = "sold_alone";
        else if (soldInBundle) finalOutcome = "sold_bundle";

        const prices = sortedAuctions
          .filter((a) => a.final_price || a.listing_price)
          .map((a) => a.final_price || a.listing_price || 0);

        let priceTrend: VINQualitySummary["priceTrend"] = "unknown";
        if (prices.length >= 2) {
          const first = prices[0];
          const last = prices[prices.length - 1];
          const diff = ((last - first) / first) * 100;
          if (diff > 5) priceTrend = "up";
          else if (diff < -5) priceTrend = "down";
          else priceTrend = "stable";
        }

        // Get comparable average for this bus
        let comparableAvgPrice: number | null = null;
        if (bus?.make && bus?.year) {
          const key = `${bus.make.toLowerCase()}_${bus.year}`;
          comparableAvgPrice = priceAverages.get(key) || null;
        }

        // Calculate quality metrics
        const qualityMetrics = calculateQualityMetrics(
          auctions,
          bus,
          comparableAvgPrice
        );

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
          ...qualityMetrics,
        };
      }
    );

    // Sort by quality score (lowest first to highlight issues)
    return summaries.sort((a, b) => a.qualityScore - b.qualityScore);
  }, [deduplicatedAuctions, busesData, priceAverages]);

  // Filter and sort
  const filteredSummaries = useMemo(() => {
    let result = [...vinSummaries];

    // Text search
    if (filters.search.trim()) {
      const query = filters.search.toLowerCase();
      result = result.filter(
        (s) =>
          s.vin.toLowerCase().includes(query) ||
          s.bus?.make.toLowerCase().includes(query) ||
          s.bus?.model.toLowerCase().includes(query) ||
          s.qualityGrade.toLowerCase() === query
      );
    }

    // Outcome filter
    if (filters.outcome !== "all") {
      result = result.filter((s) => s.finalOutcome === filters.outcome);
    }

    // Grade filter
    if (filters.grade !== "all") {
      result = result.filter((s) => s.qualityGrade === filters.grade);
    }

    // Attempts range
    if (filters.minAttempts) {
      result = result.filter((s) => s.totalAttempts >= Number(filters.minAttempts));
    }
    if (filters.maxAttempts) {
      result = result.filter((s) => s.totalAttempts <= Number(filters.maxAttempts));
    }

    // Bundle filter
    if (filters.bundle === "bundle") {
      result = result.filter((s) => s.auctions.some((a) => (a.assets_in_sale_event || 1) > 1));
    } else if (filters.bundle === "no_bundle") {
      result = result.filter((s) => s.auctions.every((a) => (a.assets_in_sale_event || 1) === 1));
    }

    // Listing price range
    if (filters.minListingPrice) {
      const min = Number(filters.minListingPrice);
      result = result.filter((s) => s.auctions.some((a) => (a.listing_price || 0) >= min));
    }
    if (filters.maxListingPrice) {
      const max = Number(filters.maxListingPrice);
      result = result.filter((s) => s.auctions.some((a) => a.listing_price != null && a.listing_price <= max));
    }

    // Final price range
    if (filters.minFinalPrice) {
      const min = Number(filters.minFinalPrice);
      result = result.filter((s) => s.auctions.some((a) => (a.final_price || 0) >= min));
    }
    if (filters.maxFinalPrice) {
      const max = Number(filters.maxFinalPrice);
      result = result.filter((s) => s.auctions.some((a) => a.final_price != null && a.final_price <= max));
    }

    // Sort
    switch (filters.sortBy) {
      case "quality_asc":
        result.sort((a, b) => a.qualityScore - b.qualityScore);
        break;
      case "quality_desc":
        result.sort((a, b) => b.qualityScore - a.qualityScore);
        break;
      case "attempts_desc":
        result.sort((a, b) => b.totalAttempts - a.totalAttempts);
        break;
      case "attempts_asc":
        result.sort((a, b) => a.totalAttempts - b.totalAttempts);
        break;
      case "price_desc":
        result.sort((a, b) => (b.lastPrice || 0) - (a.lastPrice || 0));
        break;
      case "price_asc":
        result.sort((a, b) => (a.lastPrice || 0) - (b.lastPrice || 0));
        break;
      case "vin_asc":
        result.sort((a, b) => a.vin.localeCompare(b.vin));
        break;
    }

    return result;
  }, [vinSummaries, filters]);

  const vinPagination = usePagination({ items: filteredSummaries, pageSize: 8, resetDeps: [filters] });

  const toggleVIN = (vin: string) => {
    const newExpanded = new Set(expandedVINs);
    if (newExpanded.has(vin)) {
      newExpanded.delete(vin);
    } else {
      newExpanded.add(vin);
    }
    setExpandedVINs(newExpanded);
  };

  const getOutcomeConfig = (outcome: VINQualitySummary["finalOutcome"]) => {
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

  const getGradeColor = (grade: string) => {
    switch (grade) {
      case "A":
        return "bg-emerald-500/10 text-emerald-600 border-emerald-500/30";
      case "B":
        return "bg-blue-500/10 text-blue-600 border-blue-500/30";
      case "C":
        return "bg-amber-500/10 text-amber-600 border-amber-500/30";
      case "D":
        return "bg-orange-500/10 text-orange-600 border-orange-500/30";
      case "F":
        return "bg-destructive/10 text-destructive border-destructive/30";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  // Distribution stats
  const gradeDistribution = useMemo(() => {
    const counts = { A: 0, B: 0, C: 0, D: 0, F: 0 };
    vinSummaries.forEach((s) => {
      counts[s.qualityGrade]++;
    });
    return counts;
  }, [vinSummaries]);

  const avgQualityScore = useMemo(() => {
    if (!vinSummaries.length) return 0;
    return Math.round(
      vinSummaries.reduce((sum, s) => sum + s.qualityScore, 0) /
        vinSummaries.length
    );
  }, [vinSummaries]);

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
    <>
    <div className="space-y-6">
      {/* Quality Overview Cards */}
      <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Target className="w-4 h-4" />
            Avg Quality
          </div>
          <p className="text-2xl font-bold font-mono">{avgQualityScore}%</p>
          <Progress value={avgQualityScore} className="h-1.5 mt-2" />
        </Card>

        {(["A", "B", "C", "D", "F"] as const).map((grade) => (
          <Card
            key={grade}
            className={`p-4 ${getGradeColor(grade).replace("text-", "").split(" ")[0]}`}
          >
            <div className="flex items-center justify-between">
              <Badge className={getGradeColor(grade)}>{grade}</Badge>
              <p className="text-2xl font-bold font-mono">
                {gradeDistribution[grade]}
              </p>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {grade === "A"
                ? "Excellent"
                : grade === "B"
                ? "Good"
                : grade === "C"
                ? "Average"
                : grade === "D"
                ? "Below Avg"
                : "Poor"}
            </p>
          </Card>
        ))}
      </div>

      {/* Outcome Summary */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card className="p-3">
          <p className="text-xs text-muted-foreground">Total VINs</p>
          <p className="text-xl font-bold font-mono">{vinSummaries.length}</p>
        </Card>
        <Card className="p-3 border-emerald-500/20">
          <p className="text-xs text-emerald-600">Sold Individually</p>
          <p className="text-xl font-bold font-mono text-emerald-600">
            {vinSummaries.filter((s) => s.finalOutcome === "sold_alone").length}
          </p>
        </Card>
        <Card className="p-3 border-blue-500/20">
          <p className="text-xs text-blue-600">Sold in Bundle</p>
          <p className="text-xl font-bold font-mono text-blue-600">
            {vinSummaries.filter((s) => s.finalOutcome === "sold_bundle").length}
          </p>
        </Card>
        <Card className="p-3">
          <p className="text-xs text-muted-foreground">Unsold</p>
          <p className="text-xl font-bold font-mono">
            {vinSummaries.filter((s) => s.finalOutcome === "unsold").length}
          </p>
        </Card>
        <Card className="p-3 border-amber-500/20">
          <p className="text-xs text-amber-600">Scrapped</p>
          <p className="text-xl font-bold font-mono text-amber-600">
            {vinSummaries.filter((s) => s.finalOutcome === "scrapped").length}
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Award className="w-5 h-5" />
                VIN Quality Analysis
              </CardTitle>
              <CardDescription>
                Quality scores learned from auction patterns: attempts, time to sell, price trends, and final outcomes
                {duplicateCount > 0 && (
                  <span className="ml-2 text-destructive font-medium">
                    ({duplicateCount} duplicate records detected)
                  </span>
                )}
              </CardDescription>
            </div>
            {isAdmin && duplicateCount > 0 && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setShowDedupeDialog(true)}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Remove {duplicateCount} Duplicates
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <VINQualityFilters
            filters={filters}
            onChange={setFilters}
            totalCount={vinSummaries.length}
            filteredCount={filteredSummaries.length}
          />
          <div className="space-y-2">
            {vinPagination.paginatedItems.map((summary) => {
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
                    <div
                      className={`flex items-center justify-between p-4 rounded-lg border cursor-pointer transition-colors ${
                        summary.qualityGrade === "F"
                          ? "bg-destructive/5 hover:bg-destructive/10 border-destructive/20"
                          : summary.qualityGrade === "D"
                          ? "bg-orange-500/5 hover:bg-orange-500/10 border-orange-500/20"
                          : "bg-card hover:bg-muted/50"
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        {/* Quality Grade Badge */}
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center font-bold text-lg ${getGradeColor(
                            summary.qualityGrade
                          )}`}
                        >
                          {summary.qualityGrade}
                        </div>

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
                        {/* Quality Score */}
                        <Tooltip>
                          <TooltipTrigger>
                            <div className="text-center min-w-[60px]">
                              <p className="text-lg font-bold font-mono">
                                {summary.qualityScore}%
                              </p>
                              <Progress
                                value={summary.qualityScore}
                                className="h-1.5 w-12"
                              />
                            </div>
                          </TooltipTrigger>
                          <TooltipContent>Quality Score</TooltipContent>
                        </Tooltip>

                        {/* Attempts */}
                        <div className="text-center min-w-[50px]">
                          <p className="font-bold font-mono">{summary.totalAttempts}</p>
                          <p className="text-xs text-muted-foreground">
                            {summary.totalAttempts === 1 ? "attempt" : "attempts"}
                          </p>
                        </div>

                        {/* Time to Sell */}
                        {summary.timeToSell !== null && (
                          <Tooltip>
                            <TooltipTrigger>
                              <div className="flex items-center gap-1 text-muted-foreground">
                                <Clock className="w-4 h-4" />
                                <span className="text-sm">{summary.timeToSell}d</span>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              Days from first listing to sale
                            </TooltipContent>
                          </Tooltip>
                        )}

                        {/* Price Trend */}
                        {summary.priceTrend !== "unknown" && (
                          <div className="flex items-center gap-1">
                            {summary.priceTrend === "up" ? (
                              <TrendingUp className="w-4 h-4 text-emerald-500" />
                            ) : summary.priceTrend === "down" ? (
                              <TrendingDown className="w-4 h-4 text-destructive" />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </div>
                        )}

                        {/* Final Sale Price (if sold) */}
                        {summary.finalPrice && (
                          <Tooltip>
                            <TooltipTrigger>
                              <div className="text-center min-w-[70px]">
                                <p className="font-bold font-mono text-emerald-600">
                                  €{summary.finalPrice.toLocaleString()}
                                </p>
                                <p className="text-xs text-muted-foreground">sold at</p>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>Final sale price</TooltipContent>
                          </Tooltip>
                        )}

                        {/* Last Listing Price (if unsold) */}
                        {!summary.finalPrice && summary.lastPrice && (
                          <Tooltip>
                            <TooltipTrigger>
                              <div className="text-center min-w-[70px]">
                                <p className="font-bold font-mono text-muted-foreground">
                                  €{summary.lastPrice.toLocaleString()}
                                </p>
                                <p className="text-xs text-muted-foreground">last listed</p>
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>Last listing price</TooltipContent>
                          </Tooltip>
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
                    <div className="mt-2 ml-4 space-y-4">
                      {/* Quality Factors */}
                      <div className="p-4 rounded-lg border bg-muted/30">
                        <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                          <Info className="w-4 h-4" />
                          Quality Factors (Learned from Data)
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {summary.qualityFactors.map((factor, idx) => (
                            <div
                              key={idx}
                              className={`p-3 rounded-lg text-sm ${
                                factor.impact === "positive"
                                  ? "bg-emerald-500/10 border border-emerald-500/20"
                                  : factor.impact === "negative"
                                  ? "bg-destructive/10 border border-destructive/20"
                                  : "bg-muted border border-border"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-medium">{factor.name}</span>
                                <span
                                  className={`font-mono text-xs ${
                                    factor.score > 0
                                      ? "text-emerald-600"
                                      : factor.score < 0
                                      ? "text-destructive"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {factor.score > 0 ? "+" : ""}
                                  {factor.score}
                                </span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">
                                {factor.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Auction History Table */}
                      <div className="rounded-lg border overflow-hidden">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/50">
                              <TableHead>Date</TableHead>
                              <TableHead>Sale Event</TableHead>
                              <TableHead className="text-right">Listing</TableHead>
                              <TableHead className="text-right">Final</TableHead>
                              <TableHead className="text-center">Bundle</TableHead>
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
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              );
            })}
                  <PaginationControls
                    currentPage={vinPagination.currentPage}
                    totalPages={vinPagination.totalPages}
                    totalItems={vinPagination.totalItems}
                    startIndex={vinPagination.startIndex}
                    endIndex={vinPagination.endIndex}
                    onFirst={vinPagination.goFirst}
                    onPrev={vinPagination.goPrev}
                    onNext={vinPagination.goNext}
                    onLast={vinPagination.goLast}
                    onGoToPage={vinPagination.setCurrentPage}
                  />
            

            {filteredSummaries.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                <History className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No auction history data available</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>

    {/* Deduplication Confirmation Dialog */}
    <Dialog open={showDedupeDialog} onOpenChange={setShowDedupeDialog}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-destructive" />
            Remove Duplicate Auction Records
          </DialogTitle>
          <DialogDescription>
            Found <strong>{duplicateCount}</strong> duplicate auction records (same VIN + sale event listed multiple times, likely from repeated imports).
            The most complete record for each VIN + sale event will be kept. This action is permanent.
          </DialogDescription>
        </DialogHeader>
        <div className="rounded-lg border bg-muted/30 p-4 text-sm space-y-1">
          <p><strong>Records to remove:</strong> {duplicateCount}</p>
          <p><strong>Records to keep:</strong> {deduplicatedAuctions.length}</p>
          <p><strong>Total before:</strong> {auctionData?.length || 0}</p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setShowDedupeDialog(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => deduplicateMutation.mutate(duplicateIds)}
            disabled={deduplicateMutation.isPending}
          >
            {deduplicateMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Removing...
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4 mr-2" />
                Confirm Removal
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

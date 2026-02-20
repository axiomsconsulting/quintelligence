import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  Accordion, 
  AccordionContent, 
  AccordionItem, 
  AccordionTrigger 
} from "@/components/ui/accordion";
import {
  Bus,
  Calculator,
  TrendingDown,
  Package,
  DollarSign,
  BarChart3,
  FileDown,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Percent,
  ChevronDown,
  Pencil,
} from "lucide-react";
import { 
  calculateFleetValuation, 
  FleetValuationResult, 
  FleetBusEntry,
  getFleetDiscountPercent 
} from "@/lib/valuation-engine/fleet-calculator";
import { BusData, AuctionHistoryEntry } from "@/lib/valuation-engine/calculator";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

interface FleetOverrides {
  totalReservePrice?: number;
  fleetDiscountPercent?: number;
  confidence?: number;
  reasoning?: string;
  // Per-bus overrides keyed by busId
  busOverrides: Record<string, {
    reservePrice?: number;
    startingPrice?: number;
    confidence?: number;
  }>;
}

type BusRecord = Tables<"buses">;

interface FleetValuationSummaryProps {
  selectedBusIds: string[];
}

export function FleetValuationSummary({ selectedBusIds }: FleetValuationSummaryProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [overridesOpen, setOverridesOpen] = useState(false);
  const [overrides, setOverrides] = useState<FleetOverrides>({ busOverrides: {} });

  // Fetch selected buses
  const { data: buses, isLoading: busesLoading } = useQuery({
    queryKey: ["fleet-buses", selectedBusIds],
    queryFn: async () => {
      if (selectedBusIds.length === 0) return [];
      
      const { data, error } = await supabase
        .from("buses")
        .select("*")
        .in("id", selectedBusIds);
      
      if (error) throw error;
      return data as BusRecord[];
    },
    enabled: selectedBusIds.length > 0,
  });

  // Fetch auction history for VINs
  const vins = buses?.map(b => b.vin).filter(Boolean) as string[] || [];
  const { data: auctionHistory } = useQuery({
    queryKey: ["fleet-auction-history", vins],
    queryFn: async () => {
      if (vins.length === 0) return [];
      
      const { data, error } = await supabase
        .from("auction_history")
        .select("*")
        .in("vin", vins);
      
      if (error) throw error;
      return data;
    },
    enabled: vins.length > 0,
  });

  // Calculate fleet valuation
  const fleetValuation = useMemo<FleetValuationResult | null>(() => {
    if (!buses || buses.length === 0) return null;

    const fleetEntries: FleetBusEntry[] = buses.map((bus) => {
      const busData: BusData = {
        id: bus.id,
        make: bus.make,
        model: bus.model,
        year: bus.year,
        mileage: bus.mileage || 0,
        vin: bus.vin || undefined,
        serviceHistoryType: (bus.service_history_type as 'full' | 'partial' | 'none') || 'partial',
        conditionRating: bus.condition_rating || 7,
        euroNorm: bus.euro_norm || undefined,
        height: bus.height ? Number(bus.height) : undefined,
        kw: bus.kw || undefined,
        scrapFlg: bus.scrap_flg || false,
        vehicleCondition: bus.vehicle_condition || undefined,
        brand: bus.brand || bus.make,
      };

      // Get auction history for this bus
      const busAuctionHistory: AuctionHistoryEntry[] = bus.vin && auctionHistory
        ? auctionHistory
            .filter(h => h.vin === bus.vin)
            .map(h => ({
              vin: h.vin,
              auctionDate: new Date(h.auction_date || new Date()),
              listingPrice: Number(h.listing_price) || 0,
              finalPrice: h.final_price ? Number(h.final_price) : undefined,
              sold: h.sold || false,
              pricePerUnit: h.price_per_unit ? Number(h.price_per_unit) : undefined,
            }))
        : undefined;

      return {
        busId: bus.id,
        busData,
        auctionHistory: busAuctionHistory,
      };
    });

    return calculateFleetValuation(fleetEntries);
  }, [buses, auctionHistory]);

  const handleExportPDF = async () => {
    if (!fleetValuation) return;
    
    setIsExporting(true);
    try {
      // Dynamic import for PDF generation
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      
      // Header
      doc.setFontSize(20);
      doc.text("Fleet Valuation Report", 20, 20);
      doc.setFontSize(10);
      doc.text(`Generated: ${new Date().toLocaleDateString()}`, 20, 28);
      
      // Summary Section
      doc.setFontSize(14);
      doc.text("Fleet Summary", 20, 45);
      doc.setFontSize(10);
      
      const summary = fleetValuation.fleetSummary;
      const summaryLines = [
        `Total Buses: ${summary.busCount}`,
        `Combined Reserve Price: €${summary.totalReservePrice.toLocaleString()}`,
        `Average Per Unit: €${summary.averagePricePerUnit.toLocaleString()}`,
        `Fleet Discount: ${(summary.fleetDiscountPercent * 100).toFixed(0)}% (-€${summary.fleetDiscountAmount.toLocaleString()})`,
        `Recommended Fleet Price: €${summary.fleetDiscountedTotal.toLocaleString()}`,
        `Discounted Per Unit: €${summary.fleetDiscountedPerUnit.toLocaleString()}`,
        `Confidence Score: ${(summary.confidenceScore * 100).toFixed(0)}%`,
      ];
      
      summaryLines.forEach((line, i) => {
        doc.text(line, 20, 55 + i * 7);
      });
      
      // Individual Valuations
      let yPos = 55 + summaryLines.length * 7 + 15;
      doc.setFontSize(14);
      doc.text("Individual Valuations", 20, yPos);
      yPos += 10;
      doc.setFontSize(9);
      
      fleetValuation.buses.forEach((bus, index) => {
        if (yPos > 270) {
          doc.addPage();
          yPos = 20;
        }
        
        const val = bus.individualValuation;
        doc.setFontSize(10);
        doc.text(`${index + 1}. ${bus.busData.year} ${bus.busData.make} ${bus.busData.model}`, 20, yPos);
        doc.setFontSize(9);
        doc.text(`   Reserve: €${val.recommendedReservePrice.toLocaleString()} | Confidence: ${(val.confidenceScore * 100).toFixed(0)}%`, 20, yPos + 5);
        yPos += 15;
      });
      
      doc.save(`fleet-valuation-${Date.now()}.pdf`);
      toast.success("Fleet valuation report exported");
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export PDF");
    } finally {
      setIsExporting(false);
    }
  };

  if (selectedBusIds.length === 0) {
    return (
      <Card className="border-dashed">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <Package className="h-12 w-12 text-muted-foreground mb-4" />
          <p className="text-muted-foreground text-center">
            Select buses from the list to see fleet valuation
          </p>
        </CardContent>
      </Card>
    );
  }

  if (selectedBusIds.length === 1) {
    return (
      <Card className="border-amber-500/50 bg-amber-500/5">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="h-12 w-12 text-amber-500 mb-4" />
          <p className="text-amber-700 dark:text-amber-400 text-center font-medium">
            Select at least 2 buses for fleet pricing
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            Fleet discounts apply to groups of 2+ buses
          </p>
        </CardContent>
      </Card>
    );
  }

  if (busesLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!fleetValuation) {
    return (
      <Card className="border-destructive/50">
        <CardContent className="flex flex-col items-center justify-center py-12">
          <AlertCircle className="h-12 w-12 text-destructive mb-4" />
          <p className="text-destructive text-center">
            Failed to calculate fleet valuation
          </p>
        </CardContent>
      </Card>
    );
  }

  const { fleetSummary } = fleetValuation;
  const discountTierLabel = fleetSummary.busCount >= 10 
    ? "Premium Fleet (10+)" 
    : fleetSummary.busCount >= 6 
      ? "Large Fleet (6-9)" 
      : fleetSummary.busCount >= 3 
        ? "Standard Fleet (3-5)" 
        : "Duo Fleet (2)";

  return (
    <div className="space-y-4">
      {/* Main Summary Card */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Calculator className="h-5 w-5" />
                Fleet Valuation Summary
              </CardTitle>
              <CardDescription>
                {fleetSummary.busCount} buses • {discountTierLabel}
              </CardDescription>
            </div>
            <Button 
              onClick={handleExportPDF} 
              disabled={isExporting}
              size="sm"
            >
              {isExporting ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <FileDown className="h-4 w-4 mr-2" />
              )}
              Export PDF
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Price Summary Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-lg bg-muted/50">
              <p className="text-sm text-muted-foreground">Combined Reserve</p>
              <p className="text-2xl font-bold">
                €{fleetSummary.totalReservePrice.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-muted/50">
              <p className="text-sm text-muted-foreground">Average Per Unit</p>
              <p className="text-2xl font-bold">
                €{fleetSummary.averagePricePerUnit.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
              <p className="text-sm text-green-600 dark:text-green-400 flex items-center gap-1">
                <TrendingDown className="h-3 w-3" />
                Fleet Discount
              </p>
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">
                -{(fleetSummary.fleetDiscountPercent * 100).toFixed(0)}%
              </p>
              <p className="text-xs text-muted-foreground">
                -€{fleetSummary.fleetDiscountAmount.toLocaleString()}
              </p>
            </div>
            <div className="p-4 rounded-lg bg-primary/10 border border-primary/20">
              <p className="text-sm text-primary">Recommended Fleet Price</p>
              <p className="text-2xl font-bold text-primary">
                €{fleetSummary.fleetDiscountedTotal.toLocaleString()}
              </p>
              <p className="text-xs text-muted-foreground">
                €{fleetSummary.fleetDiscountedPerUnit.toLocaleString()}/unit
              </p>
            </div>
          </div>

          {/* Confidence & Range */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Confidence Score</span>
                <Badge variant={fleetSummary.confidenceScore >= 0.7 ? "default" : "secondary"}>
                  {(fleetSummary.confidenceScore * 100).toFixed(0)}%
                </Badge>
              </div>
              <Progress 
                value={fleetSummary.confidenceScore * 100} 
                className="h-2"
              />
            </div>
            <div className="p-4 rounded-lg border">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Price Range</span>
                <Badge variant="outline">
                  <BarChart3 className="h-3 w-3 mr-1" />
                  Fleet Adjusted
                </Badge>
              </div>
              <p className="text-sm font-medium">
                €{fleetSummary.priceRange.low.toLocaleString()} — €{fleetSummary.priceRange.high.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Reasoning */}
          <div className="p-4 rounded-lg bg-muted/30 border">
            <p className="text-sm text-muted-foreground mb-1">Analysis</p>
            <p className="text-sm">{fleetSummary.reasoning}</p>
          </div>

          {/* Inspector Overrides Panel */}
          <Collapsible open={overridesOpen} onOpenChange={setOverridesOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" className="w-full justify-between">
                <span className="flex items-center gap-2">
                  <Pencil className="h-4 w-4" />
                  Inspector Overrides
                  {Object.keys(overrides.busOverrides).length > 0 || overrides.totalReservePrice ? (
                    <Badge variant="secondary" className="text-xs">Active</Badge>
                  ) : null}
                </span>
                <ChevronDown className={`h-4 w-4 transition-transform ${overridesOpen ? 'rotate-180' : ''}`} />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="pt-4 space-y-4">
              <p className="text-xs text-muted-foreground">
                Override model-generated fleet prices. Changes are applied when saving.
              </p>

              {/* Fleet-level overrides */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs">Total Reserve Price (€)</Label>
                  <Input
                    type="number"
                    placeholder={fleetSummary.fleetDiscountedTotal.toString()}
                    value={overrides.totalReservePrice ?? ''}
                    onChange={(e) => setOverrides(prev => ({
                      ...prev,
                      totalReservePrice: e.target.value ? Number(e.target.value) : undefined,
                    }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Fleet Discount (%)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={30}
                    placeholder={(fleetSummary.fleetDiscountPercent * 100).toFixed(0)}
                    value={overrides.fleetDiscountPercent ?? ''}
                    onChange={(e) => setOverrides(prev => ({
                      ...prev,
                      fleetDiscountPercent: e.target.value ? Number(e.target.value) : undefined,
                    }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Confidence (%)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    placeholder={(fleetSummary.confidenceScore * 100).toFixed(0)}
                    value={overrides.confidence ?? ''}
                    onChange={(e) => setOverrides(prev => ({
                      ...prev,
                      confidence: e.target.value ? Number(e.target.value) : undefined,
                    }))}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Reasoning Override</Label>
                <Textarea
                  placeholder={fleetSummary.reasoning}
                  value={overrides.reasoning ?? ''}
                  onChange={(e) => setOverrides(prev => ({ ...prev, reasoning: e.target.value || undefined }))}
                  rows={2}
                />
              </div>

              <Separator />

              {/* Per-bus overrides */}
              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Per-Bus Overrides</p>
                {fleetValuation.buses.map((busVal) => (
                  <div key={busVal.busId} className="flex items-center gap-3 p-2 rounded-lg bg-muted/30">
                    <span className="text-xs font-medium min-w-[140px] truncate">
                      {busVal.busData.year} {busVal.busData.make} {busVal.busData.model}
                    </span>
                    <div className="flex-1 grid grid-cols-3 gap-2">
                      <Input
                        type="number"
                        placeholder={`Reserve: €${busVal.individualValuation.recommendedReservePrice.toLocaleString()}`}
                        className="h-8 text-xs"
                        value={overrides.busOverrides[busVal.busId]?.reservePrice ?? ''}
                        onChange={(e) => setOverrides(prev => ({
                          ...prev,
                          busOverrides: {
                            ...prev.busOverrides,
                            [busVal.busId]: {
                              ...prev.busOverrides[busVal.busId],
                              reservePrice: e.target.value ? Number(e.target.value) : undefined,
                            },
                          },
                        }))}
                      />
                      <Input
                        type="number"
                        placeholder={`Start: €${busVal.individualValuation.recommendedStartingPrice.toLocaleString()}`}
                        className="h-8 text-xs"
                        value={overrides.busOverrides[busVal.busId]?.startingPrice ?? ''}
                        onChange={(e) => setOverrides(prev => ({
                          ...prev,
                          busOverrides: {
                            ...prev.busOverrides,
                            [busVal.busId]: {
                              ...prev.busOverrides[busVal.busId],
                              startingPrice: e.target.value ? Number(e.target.value) : undefined,
                            },
                          },
                        }))}
                      />
                      <Input
                        type="number"
                        placeholder={`Conf: ${(busVal.individualValuation.confidenceScore * 100).toFixed(0)}%`}
                        className="h-8 text-xs"
                        min={0}
                        max={100}
                        value={overrides.busOverrides[busVal.busId]?.confidence ?? ''}
                        onChange={(e) => setOverrides(prev => ({
                          ...prev,
                          busOverrides: {
                            ...prev.busOverrides,
                            [busVal.busId]: {
                              ...prev.busOverrides[busVal.busId],
                              confidence: e.target.value ? Number(e.target.value) : undefined,
                            },
                          },
                        }))}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {Object.keys(overrides.busOverrides).some(k => overrides.busOverrides[k]?.reservePrice || overrides.busOverrides[k]?.startingPrice) || overrides.totalReservePrice ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setOverrides({ busOverrides: {} })}
                  className="text-xs"
                >
                  Clear All Overrides
                </Button>
              ) : null}
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {/* Individual Valuations */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Bus className="h-4 w-4" />
            Individual Valuations
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          <Accordion type="single" collapsible className="w-full">
            {fleetValuation.buses.map((busVal, index) => (
              <AccordionItem key={busVal.busId} value={busVal.busId}>
                <AccordionTrigger className="hover:no-underline">
                  <div className="flex items-center gap-3 text-left">
                    <Badge variant="outline" className="font-mono">
                      {index + 1}
                    </Badge>
                    <div>
                      <p className="font-medium">
                        {busVal.busData.year} {busVal.busData.make} {busVal.busData.model}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        Reserve: €{busVal.individualValuation.recommendedReservePrice.toLocaleString()}
                      </p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="pl-10 space-y-3">
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-muted-foreground">Reserve</p>
                        <p className="font-medium">€{busVal.individualValuation.recommendedReservePrice.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Starting</p>
                        <p className="font-medium">€{busVal.individualValuation.recommendedStartingPrice.toLocaleString()}</p>
                      </div>
                      <div>
                        <p className="text-muted-foreground">Confidence</p>
                        <p className="font-medium">{(busVal.individualValuation.confidenceScore * 100).toFixed(0)}%</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {busVal.busData.euroNorm && (
                        <Badge variant="outline" className="text-xs">{busVal.busData.euroNorm}</Badge>
                      )}
                      {busVal.busData.mileage && (
                        <Badge variant="secondary" className="text-xs">
                          {busVal.busData.mileage.toLocaleString()} km
                        </Badge>
                      )}
                      {busVal.individualValuation.assetCategory === 'scrap' && (
                        <Badge variant="destructive" className="text-xs">Scrap Asset</Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {busVal.individualValuation.reasoning}
                    </p>
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>
    </div>
  );
}

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Bus, 
  Calendar, 
  Gauge, 
  Award, 
  Leaf, 
  Search, 
  Filter, 
  X,
  ChevronDown,
  Check
} from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type BusRecord = Tables<"buses">;

interface EnhancedBusSelectorProps {
  onSelect: (bus: BusRecord | null) => void;
  selectedBusId?: string;
  showFilters?: boolean;
  maxHeight?: string;
}

export function EnhancedBusSelector({ 
  onSelect, 
  selectedBusId, 
  showFilters = true,
  maxHeight = "400px" 
}: EnhancedBusSelectorProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [brandFilter, setBrandFilter] = useState<string>("all");
  const [euroFilter, setEuroFilter] = useState<string>("all");
  const [yearRange, setYearRange] = useState<{ min: string; max: string }>({ min: "", max: "" });
  const [showFilterPanel, setShowFilterPanel] = useState(false);

  const { data: buses, isLoading } = useQuery({
    queryKey: ["buses-enhanced-selector"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("buses")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      
      if (error) throw error;
      return data as BusRecord[];
    },
  });

  // Extract unique values for filters
  const brands = useMemo(() => 
    [...new Set(buses?.map(b => b.make).filter(Boolean) || [])].sort() as string[],
    [buses]
  );

  const euroNorms = useMemo(() => 
    [...new Set(buses?.map(b => b.euro_norm).filter(Boolean) || [])].sort() as string[],
    [buses]
  );

  const yearBounds = useMemo(() => {
    if (!buses || buses.length === 0) return { min: 2000, max: new Date().getFullYear() };
    const years = buses.map(b => b.year).filter(Boolean);
    return {
      min: Math.min(...years),
      max: Math.max(...years),
    };
  }, [buses]);

  // Filter buses
  const filteredBuses = useMemo(() => {
    if (!buses) return [];
    
    return buses.filter(bus => {
      // Search filter
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase();
        const matchesSearch = 
          bus.make?.toLowerCase().includes(searchLower) ||
          bus.model?.toLowerCase().includes(searchLower) ||
          bus.vin?.toLowerCase().includes(searchLower) ||
          bus.brand?.toLowerCase().includes(searchLower);
        if (!matchesSearch) return false;
      }

      // Brand filter
      if (brandFilter !== "all" && bus.make !== brandFilter) {
        return false;
      }

      // Euro filter
      if (euroFilter !== "all" && bus.euro_norm !== euroFilter) {
        return false;
      }

      // Year range filter
      if (yearRange.min && bus.year < parseInt(yearRange.min)) {
        return false;
      }
      if (yearRange.max && bus.year > parseInt(yearRange.max)) {
        return false;
      }

      return true;
    });
  }, [buses, searchQuery, brandFilter, euroFilter, yearRange]);

  const selectedBus = buses?.find(b => b.id === selectedBusId);

  const hasActiveFilters = searchQuery || brandFilter !== "all" || euroFilter !== "all" || yearRange.min || yearRange.max;

  const clearFilters = () => {
    setSearchQuery("");
    setBrandFilter("all");
    setEuroFilter("all");
    setYearRange({ min: "", max: "" });
  };

  const handleSelect = (bus: BusRecord) => {
    if (selectedBusId === bus.id) {
      onSelect(null);
    } else {
      onSelect(bus);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Search & Filters */}
      {showFilters && (
        <div className="space-y-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by make, model, VIN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                </button>
              )}
            </div>
            <Button
              variant={showFilterPanel ? "secondary" : "outline"}
              size="icon"
              onClick={() => setShowFilterPanel(!showFilterPanel)}
            >
              <Filter className="w-4 h-4" />
            </Button>
          </div>

          {showFilterPanel && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-3 rounded-lg bg-muted/50 border">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Brand</label>
                <Select value={brandFilter} onValueChange={setBrandFilter}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="All brands" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Brands</SelectItem>
                    {brands.map((brand) => (
                      <SelectItem key={brand} value={brand}>{brand}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Euro Standard</label>
                <Select value={euroFilter} onValueChange={setEuroFilter}>
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="All standards" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Standards</SelectItem>
                    {euroNorms.map((norm) => (
                      <SelectItem key={norm} value={norm}>{norm}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Year From</label>
                <Input
                  type="number"
                  placeholder={yearBounds.min.toString()}
                  value={yearRange.min}
                  onChange={(e) => setYearRange(prev => ({ ...prev, min: e.target.value }))}
                  className="h-9"
                  min={yearBounds.min}
                  max={yearBounds.max}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Year To</label>
                <Input
                  type="number"
                  placeholder={yearBounds.max.toString()}
                  value={yearRange.max}
                  onChange={(e) => setYearRange(prev => ({ ...prev, max: e.target.value }))}
                  className="h-9"
                  min={yearBounds.min}
                  max={yearBounds.max}
                />
              </div>
            </div>
          )}

          {hasActiveFilters && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {filteredBuses.length} of {buses?.length || 0} buses
              </span>
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <X className="w-4 h-4 mr-1" />
                Clear filters
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Bus List */}
      <ScrollArea className="border rounded-lg" style={{ height: maxHeight }}>
        <div className="p-2 space-y-1">
          {filteredBuses.length === 0 ? (
            <div className="px-4 py-8 text-center text-muted-foreground">
              <Bus className="h-12 w-12 mx-auto mb-4 opacity-30" />
              <p>No buses found</p>
              {hasActiveFilters && (
                <Button variant="link" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            filteredBuses.map((bus) => (
              <div
                key={bus.id}
                className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedBusId === bus.id
                    ? "border-primary bg-primary/5"
                    : "hover:bg-muted/50"
                }`}
                onClick={() => handleSelect(bus)}
              >
                <div className="flex items-start gap-3">
                  <div className={`p-2 rounded-lg ${
                    selectedBusId === bus.id ? "bg-primary text-primary-foreground" : "bg-muted"
                  }`}>
                    {selectedBusId === bus.id ? (
                      <Check className="h-4 w-4" />
                    ) : (
                      <Bus className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-medium truncate">
                        {bus.year} {bus.make} {bus.model}
                      </p>
                      {bus.euro_norm && (
                        <Badge variant="outline" className="shrink-0 text-xs">
                          {bus.euro_norm}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                      {bus.vin && (
                        <span className="font-mono truncate max-w-[120px]">{bus.vin}</span>
                      )}
                      {bus.mileage && (
                        <span className="flex items-center gap-1">
                          <Gauge className="w-3 h-3" />
                          {bus.mileage.toLocaleString()} km
                        </span>
                      )}
                      {bus.condition_rating && (
                        <span className="flex items-center gap-1">
                          <Award className="w-3 h-3" />
                          {bus.condition_rating}/10
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {bus.scrap_flg && (
                        <Badge variant="destructive" className="text-xs">Scrap</Badge>
                      )}
                      {bus.status && (
                        <Badge variant="secondary" className="text-xs capitalize">{bus.status}</Badge>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Selected Bus Detail */}
      {selectedBus && (
        <Card className="bg-primary/5 border-primary">
          <CardContent className="pt-4">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Bus className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 space-y-3">
                <div>
                  <h4 className="font-semibold text-lg">
                    {selectedBus.year} {selectedBus.make} {selectedBus.model}
                  </h4>
                  {selectedBus.vin && (
                    <p className="text-xs font-mono text-muted-foreground">VIN: {selectedBus.vin}</p>
                  )}
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedBus.year}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Gauge className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedBus.mileage?.toLocaleString()} km</span>
                  </div>
                  {selectedBus.euro_norm && (
                    <div className="flex items-center gap-2 text-sm">
                      <Leaf className="h-4 w-4 text-muted-foreground" />
                      <span>{selectedBus.euro_norm}</span>
                    </div>
                  )}
                  {selectedBus.condition_rating && (
                    <div className="flex items-center gap-2 text-sm">
                      <Award className="h-4 w-4 text-muted-foreground" />
                      <span>Condition: {selectedBus.condition_rating}/10</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedBus.scrap_flg && (
                    <Badge variant="destructive">Scrap Asset</Badge>
                  )}
                  {selectedBus.height && selectedBus.height > 3.4 && (
                    <Badge variant="secondary">Luxury Coach</Badge>
                  )}
                  {selectedBus.service_history_type && (
                    <Badge variant="outline" className="capitalize">
                      {selectedBus.service_history_type} Service History
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Bus, 
  Search, 
  Filter, 
  Users, 
  X, 
  Sparkles, 
  Calendar,
  Gauge
} from "lucide-react";
import { getFleetSuggestions } from "@/lib/valuation-engine/fleet-calculator";
import type { Tables } from "@/integrations/supabase/types";

type BusRecord = Tables<"buses">;

interface FleetBusSelectorProps {
  selectedBusIds: string[];
  onSelectionChange: (busIds: string[]) => void;
  maxSelection?: number;
}

export function FleetBusSelector({ 
  selectedBusIds, 
  onSelectionChange,
  maxSelection = 50 
}: FleetBusSelectorProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [makeFilter, setMakeFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");

  const { data: buses, isLoading } = useQuery({
    queryKey: ["buses-for-fleet"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("buses")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      
      if (error) throw error;
      return data as BusRecord[];
    },
  });

  // Get unique makes and years for filters
  const { uniqueMakes, uniqueYears } = useMemo(() => {
    if (!buses) return { uniqueMakes: [], uniqueYears: [] };
    
    const makes = [...new Set(buses.map(b => b.make).filter(Boolean))].sort();
    const years = [...new Set(buses.map(b => b.year).filter(Boolean))].sort((a, b) => b - a);
    
    return { uniqueMakes: makes, uniqueYears: years };
  }, [buses]);

  // Fleet grouping suggestions
  const fleetSuggestions = useMemo(() => {
    if (!buses) return [];
    return getFleetSuggestions(buses.map(b => ({
      id: b.id,
      make: b.make,
      model: b.model,
      year: b.year,
    })));
  }, [buses]);

  // Filter buses
  const filteredBuses = useMemo(() => {
    if (!buses) return [];
    
    return buses.filter(bus => {
      // Search filter
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        const matchesSearch = 
          bus.make?.toLowerCase().includes(term) ||
          bus.model?.toLowerCase().includes(term) ||
          bus.vin?.toLowerCase().includes(term) ||
          bus.year?.toString().includes(term);
        if (!matchesSearch) return false;
      }
      
      // Make filter
      if (makeFilter && makeFilter !== "all" && bus.make !== makeFilter) {
        return false;
      }
      
      // Year filter
      if (yearFilter && yearFilter !== "all" && bus.year?.toString() !== yearFilter) {
        return false;
      }
      
      return true;
    });
  }, [buses, searchTerm, makeFilter, yearFilter]);

  const handleBusToggle = (busId: string) => {
    if (selectedBusIds.includes(busId)) {
      onSelectionChange(selectedBusIds.filter(id => id !== busId));
    } else if (selectedBusIds.length < maxSelection) {
      onSelectionChange([...selectedBusIds, busId]);
    }
  };

  const handleSelectAll = () => {
    const newSelection = filteredBuses
      .slice(0, maxSelection)
      .map(b => b.id);
    onSelectionChange(newSelection);
  };

  const handleClearSelection = () => {
    onSelectionChange([]);
  };

  const handleApplySuggestion = (busIds: string[]) => {
    onSelectionChange(busIds.slice(0, maxSelection));
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Selection Summary */}
      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium">
                  {selectedBusIds.length} bus{selectedBusIds.length !== 1 ? 'es' : ''} selected
                </p>
                <p className="text-sm text-muted-foreground">
                  {selectedBusIds.length >= 2 
                    ? "Ready for fleet valuation" 
                    : "Select at least 2 buses for fleet pricing"}
                </p>
              </div>
            </div>
            {selectedBusIds.length > 0 && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={handleClearSelection}
              >
                <X className="h-4 w-4 mr-1" />
                Clear
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Fleet Suggestions */}
      {fleetSuggestions.length > 0 && selectedBusIds.length === 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-500" />
              Fleet Grouping Suggestions
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              {fleetSuggestions.slice(0, 5).map((suggestion) => (
                <Button
                  key={suggestion.key}
                  variant="outline"
                  size="sm"
                  onClick={() => handleApplySuggestion(suggestion.busIds)}
                  className="text-xs"
                >
                  {suggestion.count}× {suggestion.make} {suggestion.model} ({suggestion.year})
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by make, model, VIN, or year..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={makeFilter} onValueChange={setMakeFilter}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <Filter className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Filter by make" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Makes</SelectItem>
            {uniqueMakes.map((make) => (
              <SelectItem key={make} value={make}>{make}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={yearFilter} onValueChange={setYearFilter}>
          <SelectTrigger className="w-full sm:w-[140px]">
            <Calendar className="h-4 w-4 mr-2" />
            <SelectValue placeholder="Year" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Years</SelectItem>
            {uniqueYears.map((year) => (
              <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Action Buttons */}
      <div className="flex gap-2">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={handleSelectAll}
          disabled={filteredBuses.length === 0}
        >
          Select All ({Math.min(filteredBuses.length, maxSelection)})
        </Button>
        <span className="text-sm text-muted-foreground self-center">
          {filteredBuses.length} buses available
        </span>
      </div>

      {/* Bus List */}
      <ScrollArea className="h-[400px] rounded-md border">
        <div className="p-4 space-y-2">
          {filteredBuses.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Bus className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No buses match your filters</p>
            </div>
          ) : (
            filteredBuses.map((bus) => {
              const isSelected = selectedBusIds.includes(bus.id);
              
              return (
                <div
                  key={bus.id}
                  className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                    isSelected 
                      ? "bg-primary/10 border-primary" 
                      : "hover:bg-muted/50"
                  }`}
                  onClick={() => handleBusToggle(bus.id)}
                >
                  <Checkbox
                    checked={isSelected}
                    onCheckedChange={() => handleBusToggle(bus.id)}
                  />
                  
                  <div className="p-2 rounded bg-muted">
                    <Bus className="h-4 w-4 text-muted-foreground" />
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">
                      {bus.year} {bus.make} {bus.model}
                    </p>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      {bus.vin && (
                        <span className="font-mono text-xs truncate max-w-[150px]">
                          {bus.vin}
                        </span>
                      )}
                      {bus.mileage && (
                        <span className="flex items-center gap-1">
                          <Gauge className="h-3 w-3" />
                          {bus.mileage.toLocaleString()} km
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap gap-1">
                    {bus.euro_norm && (
                      <Badge variant="outline" className="text-xs">
                        {bus.euro_norm}
                      </Badge>
                    )}
                    {bus.scrap_flg && (
                      <Badge variant="destructive" className="text-xs">
                        Scrap
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}

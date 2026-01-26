import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { 
  History, 
  Search, 
  Calendar, 
  TrendingUp, 
  ChevronDown, 
  ChevronUp,
  Eye,
  X,
  Filter,
  Sparkles,
  Package
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface ValuationLog {
  id: string;
  created_at: string;
  recommended_price: number;
  confidence_score: number | null;
  input_data: {
    busData?: {
      brand?: string;
      model?: string;
      year?: number;
      mileage?: number;
      vin?: string;
      euroNorm?: string;
    };
  };
  bus_id: string | null;
  reasoning: string | null;
}

interface ValuationHistoryProps {
  onLoadValuation?: (valuation: ValuationLog) => void;
  compact?: boolean;
}

export function ValuationHistory({ onLoadValuation, compact = false }: ValuationHistoryProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(!compact);
  const [searchQuery, setSearchQuery] = useState("");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [brandFilter, setBrandFilter] = useState<string>("all");

  const { data: valuations, isLoading } = useQuery({
    queryKey: ["valuation-history", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("id, created_at, recommended_price, confidence_score, input_data, bus_id, reasoning")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      
      if (error) throw error;
      return data as ValuationLog[];
    },
    enabled: !!user?.id,
  });

  // Extract unique brands and years for filters
  const brands = [...new Set(
    valuations?.map(v => v.input_data?.busData?.brand).filter(Boolean) || []
  )] as string[];
  
  const years = [...new Set(
    valuations?.map(v => v.input_data?.busData?.year).filter(Boolean) || []
  )].sort((a, b) => (b as number) - (a as number)) as number[];

  // Filter valuations
  const filteredValuations = valuations?.filter(v => {
    const busData = v.input_data?.busData;
    if (!busData) return false;

    // Search filter
    if (searchQuery) {
      const searchLower = searchQuery.toLowerCase();
      const matchesSearch = 
        (busData.brand?.toLowerCase().includes(searchLower)) ||
        (busData.model?.toLowerCase().includes(searchLower)) ||
        (busData.vin?.toLowerCase().includes(searchLower));
      if (!matchesSearch) return false;
    }

    // Year filter
    if (yearFilter !== "all" && busData.year !== parseInt(yearFilter)) {
      return false;
    }

    // Brand filter
    if (brandFilter !== "all" && busData.brand !== brandFilter) {
      return false;
    }

    return true;
  });

  const clearFilters = () => {
    setSearchQuery("");
    setYearFilter("all");
    setBrandFilter("all");
  };

  const hasActiveFilters = searchQuery || yearFilter !== "all" || brandFilter !== "all";

  if (compact) {
    return (
      <Collapsible open={isExpanded} onOpenChange={setIsExpanded}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Valuation History</CardTitle>
                  {valuations && (
                    <Badge variant="secondary" className="ml-2">
                      {valuations.length}
                    </Badge>
                  )}
                </div>
                {isExpanded ? (
                  <ChevronUp className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="pt-0">
              {renderContent()}
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">Valuation History</CardTitle>
          {valuations && (
            <Badge variant="secondary" className="ml-2">
              {valuations.length} valuations
            </Badge>
          )}
        </div>
        <CardDescription>
          Your recent valuations - click to reload or view details
        </CardDescription>
      </CardHeader>
      <CardContent>
        {renderContent()}
      </CardContent>
    </Card>
  );

  function renderContent() {
    return (
      <div className="space-y-4">
        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[150px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search brand, model, VIN..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          
          <Select value={brandFilter} onValueChange={setBrandFilter}>
            <SelectTrigger className="w-[130px] h-9">
              <Filter className="w-3 h-3 mr-1" />
              <SelectValue placeholder="Brand" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Brands</SelectItem>
              {brands.map((brand) => (
                <SelectItem key={brand} value={brand}>{brand}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={yearFilter} onValueChange={setYearFilter}>
            <SelectTrigger className="w-[100px] h-9">
              <Calendar className="w-3 h-3 mr-1" />
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Years</SelectItem>
              {years.map((year) => (
                <SelectItem key={year} value={year.toString()}>{year}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="h-9">
              <X className="w-4 h-4 mr-1" />
              Clear
            </Button>
          )}
        </div>

        {/* Valuation List */}
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-20 w-full" />
            ))}
          </div>
        ) : filteredValuations && filteredValuations.length > 0 ? (
          <ScrollArea className="h-[300px] pr-4">
            <div className="space-y-2">
              {filteredValuations.map((valuation) => {
                const busData = valuation.input_data?.busData;
                return (
                  <div
                    key={valuation.id}
                    className="group p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors cursor-pointer"
                    onClick={() => onLoadValuation?.(valuation)}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium truncate">
                            {busData?.year} {busData?.brand} {busData?.model}
                          </p>
                          {valuation.bus_id && (
                            <Badge variant="outline" className="text-xs shrink-0">
                              <Package className="w-3 h-3 mr-1" />
                              In Inventory
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {format(new Date(valuation.created_at), "MMM d, yyyy HH:mm")}
                          </span>
                          {busData?.mileage && (
                            <span>{busData.mileage.toLocaleString()} km</span>
                          )}
                          {busData?.euroNorm && (
                            <Badge variant="secondary" className="text-xs">
                              {busData.euroNorm}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="flex items-center gap-1">
                          <Sparkles className="w-3 h-3 text-purple-500" />
                          <p className="font-bold text-primary">
                            €{valuation.recommended_price.toLocaleString()}
                          </p>
                        </div>
                        {valuation.confidence_score && (
                          <p className="text-xs text-muted-foreground">
                            {(valuation.confidence_score * 100).toFixed(0)}% confidence
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="h-7 text-xs"
                        onClick={(e) => {
                          e.stopPropagation();
                          onLoadValuation?.(valuation);
                        }}
                      >
                        <TrendingUp className="w-3 h-3 mr-1" />
                        Load Values
                      </Button>
                      {valuation.bus_id && (
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="h-7 text-xs"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/valuation/${valuation.bus_id}`);
                          }}
                        >
                          <Eye className="w-3 h-3 mr-1" />
                          View Details
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <History className="h-12 w-12 mx-auto mb-4 opacity-30" />
            <p>No valuations found</p>
            {hasActiveFilters && (
              <Button variant="link" size="sm" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        )}
      </div>
    );
  }
}

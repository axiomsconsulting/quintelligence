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
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { usePagination } from "@/hooks/usePagination";
import { PaginationControls } from "@/components/ui/PaginationControls";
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

  const {
    paginatedItems: paginatedValuations,
    currentPage, totalPages, totalItems, startIndex, endIndex,
    goFirst, goPrev, goNext, goLast, goToPage,
  } = usePagination<ValuationLog>({ items: filteredValuations || [], pageSize: 8, resetDeps: [searchQuery, yearFilter, brandFilter] });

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
          <div className="space-y-2">
            {paginatedValuations.map((v) => {
              const busData = v.input_data?.busData;
              return (
                <div
                  key={v.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                  onClick={() => onLoadValuation ? onLoadValuation(v) : navigate(`/valuation/${v.id}`)}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium truncate">
                        {busData?.brand} {busData?.model}
                      </span>
                      {busData?.year && <Badge variant="outline">{busData.year}</Badge>}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-1">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(v.created_at), "dd MMM yyyy HH:mm")}
                      {busData?.mileage && <span>• {busData.mileage.toLocaleString()} km</span>}
                    </div>
                  </div>
                  <div className="text-right ml-4">
                    <div className="font-semibold text-primary">
                      €{v.recommended_price.toLocaleString()}
                    </div>
                    {v.confidence_score && (
                      <div className="flex items-center gap-1 text-xs text-muted-foreground">
                        <TrendingUp className="w-3 h-3" />
                        {Math.round(v.confidence_score * 100)}%
                      </div>
                    )}
                  </div>
                  <Eye className="w-4 h-4 ml-2 text-muted-foreground" />
                </div>
              );
            })}
            <PaginationControls
              currentPage={currentPage} totalPages={totalPages} totalItems={totalItems}
              startIndex={startIndex} endIndex={endIndex}
              onFirst={goFirst} onPrev={goPrev} onNext={goNext} onLast={goLast} onGoToPage={goToPage}
            />
          </div>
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

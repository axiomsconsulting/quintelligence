import { useState, useRef, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link, useNavigate } from "react-router-dom";
import { 
  Bus, 
  TrendingUp, 
  Clock, 
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
  Search,
  Filter,
  X,
  ChevronRight,
  FileText,
  Eye,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft
} from "lucide-react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";

type StatusFilter = 'all' | 'pending' | 'valued' | 'sold';

export default function Dashboard() {
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [makeFilter, setMakeFilter] = useState<string>('all');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [yearRange, setYearRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [mileageRange, setMileageRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [euroFilter, setEuroFilter] = useState<string>('all');
  const [conditionRange, setConditionRange] = useState<[number, number]>([0, 10]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const assetInventoryRef = useRef<HTMLDivElement>(null);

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
        .select("*, buses(*)")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });

  // Fetch all valuations to map bus_id → valuation data (id, prices)
  const { data: allValuations } = useQuery({
    queryKey: ["all-valuation-bus-map"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("id, bus_id, recommended_price, output_data")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Create lookup maps for bus_id → valuation data
  const busValuationMap = new Map(
    allValuations?.filter(v => v.bus_id).map(v => [v.bus_id, v.id]) || []
  );
  
  const busValuationDataMap = new Map(
    allValuations?.filter(v => v.bus_id).map(v => [v.bus_id, {
      id: v.id,
      reservePrice: v.recommended_price,
      startingPrice: Math.round((v.recommended_price || 0) * ((v.output_data as any)?.startingPricePercent || 0.8))
    }]) || []
  );

  // Derived filter options
  const uniqueMakes = useMemo(() => 
    [...new Set(buses?.map(b => b.make).filter(Boolean))].sort() as string[], 
    [buses]
  );

  const uniqueModels = useMemo(() => 
    [...new Set(buses?.filter(b => makeFilter === 'all' || b.make === makeFilter)
      .map(b => b.model).filter(Boolean))].sort() as string[], 
    [buses, makeFilter]
  );

  const uniqueEuroNorms = useMemo(() => 
    [...new Set(buses?.map(b => b.euro_norm).filter(Boolean))].sort() as string[], 
    [buses]
  );

  const totalBuses = buses?.length || 0;
  const pendingBuses = buses?.filter(b => b.status === "pending").length || 0;
  const valuedBuses = buses?.filter(b => b.status === "valued").length || 0;
  const soldBuses = buses?.filter(b => b.status === "sold").length || 0;

  const handleDrillDown = (status: StatusFilter) => {
    setStatusFilter(status);
    assetInventoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Enhanced filter logic
  const filteredBuses = buses?.filter(bus => {
    // Status filter
    if (statusFilter !== 'all' && bus.status !== statusFilter) return false;
    
    // Search filter
    if (searchQuery && !`${bus.make} ${bus.model} ${bus.year} ${bus.vin}`.toLowerCase()
      .includes(searchQuery.toLowerCase())) return false;
    
    // Make filter
    if (makeFilter !== 'all' && bus.make !== makeFilter) return false;
    
    // Model filter
    if (modelFilter !== 'all' && bus.model !== modelFilter) return false;
    
    // Year range
    if (yearRange.min && bus.year < parseInt(yearRange.min)) return false;
    if (yearRange.max && bus.year > parseInt(yearRange.max)) return false;
    
    // Mileage range
    if (mileageRange.min && bus.mileage < parseInt(mileageRange.min)) return false;
    if (mileageRange.max && bus.mileage > parseInt(mileageRange.max)) return false;
    
    // Euro norm filter
    if (euroFilter !== 'all' && bus.euro_norm !== euroFilter) return false;
    
    // Condition range
    if (bus.condition_rating != null) {
      if (bus.condition_rating < conditionRange[0]) return false;
      if (bus.condition_rating > conditionRange[1]) return false;
    }
    
    return true;
  }) || [];

  // Active filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (statusFilter !== 'all') count++;
    if (makeFilter !== 'all') count++;
    if (modelFilter !== 'all') count++;
    if (euroFilter !== 'all') count++;
    if (yearRange.min || yearRange.max) count++;
    if (mileageRange.min || mileageRange.max) count++;
    if (conditionRange[0] > 0 || conditionRange[1] < 10) count++;
    return count;
  }, [statusFilter, makeFilter, modelFilter, euroFilter, yearRange, mileageRange, conditionRange]);

  // Clear all filters
  const clearAllFilters = () => {
    setStatusFilter('all');
    setSearchQuery('');
    setMakeFilter('all');
    setModelFilter('all');
    setYearRange({ min: '', max: '' });
    setMileageRange({ min: '', max: '' });
    setEuroFilter('all');
    setConditionRange([0, 10]);
    setCurrentPage(1);
  };

  // Reset model when make changes
  const handleMakeChange = (value: string) => {
    setMakeFilter(value);
    setModelFilter('all');
    setCurrentPage(1);
  };

  // Reset page when filters change
  const handleFilterChange = <T,>(setter: React.Dispatch<React.SetStateAction<T>>, value: T) => {
    setter(value);
    setCurrentPage(1);
  };

  const stats = [
    {
      label: "Total Fleet",
      value: totalBuses,
      icon: Bus,
      change: "+12%",
      positive: true,
      status: 'all' as StatusFilter,
      color: 'bg-primary/10 text-primary',
    },
    {
      label: "Pending Valuation",
      value: pendingBuses,
      icon: Clock,
      change: "-5%",
      positive: true,
      status: 'pending' as StatusFilter,
      color: 'bg-amber-500/10 text-amber-500',
    },
    {
      label: "Valued",
      value: valuedBuses,
      icon: TrendingUp,
      change: "+23%",
      positive: true,
      status: 'valued' as StatusFilter,
      color: 'bg-blue-500/10 text-blue-500',
    },
    {
      label: "Sold",
      value: soldBuses,
      icon: CheckCircle2,
      change: "+8%",
      positive: true,
      status: 'sold' as StatusFilter,
      color: 'bg-emerald-500/10 text-emerald-500',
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

      {/* Stats Grid - Clickable for drill-down */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => (
          <button 
            key={stat.label} 
            onClick={() => handleDrillDown(stat.status)}
            className="stat-card animate-slide-up text-left hover:ring-2 hover:ring-primary/20 transition-all cursor-pointer group"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-start justify-between mb-4">
              <div className={`p-2 rounded-lg ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-2">
                <span className={`flex items-center text-sm font-medium ${stat.positive ? 'text-success' : 'text-destructive'}`}>
                  {stat.positive ? (
                    <ArrowUpRight className="w-4 h-4 mr-0.5" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 mr-0.5" />
                  )}
                  {stat.change}
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
            <div className="stat-value">{stat.value}</div>
            <div className="stat-label mt-1">{stat.label}</div>
            <p className="text-xs text-muted-foreground mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
              Click to filter
            </p>
          </button>
        ))}
      </div>

      {/* Asset List Section */}
      <div ref={assetInventoryRef} className="stat-card mb-8 scroll-mt-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold">Asset Inventory</h2>
            <p className="text-sm text-muted-foreground">
              {filteredBuses.length} assets matching filters
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by make, model, VIN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-64"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                </button>
              )}
            </div>
            
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger className="w-40">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="valued">Valued</SelectItem>
                <SelectItem value="sold">Sold</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="gap-2"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {activeFilterCount}
                </Badge>
              )}
              <ChevronDown className={`w-4 h-4 transition-transform ${showAdvancedFilters ? 'rotate-180' : ''}`} />
            </Button>

            {(activeFilterCount > 0 || searchQuery) && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={clearAllFilters}
              >
                <X className="w-4 h-4 mr-1" />
                Clear all
              </Button>
            )}
          </div>
        </div>

        {/* Advanced Filters Panel */}
        <Collapsible open={showAdvancedFilters} onOpenChange={setShowAdvancedFilters}>
          <CollapsibleContent className="pt-4">
            <div className="p-4 rounded-lg border bg-muted/30 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {/* Make Filter */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">Make</Label>
                  <Select value={makeFilter} onValueChange={handleMakeChange}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="All Makes" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Makes</SelectItem>
                      {uniqueMakes.map(make => (
                        <SelectItem key={make} value={make}>{make}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Model Filter */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">Model</Label>
                  <Select value={modelFilter} onValueChange={setModelFilter}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="All Models" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Models</SelectItem>
                      {uniqueModels.map(model => (
                        <SelectItem key={model} value={model}>{model}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Euro Norm Filter */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">Euro Norm</Label>
                  <Select value={euroFilter} onValueChange={setEuroFilter}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="All Norms" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Norms</SelectItem>
                      {uniqueEuroNorms.map(norm => (
                        <SelectItem key={norm} value={norm}>{norm}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Condition Slider */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">
                    Condition: {conditionRange[0]} - {conditionRange[1]}
                  </Label>
                  <Slider
                    value={conditionRange}
                    onValueChange={(v) => setConditionRange(v as [number, number])}
                    min={0}
                    max={10}
                    step={1}
                    className="mt-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {/* Year From */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">Year From</Label>
                  <Input
                    type="number"
                    placeholder="Min year"
                    value={yearRange.min}
                    onChange={(e) => setYearRange(prev => ({ ...prev, min: e.target.value }))}
                    className="h-9"
                  />
                </div>

                {/* Year To */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">Year To</Label>
                  <Input
                    type="number"
                    placeholder="Max year"
                    value={yearRange.max}
                    onChange={(e) => setYearRange(prev => ({ ...prev, max: e.target.value }))}
                    className="h-9"
                  />
                </div>

                {/* Mileage Min */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">Mileage Min</Label>
                  <Input
                    type="number"
                    placeholder="0"
                    value={mileageRange.min}
                    onChange={(e) => setMileageRange(prev => ({ ...prev, min: e.target.value }))}
                    className="h-9"
                  />
                </div>

                {/* Mileage Max */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">Mileage Max</Label>
                  <Input
                    type="number"
                    placeholder="∞"
                    value={mileageRange.max}
                    onChange={(e) => setMileageRange(prev => ({ ...prev, max: e.target.value }))}
                    className="h-9"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <span className="text-sm text-muted-foreground">
                  Showing {filteredBuses.length} of {totalBuses} assets
                </span>
                {activeFilterCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                    <X className="w-4 h-4 mr-1" />
                    Clear all filters
                  </Button>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {filteredBuses.length > 0 ? (
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Mileage</TableHead>
                  <TableHead>Condition</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Reserve Price</TableHead>
                  <TableHead className="text-right">Starting Price</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBuses
                  .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                  .map((bus) => {
                    const valuationData = busValuationDataMap.get(bus.id);
                    const hasValuation = (bus.status === 'valued' || bus.status === 'sold') && busValuationMap.has(bus.id);
                    const linkTo = hasValuation ? `/valuation/${busValuationMap.get(bus.id)}` : '/valuation';
                    
                    return (
                      <TableRow 
                        key={bus.id} 
                        className="group cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => navigate(linkTo)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                              <Bus className="w-5 h-5 text-muted-foreground" />
                            </div>
                            <div>
                              <p className="font-medium">{bus.make} {bus.model}</p>
                              {bus.vin && (
                                <p className="text-xs text-muted-foreground font-mono">
                                  VIN: {bus.vin.slice(0, 11)}...
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>{bus.year}</TableCell>
                        <TableCell className="font-mono">
                          {bus.mileage?.toLocaleString()} km
                        </TableCell>
                        <TableCell>
                          {bus.condition_rating ? (
                            <div className="flex items-center gap-2">
                              <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                                <div 
                                  className="h-full bg-primary rounded-full"
                                  style={{ width: `${bus.condition_rating * 10}%` }}
                                />
                              </div>
                              <span className="text-sm font-mono">{bus.condition_rating}/10</span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={
                            bus.status === 'pending' ? 'outline' :
                            bus.status === 'valued' ? 'secondary' : 'default'
                          }>
                            {bus.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {valuationData?.reservePrice ? (
                            <span className="font-semibold text-primary">
                              €{valuationData.reservePrice.toLocaleString()}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right font-mono">
                          {valuationData?.startingPrice ? (
                            <span className="text-muted-foreground">
                              €{valuationData.startingPrice.toLocaleString()}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
              </TableBody>
            </Table>
            
            {/* Pagination */}
            {filteredBuses.length > itemsPerPage && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <span className="text-sm text-muted-foreground">
                  Showing {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filteredBuses.length)} of {filteredBuses.length} assets
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.ceil(filteredBuses.length / itemsPerPage) }, (_, i) => i + 1)
                      .filter(page => {
                        const totalPages = Math.ceil(filteredBuses.length / itemsPerPage);
                        return page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;
                      })
                      .map((page, idx, arr) => (
                        <div key={page} className="flex items-center">
                          {idx > 0 && arr[idx - 1] !== page - 1 && (
                            <span className="px-2 text-muted-foreground">...</span>
                          )}
                          <Button
                            variant={currentPage === page ? "default" : "outline"}
                            size="sm"
                            className="w-8 h-8 p-0"
                            onClick={() => setCurrentPage(page)}
                          >
                            {page}
                          </Button>
                        </div>
                      ))}
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(filteredBuses.length / itemsPerPage), p + 1))}
                    disabled={currentPage >= Math.ceil(filteredBuses.length / itemsPerPage)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <Bus className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No assets found</p>
            <p className="text-sm">
              {searchQuery || statusFilter !== 'all' 
                ? 'Try adjusting your filters' 
                : 'Start by adding a new valuation'}
            </p>
          </div>
        )}

      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Buses */}
        <div className="stat-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recently Added</h2>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => handleDrillDown('all')}
            >
              View all
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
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
                  <Badge variant={
                    bus.status === 'pending' ? 'outline' :
                    bus.status === 'valued' ? 'secondary' : 'default'
                  }>
                    {bus.status}
                  </Badge>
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
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recent Valuations</h2>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => handleDrillDown('valued')}
            >
              View all
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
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

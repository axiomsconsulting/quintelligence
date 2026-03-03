import { useState, useRef, useMemo, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate, useSearchParams } from "react-router-dom";
import { 
  Bus, 
  TrendingUp, 
  Search,
  Filter,
  X,
  ChevronRight,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ArrowUpDown,
  ListPlus,
  Upload,
  ExternalLink,
  Download,
  Loader2
} from "lucide-react";
import { toast } from "sonner";
import { downloadCSV } from "@/lib/csv-export";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { FeatureExplorerCard } from "@/components/dashboard/FeatureExplorerCard";
import { DashboardStatsGrid } from "@/components/dashboard/DashboardStatsGrid";
import { ActivitySummaryBanner } from "@/components/dashboard/ActivitySummaryBanner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
type SortOption = 'recent-added' | 'recent-valuations' | 'reserve-high' | 'reserve-low' | 'starting-high' | 'starting-low' | 'mileage-high' | 'mileage-low' | 'condition-high' | 'condition-low' | 'name-az' | 'name-za';

export default function Dashboard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [makeFilter, setMakeFilter] = useState<string>('all');
  const [modelFilter, setModelFilter] = useState<string>('all');
  const [yearRange, setYearRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [mileageRange, setMileageRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [euroFilter, setEuroFilter] = useState<string>('all');
  const [conditionRange, setConditionRange] = useState<[number, number]>([0, 10]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortOption, setSortOption] = useState<SortOption>('recent-added');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;
  const assetInventoryRef = useRef<HTMLDivElement>(null);
  const overviewRef = useRef<HTMLDivElement>(null);
  const [selectedBus, setSelectedBus] = useState<any>(null);
  const [isExportingCSV, setIsExportingCSV] = useState(false);

  // Scroll to section based on URL tab param
  useEffect(() => {
    const tab = searchParams.get('tab');
    if (tab === 'inventory') {
      setTimeout(() => assetInventoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    } else if (tab === 'overview') {
      setTimeout(() => overviewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
    }
  }, [searchParams]);

  const { data: buses } = useQuery({
    queryKey: ["buses"],
    queryFn: async () => {
      const allRows: any[] = [];
      let from = 0;
      const batchSize = 1000;
      while (true) {
        const { data, error } = await supabase
          .from("buses")
          .select("*")
          .order("created_at", { ascending: false })
          .range(from, from + batchSize - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        allRows.push(...data);
        if (data.length < batchSize) break;
        from += batchSize;
      }
      return allRows;
    },
  });

  // Fetch all valuations to map bus_id → valuation data (id, prices, image)
  const { data: allValuations } = useQuery({
    queryKey: ["all-valuation-bus-map"],
    queryFn: async () => {
      const allRows: any[] = [];
      let from = 0;
      const batchSize = 1000;
      while (true) {
        const { data, error } = await supabase
          .from("valuation_logs")
          .select("id, bus_id, recommended_price, output_data, created_at, image_url")
          .order("created_at", { ascending: false })
          .range(from, from + batchSize - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        allRows.push(...data);
        if (data.length < batchSize) break;
        from += batchSize;
      }
      return allRows;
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
      startingPrice: Math.round((v.recommended_price || 0) * ((v.output_data as any)?.startingPricePercent || 0.8)),
      valuatedAt: v.created_at,
      imageUrl: v.image_url,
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
  const valuedBuses = buses?.filter(b => b.status === "valued").length || 0;
  const { user } = useAuth();

  const { data: profile } = useQuery({
    queryKey: ['profile-name', user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from('profiles')
        .select('display_name, first_name')
        .eq('user_id', user!.id)
        .single();
      return data;
    },
    enabled: !!user?.id,
  });

  const handleDrillDown = (status: StatusFilter) => {
    setStatusFilter(status);
    assetInventoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Enhanced filter logic
  const filteredBuses = buses?.filter(bus => {
    if (statusFilter !== 'all' && bus.status !== statusFilter) return false;
    if (searchQuery && !`${bus.make} ${bus.model} ${bus.year} ${bus.vin}`.toLowerCase()
      .includes(searchQuery.toLowerCase())) return false;
    if (makeFilter !== 'all' && bus.make !== makeFilter) return false;
    if (modelFilter !== 'all' && bus.model !== modelFilter) return false;
    if (yearRange.min && bus.year < parseInt(yearRange.min)) return false;
    if (yearRange.max && bus.year > parseInt(yearRange.max)) return false;
    if (mileageRange.min && bus.mileage < parseInt(mileageRange.min)) return false;
    if (mileageRange.max && bus.mileage > parseInt(mileageRange.max)) return false;
    if (euroFilter !== 'all' && bus.euro_norm !== euroFilter) return false;
    if (bus.condition_rating != null) {
      if (bus.condition_rating < conditionRange[0]) return false;
      if (bus.condition_rating > conditionRange[1]) return false;
    }
    return true;
  }) || [];

  // Sort filtered results
  const sortedBuses = useMemo(() => {
    const sorted = [...filteredBuses];
    switch (sortOption) {
      case 'recent-added':
        sorted.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case 'recent-valuations':
        sorted.sort((a, b) => {
          const aDate = busValuationDataMap.get(a.id)?.valuatedAt;
          const bDate = busValuationDataMap.get(b.id)?.valuatedAt;
          if (!aDate && !bDate) return 0;
          if (!aDate) return 1;
          if (!bDate) return -1;
          return new Date(bDate).getTime() - new Date(aDate).getTime();
        });
        break;
      case 'reserve-high':
        sorted.sort((a, b) => (busValuationDataMap.get(b.id)?.reservePrice || 0) - (busValuationDataMap.get(a.id)?.reservePrice || 0));
        break;
      case 'reserve-low':
        sorted.sort((a, b) => (busValuationDataMap.get(a.id)?.reservePrice || 0) - (busValuationDataMap.get(b.id)?.reservePrice || 0));
        break;
      case 'starting-high':
        sorted.sort((a, b) => (busValuationDataMap.get(b.id)?.startingPrice || 0) - (busValuationDataMap.get(a.id)?.startingPrice || 0));
        break;
      case 'starting-low':
        sorted.sort((a, b) => (busValuationDataMap.get(a.id)?.startingPrice || 0) - (busValuationDataMap.get(b.id)?.startingPrice || 0));
        break;
      case 'mileage-high':
        sorted.sort((a, b) => (b.mileage || 0) - (a.mileage || 0));
        break;
      case 'mileage-low':
        sorted.sort((a, b) => (a.mileage || 0) - (b.mileage || 0));
        break;
      case 'condition-high':
        sorted.sort((a, b) => (b.condition_rating || 0) - (a.condition_rating || 0));
        break;
      case 'condition-low':
        sorted.sort((a, b) => (a.condition_rating || 0) - (b.condition_rating || 0));
        break;
      case 'name-az':
        sorted.sort((a, b) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`));
        break;
      case 'name-za':
        sorted.sort((a, b) => `${b.make} ${b.model}`.localeCompare(`${a.make} ${a.model}`));
        break;
    }
    return sorted;
  }, [filteredBuses, sortOption, busValuationDataMap]);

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
    setSortOption('recent-added');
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

  const handleExportCSV = async () => {
    setIsExportingCSV(true);
    try {
      const exportData = (buses || []).map(bus => {
        const valData = busValuationDataMap.get(bus.id);
        const { image_url, user_id, ...rest } = bus as any;
        return {
          ...rest,
          valuation_recommended_price: valData?.reservePrice || null,
          valuation_starting_price: valData?.startingPrice || null,
          valuation_date: valData?.valuatedAt || null,
        };
      });
      const filename = `asset-inventory-${new Date().toISOString().split('T')[0]}.csv`;
      downloadCSV(exportData, filename, []);
      toast.success(`Exported ${exportData.length} records`);
    } catch {
      toast.error('Failed to export CSV');
    } finally {
      setIsExportingCSV(false);
    }
  };

  const displayName = profile?.display_name || profile?.first_name || user?.email?.split('@')[0] || 'there';

  return (
    <div className="animate-fade-in">
      <header className="page-header flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="page-title">{t('dashboard.welcome', 'Welcome back')}, {displayName}!</h1>
          <p className="page-description">
            {t('dashboard.overviewDescription', "Here's an overview of your bus valuation operations")}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button onClick={() => navigate('/valuation')} className="gap-2">
            <ListPlus className="w-4 h-4" />
            {t('valuation.newValuation', 'New Valuation')}
          </Button>
          <Button variant="outline" onClick={() => navigate('/model-hub?tab=import')} className="gap-2">
            <Upload className="w-4 h-4" />
            {t('models.importData', 'Import Data')}
          </Button>
        </div>
      </header>

      {/* Activity Summary Banner */}
      <ActivitySummaryBanner />

      {/* Stats + Feature Explorer Grid */}
      <div ref={overviewRef} className="grid grid-cols-1 lg:grid-cols-[1fr_3fr] gap-6 mb-8 items-stretch scroll-mt-6">
        <div className="animate-slide-up">
          <FeatureExplorerCard />
        </div>
        <div className="animate-slide-up" style={{ animationDelay: '50ms' }}>
          <DashboardStatsGrid />
        </div>
      </div>

      {/* Asset List Section */}
      <div ref={assetInventoryRef} className="stat-card mb-8 scroll-mt-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold">{t('dashboard.assetInventory', 'Asset Inventory')}</h2>
            <p className="text-sm text-muted-foreground">
              {sortedBuses.length} {t('dashboard.assetsMatchingFilters', 'assets matching filters')}
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder={t('dashboard.searchPlaceholder', 'Search by make, model, VIN...')}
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
                <SelectValue placeholder={t('common.status', 'Status')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('dropdown.all', 'All Status')}</SelectItem>
                <SelectItem value="pending">{t('dropdown.pending', 'Pending')}</SelectItem>
                <SelectItem value="valued">{t('dropdown.valued', 'Valued')}</SelectItem>
                <SelectItem value="sold">{t('dropdown.sold', 'Sold')}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={sortOption} onValueChange={(v) => { setSortOption(v as SortOption); setCurrentPage(1); }}>
              <SelectTrigger className="w-48">
                <ArrowUpDown className="w-4 h-4 mr-2" />
                <SelectValue placeholder={t('common.sortBy', 'Sort by')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="recent-added">{t('dropdown.recentAdded', 'Recently Added')}</SelectItem>
                <SelectItem value="recent-valuations">{t('dropdown.recentValuations', 'Recent Valuations')}</SelectItem>
                <SelectItem value="reserve-high">{t('dropdown.reserveHigh', 'Reserve: High to Low')}</SelectItem>
                <SelectItem value="reserve-low">{t('dropdown.reserveLow', 'Reserve: Low to High')}</SelectItem>
                <SelectItem value="starting-high">{t('dropdown.startingHigh', 'Starting Bid: High to Low')}</SelectItem>
                <SelectItem value="starting-low">{t('dropdown.startingLow', 'Starting Bid: Low to High')}</SelectItem>
                <SelectItem value="mileage-high">{t('dropdown.mileageHigh', 'Mileage: High to Low')}</SelectItem>
                <SelectItem value="mileage-low">{t('dropdown.mileageLow', 'Mileage: Low to High')}</SelectItem>
                <SelectItem value="condition-high">{t('dropdown.conditionHigh', 'Condition: Best First')}</SelectItem>
                <SelectItem value="condition-low">{t('dropdown.conditionLow', 'Condition: Worst First')}</SelectItem>
                <SelectItem value="name-az">{t('dropdown.nameAz', 'Name: A to Z')}</SelectItem>
                <SelectItem value="name-za">{t('dropdown.nameZa', 'Name: Z to A')}</SelectItem>
              </SelectContent>
            </Select>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className="gap-2"
            >
              <SlidersHorizontal className="w-4 h-4" />
              {t('common.filter', 'Filters')}
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-1 h-5 w-5 p-0 flex items-center justify-center text-xs">
                  {activeFilterCount}
                </Badge>
              )}
              <ChevronDown className={`w-4 h-4 transition-transform ${showAdvancedFilters ? 'rotate-180' : ''}`} />
            </Button>

            <Button
              variant="outline"
              size="sm"
              onClick={handleExportCSV}
              disabled={isExportingCSV || !buses?.length}
              className="gap-2"
            >
              {isExportingCSV ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              {t('button.exportCsv', 'Export CSV')}
            </Button>

            {(activeFilterCount > 0 || searchQuery) && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={clearAllFilters}
              >
                <X className="w-4 h-4 mr-1" />
                {t('dashboard.clearFilters', 'Clear all')}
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
                  <Label className="text-xs font-medium text-muted-foreground">{t('table.make', 'Make')}</Label>
                  <Select value={makeFilter} onValueChange={handleMakeChange}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder={t('dashboard.allMakes', 'All Makes')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('dashboard.allMakes', 'All Makes')}</SelectItem>
                      {uniqueMakes.map(make => (
                        <SelectItem key={make} value={make}>{make}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Model Filter */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">{t('table.model', 'Model')}</Label>
                  <Select value={modelFilter} onValueChange={setModelFilter}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder={t('dashboard.allModels', 'All Models')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('dashboard.allModels', 'All Models')}</SelectItem>
                      {uniqueModels.map(model => (
                        <SelectItem key={model} value={model}>{model}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Euro Norm Filter */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">{t('table.euroNorm', 'Euro Norm')}</Label>
                  <Select value={euroFilter} onValueChange={setEuroFilter}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder={t('dashboard.allNorms', 'All Norms')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('dashboard.allNorms', 'All Norms')}</SelectItem>
                      {uniqueEuroNorms.map(norm => (
                        <SelectItem key={norm} value={norm}>{norm}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Condition Slider */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">
                    {t('table.condition', 'Condition')}: {conditionRange[0]} - {conditionRange[1]}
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
                  <Label className="text-xs font-medium text-muted-foreground">{t('dashboard.yearFrom', 'Year From')}</Label>
                  <Input
                    type="number"
                    placeholder={t('dashboard.minYear', 'Min year')}
                    value={yearRange.min}
                    onChange={(e) => setYearRange(prev => ({ ...prev, min: e.target.value }))}
                    className="h-9"
                  />
                </div>

                {/* Year To */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">{t('dashboard.yearTo', 'Year To')}</Label>
                  <Input
                    type="number"
                    placeholder={t('dashboard.maxYear', 'Max year')}
                    value={yearRange.max}
                    onChange={(e) => setYearRange(prev => ({ ...prev, max: e.target.value }))}
                    className="h-9"
                  />
                </div>

                {/* Mileage Min */}
                <div className="space-y-2">
                  <Label className="text-xs font-medium text-muted-foreground">{t('dashboard.mileageMin', 'Mileage Min')}</Label>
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
                  <Label className="text-xs font-medium text-muted-foreground">{t('dashboard.mileageMax', 'Mileage Max')}</Label>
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
                  {t('common.showing', 'Showing')} {sortedBuses.length} {t('common.of', 'of')} {totalBuses} {t('dashboard.assets', 'assets')}
                </span>
                {activeFilterCount > 0 && (
                  <Button variant="ghost" size="sm" onClick={clearAllFilters}>
                    <X className="w-4 h-4 mr-1" />
                    {t('dashboard.clearAllFilters', 'Clear all filters')}
                  </Button>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {sortedBuses.length > 0 ? (
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>{t('dashboard.vehicle', 'Vehicle')}</TableHead>
                  <TableHead>{t('common.year', 'Year')}</TableHead>
                  <TableHead>{t('common.mileage', 'Mileage')}</TableHead>
                  <TableHead>{t('table.condition', 'Condition')}</TableHead>
                  <TableHead>{t('common.status', 'Status')}</TableHead>
                  <TableHead className="text-right">{t('valuation.reservePrice', 'Reserve Price')}</TableHead>
                  <TableHead className="text-right">{t('valuation.startingPrice', 'Starting Price')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedBuses
                  .slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage)
                  .map((bus) => {
                    const valuationData = busValuationDataMap.get(bus.id);
                    const hasValuation = (bus.status === 'valued' || bus.status === 'sold') && busValuationMap.has(bus.id);
                    const linkTo = hasValuation ? `/valuation/${busValuationMap.get(bus.id)}` : '/valuation';
                    
                    return (
                      <TableRow 
                        key={bus.id} 
                        className="group cursor-pointer hover:bg-muted/50 transition-colors"
                        onClick={() => setSelectedBus(bus)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {valuationData?.imageUrl ? (
                              <img src={valuationData.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover" />
                            ) : (
                              <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                                <Bus className="w-5 h-5 text-muted-foreground" />
                              </div>
                            )}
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
            {sortedBuses.length > itemsPerPage && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <span className="text-sm text-muted-foreground">
                  {t('common.showing', 'Showing')} {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, sortedBuses.length)} {t('common.of', 'of')} {sortedBuses.length} {t('dashboard.assets', 'assets')}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    {t('common.previous', 'Previous')}
                  </Button>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: Math.ceil(sortedBuses.length / itemsPerPage) }, (_, i) => i + 1)
                      .filter(page => {
                        const totalPages = Math.ceil(sortedBuses.length / itemsPerPage);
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
                    onClick={() => setCurrentPage(p => Math.min(Math.ceil(sortedBuses.length / itemsPerPage), p + 1))}
                    disabled={currentPage >= Math.ceil(sortedBuses.length / itemsPerPage)}
                  >
                    {t('common.next', 'Next')}
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <Bus className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>{t('dashboard.noAssets', 'No assets found')}</p>
            <p className="text-sm mb-4">
              {searchQuery || statusFilter !== 'all' 
                ? t('dashboard.tryAdjustingFilters', 'Try adjusting your filters')
                : t('dashboard.startByAdding', 'Start by adding a new valuation')}
            </p>
            {!searchQuery && statusFilter === 'all' && (
              <Button onClick={() => navigate('/valuation')} className="gap-2">
                <ListPlus className="w-4 h-4" />
                {t('dashboard.createFirstValuation', 'Create Your First Valuation')}
              </Button>
            )}
          </div>
        )}

      </div>

      {/* Asset Detail Dialog */}
      <Dialog open={!!selectedBus} onOpenChange={(open) => !open && setSelectedBus(null)}>
        <DialogContent className="sm:max-w-lg">
          {selectedBus && (() => {
            const valuationData = busValuationDataMap.get(selectedBus.id);
            const hasValuation = (selectedBus.status === 'valued' || selectedBus.status === 'sold') && busValuationMap.has(selectedBus.id);
            const linkTo = hasValuation ? `/valuation/${busValuationMap.get(selectedBus.id)}` : '/valuation';
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-3">
                    {valuationData?.imageUrl ? (
                      <img src={valuationData.imageUrl} alt="" className="w-12 h-12 rounded-lg object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center">
                        <Bus className="w-6 h-6 text-muted-foreground" />
                      </div>
                    )}
                    {selectedBus.year} {selectedBus.make} {selectedBus.model}
                  </DialogTitle>
                  <DialogDescription>
                    {selectedBus.vin ? `VIN: ${selectedBus.vin}` : t('dashboard.noVinRecorded', 'No VIN recorded')}
                  </DialogDescription>
                </DialogHeader>

                {valuationData?.imageUrl && (
                  <div className="rounded-lg overflow-hidden border">
                    <img src={valuationData.imageUrl} alt={`${selectedBus.make} ${selectedBus.model}`} className="w-full h-48 object-cover" />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div className="space-y-3">
                    <div>
                      <span className="text-xs text-muted-foreground">{t('common.year', 'Year')}</span>
                      <p className="font-medium">{selectedBus.year}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">{t('common.mileage', 'Mileage')}</span>
                      <p className="font-medium">{selectedBus.mileage?.toLocaleString()} km</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">{t('table.euroNorm', 'Euro Norm')}</span>
                      <p className="font-medium">{selectedBus.euro_norm || '—'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">{t('table.condition', 'Condition')}</span>
                      <p className="font-medium">{selectedBus.condition_rating ? `${selectedBus.condition_rating}/10` : '—'}</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <span className="text-xs text-muted-foreground">{t('dashboard.seatsStanding', 'Seats / Standing')}</span>
                      <p className="font-medium">{[selectedBus.seats, selectedBus.standing_places].filter(Boolean).join(' + ') || '—'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">{t('dashboard.power', 'Power')}</span>
                      <p className="font-medium">{selectedBus.kw ? `${selectedBus.kw} kW` : '—'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">{t('table.height', 'Height')}</span>
                      <p className="font-medium">{selectedBus.height ? `${selectedBus.height}m` : '—'}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">{t('dashboard.windowType', 'Window Type')}</span>
                      <p className="font-medium">{selectedBus.window_type || '—'}</p>
                    </div>
                  </div>
                </div>

                {valuationData && (
                  <div className="grid grid-cols-2 gap-4 pt-2 border-t">
                    <div>
                      <span className="text-xs text-muted-foreground">{t('valuation.reservePrice', 'Reserve Price')}</span>
                      <p className="text-lg font-bold font-mono text-primary">€{valuationData.reservePrice?.toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-xs text-muted-foreground">{t('valuation.startingPrice', 'Starting Price')}</span>
                      <p className="text-lg font-bold font-mono text-amber-600">€{valuationData.startingPrice?.toLocaleString()}</p>
                    </div>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button onClick={() => { setSelectedBus(null); navigate(linkTo); }} className="gap-2">
                    {hasValuation ? t('dashboard.viewFullValuation', 'View Full Valuation') : t('dashboard.createValuation', 'Create Valuation')}
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}

import { useState, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle 
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRolePermissions } from '@/hooks/useRolePermissions';
import { ScheduleSettingsPanel } from '@/components/comparables/ScheduleSettingsPanel';
import { DeduplicationPanel } from '@/components/comparables/DeduplicationPanel';
import { ScrapeProgressTracker } from '@/components/comparables/ScrapeProgressTracker';
import { BulkDeleteControls, SelectCheckbox, SelectAllCheckbox } from '@/components/admin/AdminDeleteControls';
import { 
  Database, 
  Globe, 
  Search, 
  RefreshCw, 
  Trash2, 
  ExternalLink,
  Sparkles,
  TrendingUp,
  BarChart3,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  Upload,
  Brain,
  RotateCcw,
  Filter,
  X,
  SlidersHorizontal,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown
} from 'lucide-react';

// EU-focused bus auction sites
const EU_BUS_SITES = [
  { id: 'fleequid', name: 'Fleequid', url: 'https://fleequid.com/en/auctions/bus?state[]=Expired', region: 'EU', label: 'Closed Auctions' },
  { id: 'truckscout24', name: 'TruckScout24', url: 'https://www.truckscout24.com/buses/used', region: 'EU' },
  { id: 'autoline', name: 'Autoline', url: 'https://autoline.info/-/buses--c65', region: 'EU' },
  { id: 'bpi_auctions', name: 'BPI Auctions', url: 'https://www.bpiauctions.com/auctions/buy-cars-commercial-vehicles/buses-coaches/?auction_status=closed', region: 'UK', label: 'Closed Auctions' },
  { id: 'troostwijk', name: 'Troostwijk', url: 'https://www.troostwijkauctions.com', region: 'EU', label: 'Closed Auctions' },
  { id: 'euro_auctions', name: 'Euro Auctions', url: 'https://www.euroauctions.com/en/lot-search/commercial-vehicles/buses?status=sold', region: 'EU', label: 'Sold Lots' },
  { id: 'tradus', name: 'Tradus', url: 'https://www.tradus.com/en/buses', region: 'EU' },
  { id: 'belgian_bus_sales', name: 'Belgian Bus Sales', url: 'https://www.belgianbussales.com/en/vehicles', region: 'BE' },
  { id: 'rbauction', name: 'Ritchie Bros (RB Auction)', url: 'https://www.rbauction.eu/search?listingStatuses=Sold&categories=buses&rbaLocationLevelOne=EUR', region: 'EU', label: 'Sold' },
  { id: 'mascus', name: 'Mascus', url: 'https://www.mascus.com/transportation/used-buses', region: 'EU' },
  { id: 'bus_trader_uk', name: 'Bus & Coach Buyer', url: 'https://www.busandcoachbuyer.com/buses-for-sale/', region: 'UK' },
  { id: 'klein_anzeigen', name: 'Kleinanzeigen (eBay DE)', url: 'https://www.kleinanzeigen.de/s-busse-reisebusse/anzeige:angebote/c228', region: 'DE' },
  { id: 'mobile_de', name: 'Mobile.de', url: 'https://suchen.mobile.de/fahrzeuge/search.html?dam=0&isSearchRequest=true&ms=;;;;&vc=Bus', region: 'DE' },
  { id: 'marktplaats', name: 'Marktplaats', url: 'https://www.marktplaats.nl/l/auto-s/bussen/', region: 'NL' },
  { id: 'leboncoin', name: 'Leboncoin', url: 'https://www.leboncoin.fr/recherche?category=5&vehicle_type=bus', region: 'FR' },
  { id: 'subito', name: 'Subito', url: 'https://www.subito.it/annunci-italia/vendita/veicoli-commerciali/?qso=true&search=autobus', region: 'IT' },
];

interface ScrapedComparable {
  id: string;
  source_site: string;
  source_url: string | null;
  scraped_at: string;
  title: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  mileage: number | null;
  euro_norm: string | null;
  asking_price: number | null;
  currency: string | null;
  price_eur: number | null;
  is_auction: boolean | null;
  country: string | null;
  data_quality_score: number | null;
  ml_processed: boolean | null;
  image_url: string | null;
  fuel_type: string | null;
  transmission: string | null;
  engine_power_kw: number | null;
  seating_capacity: number | null;
  height_meters: number | null;
  condition_description: string | null;
  region: string | null;
}

interface ScrapeJob {
  id: string;
  source_site: string;
  source_url: string;
  status: string;
  pages_scraped: number | null;
  items_found: number | null;
  items_saved: number | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

export default function ComparablesDatabase() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(tabParam || 'browse');
  
  useEffect(() => {
    if (tabParam) setActiveTab(tabParam);
  }, [tabParam]);
  
  const [selectedSites, setSelectedSites] = useState<Set<string>>(new Set());
  const [customUrl, setCustomUrl] = useState('');
  const [maxPages, setMaxPages] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMake, setFilterMake] = useState<string>('all');
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [minQualityScore, setMinQualityScore] = useState(50);
  const [selectedComparables, setSelectedComparables] = useState<string[]>([]);
  const [aiDeepScan, setAiDeepScan] = useState(false);
  const [selectedComparable, setSelectedComparable] = useState<ScrapedComparable | null>(null);
  const { canPerformDestructiveActions } = useRolePermissions();

  // Advanced filter & sort state for browse tab
  type ComparableSortOption = 'recent' | 'price-high' | 'price-low' | 'year-new' | 'year-old' | 'mileage-high' | 'mileage-low' | 'quality-high' | 'quality-low' | 'name-az' | 'name-za';
  const [filterSource, setFilterSource] = useState<string>('all');
  const [filterModel, setFilterModel] = useState<string>('all');
  const [filterEuro, setFilterEuro] = useState<string>('all');
  const [yearRange, setYearRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [mileageRange, setMileageRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [priceRange, setPriceRange] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [qualityRange, setQualityRange] = useState<[number, number]>([0, 100]);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [sortOption, setSortOption] = useState<ComparableSortOption>('recent');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 15;

  // Fetch true total count (no limit)
  const { data: totalRecordCount } = useQuery({
    queryKey: ['scraped-comparables-count'],
    queryFn: async () => {
      const { count, error } = await supabase
        .from('scraped_comparables')
        .select('*', { count: 'exact', head: true });
      if (error) throw error;
      return count || 0;
    },
  });

  // Fetch comparables with batch fetching to bypass 1000 row limit
  const { data: comparables, isLoading: loadingComparables } = useQuery({
    queryKey: ['scraped-comparables', searchTerm, filterMake],
    queryFn: async () => {
      const allRows: ScrapedComparable[] = [];
      let from = 0;
      const batchSize = 1000;
      while (true) {
        let query = supabase
          .from('scraped_comparables')
          .select('*')
          .order('scraped_at', { ascending: false })
          .range(from, from + batchSize - 1);

        if (searchTerm) {
          query = query.or(`title.ilike.%${searchTerm}%,make.ilike.%${searchTerm}%,model.ilike.%${searchTerm}%`);
        }
        if (filterMake && filterMake !== 'all') {
          query = query.eq('make', filterMake);
        }

        const { data, error } = await query;
        if (error) throw error;
        if (!data || data.length === 0) break;
        allRows.push(...(data as ScrapedComparable[]));
        if (data.length < batchSize) break;
        from += batchSize;
      }
      return allRows;
    },
  });

  // Fetch scrape jobs
  const { data: scrapeJobs, isLoading: loadingJobs } = useQuery({
    queryKey: ['scrape-jobs'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scrape_jobs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw error;
      return data as ScrapeJob[];
    },
    refetchInterval: 5000, // Poll for updates
  });

  // Get unique makes for filter
  const uniqueMakes = [...new Set(comparables?.map(c => c.make).filter(Boolean) || [])].sort();

  // Derived filter options
  const uniqueModels = useMemo(() =>
    [...new Set(comparables?.filter(c => filterMake === 'all' || c.make === filterMake)
      .map(c => c.model).filter(Boolean) || [])].sort() as string[],
    [comparables, filterMake]
  );

  const uniqueSources = useMemo(() =>
    [...new Set(comparables?.map(c => c.source_site).filter(Boolean) || [])].sort() as string[],
    [comparables]
  );

  const uniqueEuroNorms = useMemo(() =>
    [...new Set(comparables?.map(c => c.euro_norm).filter(Boolean) || [])].sort() as string[],
    [comparables]
  );

  // Filter comparables client-side
  const filteredComparables = useMemo(() => {
    return (comparables || []).filter(comp => {
      if (filterMake !== 'all' && comp.make !== filterMake) return false;
      if (filterModel !== 'all' && comp.model !== filterModel) return false;
      if (filterSource !== 'all' && comp.source_site !== filterSource) return false;
      if (filterEuro !== 'all' && comp.euro_norm !== filterEuro) return false;
      if (yearRange.min && (comp.year || 0) < parseInt(yearRange.min)) return false;
      if (yearRange.max && (comp.year || 0) > parseInt(yearRange.max)) return false;
      if (mileageRange.min && (comp.mileage || 0) < parseInt(mileageRange.min)) return false;
      if (mileageRange.max && (comp.mileage || 0) > parseInt(mileageRange.max)) return false;
      if (priceRange.min && (comp.price_eur || comp.asking_price || 0) < parseInt(priceRange.min)) return false;
      if (priceRange.max && (comp.price_eur || comp.asking_price || 0) > parseInt(priceRange.max)) return false;
      if (comp.data_quality_score != null) {
        if (comp.data_quality_score < qualityRange[0] || comp.data_quality_score > qualityRange[1]) return false;
      }
      return true;
    });
  }, [comparables, filterMake, filterModel, filterSource, filterEuro, yearRange, mileageRange, priceRange, qualityRange]);

  // Sort filtered results
  const sortedComparables = useMemo(() => {
    const sorted = [...filteredComparables];
    switch (sortOption) {
      case 'recent': sorted.sort((a, b) => new Date(b.scraped_at).getTime() - new Date(a.scraped_at).getTime()); break;
      case 'price-high': sorted.sort((a, b) => (b.price_eur || b.asking_price || 0) - (a.price_eur || a.asking_price || 0)); break;
      case 'price-low': sorted.sort((a, b) => (a.price_eur || a.asking_price || 0) - (b.price_eur || b.asking_price || 0)); break;
      case 'year-new': sorted.sort((a, b) => (b.year || 0) - (a.year || 0)); break;
      case 'year-old': sorted.sort((a, b) => (a.year || 0) - (b.year || 0)); break;
      case 'mileage-high': sorted.sort((a, b) => (b.mileage || 0) - (a.mileage || 0)); break;
      case 'mileage-low': sorted.sort((a, b) => (a.mileage || 0) - (b.mileage || 0)); break;
      case 'quality-high': sorted.sort((a, b) => (b.data_quality_score || 0) - (a.data_quality_score || 0)); break;
      case 'quality-low': sorted.sort((a, b) => (a.data_quality_score || 0) - (b.data_quality_score || 0)); break;
      case 'name-az': sorted.sort((a, b) => `${a.make} ${a.model}`.localeCompare(`${b.make} ${b.model}`)); break;
      case 'name-za': sorted.sort((a, b) => `${b.make} ${b.model}`.localeCompare(`${a.make} ${a.model}`)); break;
    }
    return sorted;
  }, [filteredComparables, sortOption]);

  // Active filter count
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filterMake !== 'all') count++;
    if (filterModel !== 'all') count++;
    if (filterSource !== 'all') count++;
    if (filterEuro !== 'all') count++;
    if (yearRange.min || yearRange.max) count++;
    if (mileageRange.min || mileageRange.max) count++;
    if (priceRange.min || priceRange.max) count++;
    if (qualityRange[0] > 0 || qualityRange[1] < 100) count++;
    return count;
  }, [filterMake, filterModel, filterSource, filterEuro, yearRange, mileageRange, priceRange, qualityRange]);

  const clearAllBrowseFilters = () => {
    setSearchTerm('');
    setFilterMake('all');
    setFilterModel('all');
    setFilterSource('all');
    setFilterEuro('all');
    setYearRange({ min: '', max: '' });
    setMileageRange({ min: '', max: '' });
    setPriceRange({ min: '', max: '' });
    setQualityRange([0, 100]);
    setSortOption('recent');
    setCurrentPage(1);
  };

  const handleMakeFilterChange = (value: string) => {
    setFilterMake(value);
    setFilterModel('all');
    setCurrentPage(1);
  };

  const totalPages = Math.ceil(sortedComparables.length / itemsPerPage);
  const paginatedComparables = sortedComparables.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Statistics
  const stats = {
    totalRecords: totalRecordCount || comparables?.length || 0,
    avgPrice: comparables?.reduce((sum, c) => sum + (c.price_eur || 0), 0) / (comparables?.length || 1),
    bySource: comparables?.reduce((acc, c) => {
      acc[c.source_site] = (acc[c.source_site] || 0) + 1;
      return acc;
    }, {} as Record<string, number>) || {},
    avgQualityScore: comparables?.reduce((sum, c) => sum + (c.data_quality_score || 0), 0) / (comparables?.length || 1),
  };

  // Start scrape mutation
  const startScrapeMutation = useMutation({
    mutationFn: async ({ siteId, customUrl, maxPages }: { siteId?: string; customUrl?: string; maxPages: number }) => {
      // Create job record first
      const site = EU_BUS_SITES.find(s => s.id === siteId);
      const { data: job, error: jobError } = await supabase
        .from('scrape_jobs')
        .insert({
          source_site: site?.name || new URL(customUrl || '').hostname,
          source_url: site?.url || customUrl,
          status: 'pending',
        })
        .select()
        .single();

      if (jobError) throw jobError;

      // Call the edge function
      const { data, error } = await supabase.functions.invoke('scrape-bus-listings', {
        body: { siteId, customUrl, maxPages, jobId: job.id },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      toast({
        title: 'Scraping completed',
        description: `Found ${data.itemsFound} listings, saved ${data.itemsSaved} to database.`,
      });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
      queryClient.invalidateQueries({ queryKey: ['scrape-jobs'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Scraping failed',
        description: error.message,
        variant: 'destructive',
      });
      queryClient.invalidateQueries({ queryKey: ['scrape-jobs'] });
    },
  });

  // Cancel scrape job
  const cancelScrapeMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const { error } = await supabase
        .from('scrape_jobs')
        .update({ status: 'cancelled', completed_at: new Date().toISOString() })
        .eq('id', jobId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Scrape cancelled', description: 'The scrape job has been cancelled.' });
      queryClient.invalidateQueries({ queryKey: ['scrape-jobs'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to cancel', description: error.message, variant: 'destructive' });
    },
  });

  // Delete comparable
  const deleteComparableMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('scraped_comparables')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Record deleted' });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
      setSelectedComparables(prev => prev.filter(id => id !== id));
    },
  });

  // Bulk delete selected comparables
  const bulkDeleteComparablesMutation = useMutation({
    mutationFn: async (ids: string[]) => {
      const { error } = await supabase
        .from('scraped_comparables')
        .delete()
        .in('id', ids);
      if (error) throw error;
    },
    onSuccess: (_, ids) => {
      toast({ title: `Deleted ${ids.length} records` });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
      setSelectedComparables([]);
    },
  });

  // Delete all comparables
  const deleteAllComparablesMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from('scraped_comparables')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'All comparables deleted' });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
      setSelectedComparables([]);
    },
  });

  // Selection helpers
  const handleSelectComparable = (id: string, selected: boolean) => {
    setSelectedComparables(prev => 
      selected ? [...prev, id] : prev.filter(i => i !== id)
    );
  };

  const handleSelectAllComparables = (ids: string[]) => {
    setSelectedComparables(ids);
  };

  // Export to training data mutation
  const exportToTrainingMutation = useMutation({
    mutationFn: async (minScore: number) => {
      // Get high-quality comparables that haven't been processed
      const { data: eligibleComparables, error: fetchError } = await supabase
        .from('scraped_comparables')
        .select('*')
        .gte('data_quality_score', minScore)
        .eq('ml_processed', false);

      if (fetchError) throw fetchError;
      if (!eligibleComparables || eligibleComparables.length === 0) {
        throw new Error('No eligible comparables found to export');
      }

      // Transform to training data format
      const trainingRecords = eligibleComparables.map(comp => ({
        data_type: 'comparable',
        make: comp.make,
        model: comp.model,
        year: comp.year,
        mileage: comp.mileage,
        actual_price: comp.price_eur || comp.asking_price,
        source: `Scraped: ${comp.source_site}`,
      }));

      // Insert into training_data
      const { error: insertError } = await supabase
        .from('training_data')
        .insert(trainingRecords);

      if (insertError) throw insertError;

      // Mark comparables as processed
      const ids = eligibleComparables.map(c => c.id);
      const { error: updateError } = await supabase
        .from('scraped_comparables')
        .update({ ml_processed: true })
        .in('id', ids);

      if (updateError) throw updateError;

      return { count: eligibleComparables.length };
    },
    onSuccess: (data) => {
      toast({
        title: 'Export successful',
        description: `Exported ${data.count} records to training data.`,
      });
      setShowExportDialog(false);
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Export failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Reset processed mutation - allows re-exporting
  const resetProcessedMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase
        .from('scraped_comparables')
        .update({ ml_processed: false })
        .eq('ml_processed', true)
        .select('id');

      if (error) throw error;
      return { count: data?.length || 0 };
    },
    onSuccess: (data) => {
      toast({
        title: 'Reset successful',
        description: `${data.count} records are now available for re-export.`,
      });
      setShowResetDialog(false);
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Reset failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Get count of processed records
  const processedCount = comparables?.filter(c => c.ml_processed)?.length || 0;

  // Get count of eligible records for export
  const eligibleForExport = comparables?.filter(
    c => (c.data_quality_score || 0) >= minQualityScore && !c.is_auction
  ).length || 0;

  const handleStartScrape = () => {
    if (selectedSites.size === 0 && !customUrl) {
      toast({
        title: 'Select a site',
        description: 'Please select at least one site or enter a custom URL to scrape.',
        variant: 'destructive',
      });
      return;
    }
    if (customUrl) {
      startScrapeMutation.mutate({ customUrl, maxPages });
    } else {
      // Scrape each selected site sequentially
      const sites = Array.from(selectedSites);
      const scrapeNext = (index: number) => {
        if (index >= sites.length) return;
        startScrapeMutation.mutate(
          { siteId: sites[index], maxPages },
          { onSettled: () => scrapeNext(index + 1) }
        );
      };
      scrapeNext(0);
    }
  };

  const toggleSite = (siteId: string) => {
    setSelectedSites(prev => {
      const next = new Set(prev);
      if (next.has(siteId)) next.delete(siteId);
      else next.add(siteId);
      return next;
    });
  };

  const toggleAllSites = () => {
    if (selectedSites.size === EU_BUS_SITES.length) {
      setSelectedSites(new Set());
    } else {
      setSelectedSites(new Set(EU_BUS_SITES.map(s => s.id)));
    }
  };

  const formatPrice = (price: number | null, currency: string | null) => {
    if (!price) return '—';
    return new Intl.NumberFormat('en-EU', {
      style: 'currency',
      currency: currency || 'EUR',
      maximumFractionDigits: 0,
    }).format(price);
  };

  const formatNumber = (num: number | null) => {
    if (!num) return '—';
    return new Intl.NumberFormat('en-EU').format(num);
  };

  return (
    <>
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Database className="h-8 w-8 text-primary" />
              Comparables Database
            </h1>
            <p className="text-muted-foreground mt-1">
              Scraped bus listings from EU auction sites for ML training
            </p>
          </div>
          <Badge variant="outline" className="text-sm">
            <Sparkles className="h-3 w-3 mr-1" />
            Powered by Firecrawl
          </Badge>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Total Records</p>
                  <p className="text-2xl font-bold">{formatNumber(stats.totalRecords)}</p>
                </div>
                <Database className="h-8 w-8 text-primary opacity-50" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Avg. Price</p>
                  <p className="text-2xl font-bold">{formatPrice(stats.avgPrice, 'EUR')}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Data Sources</p>
                  <p className="text-2xl font-bold">{Object.keys(stats.bySource).length}</p>
                </div>
                <Globe className="h-8 w-8 text-blue-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Avg. Quality Score</p>
                  <p className="text-2xl font-bold">{stats.avgQualityScore.toFixed(0)}%</p>
                </div>
                <BarChart3 className="h-8 w-8 text-purple-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Schedule Settings & Deduplication Panels */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ScheduleSettingsPanel isAdmin={isAdmin} />
          <DeduplicationPanel isAdmin={isAdmin} />
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList>
            <TabsTrigger value="browse" className="gap-2">
              <Database className="h-4 w-4" />
              Browse
            </TabsTrigger>
            <TabsTrigger value="scrape" className="gap-2">
              <Globe className="h-4 w-4" />
              Scraper
            </TabsTrigger>
            <TabsTrigger value="jobs" className="gap-2">
              <Clock className="h-4 w-4" />
              History
            </TabsTrigger>
          </TabsList>

          {/* Browse Tab */}
          <TabsContent value="browse" className="space-y-4">
            <Card>
              <CardHeader className="space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <CardTitle>Scraped Comparables</CardTitle>
                    <CardDescription>
                      {sortedComparables.length} records matching filters
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isAdmin && (
                      <>
                        <Button 
                          onClick={() => setShowExportDialog(true)}
                          variant="outline"
                          size="sm"
                          className="gap-2"
                          disabled={eligibleForExport === 0}
                        >
                          <Brain className="h-4 w-4" />
                          Export to Training
                          {eligibleForExport > 0 && (
                            <Badge variant="secondary" className="ml-1">{eligibleForExport}</Badge>
                          )}
                        </Button>
                        <Button
                          onClick={() => setShowResetDialog(true)}
                          variant="ghost"
                          size="sm"
                          className="gap-2"
                          disabled={processedCount === 0}
                        >
                          <RotateCcw className="h-4 w-4" />
                          Reset Processed
                          {processedCount > 0 && (
                            <Badge variant="outline" className="ml-1">{processedCount}</Badge>
                          )}
                        </Button>
                      </>
                    )}
                    {canPerformDestructiveActions && (
                      <BulkDeleteControls
                        selectedIds={selectedComparables}
                        totalCount={comparables?.length || 0}
                        itemType="comparables"
                        onDeleteSelected={async () => {
                          await bulkDeleteComparablesMutation.mutateAsync(selectedComparables);
                        }}
                        onDeleteAll={async () => {
                          await deleteAllComparablesMutation.mutateAsync();
                        }}
                        onClearSelection={() => setSelectedComparables([])}
                      />
                    )}
                  </div>
                </div>

                {/* Search, Sort & Filter Controls */}
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search by make, model, title..."
                      className="pl-9 w-64"
                      value={searchTerm}
                      onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                    />
                    {searchTerm && (
                      <button onClick={() => { setSearchTerm(''); setCurrentPage(1); }} className="absolute right-3 top-1/2 -translate-y-1/2">
                        <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                      </button>
                    )}
                  </div>

                  <Select value={filterSource} onValueChange={(v) => { setFilterSource(v); setCurrentPage(1); }}>
                    <SelectTrigger className="w-40">
                      <Filter className="w-4 h-4 mr-2" />
                      <SelectValue placeholder="Source" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Sources</SelectItem>
                      {uniqueSources.map(src => (
                        <SelectItem key={src} value={src}>{src}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select value={sortOption} onValueChange={(v) => { setSortOption(v as typeof sortOption); setCurrentPage(1); }}>
                    <SelectTrigger className="w-48">
                      <ArrowUpDown className="w-4 h-4 mr-2" />
                      <SelectValue placeholder="Sort by" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="recent">Recently Scraped</SelectItem>
                      <SelectItem value="price-high">Price: High → Low</SelectItem>
                      <SelectItem value="price-low">Price: Low → High</SelectItem>
                      <SelectItem value="year-new">Year: Newest First</SelectItem>
                      <SelectItem value="year-old">Year: Oldest First</SelectItem>
                      <SelectItem value="mileage-high">Mileage: High → Low</SelectItem>
                      <SelectItem value="mileage-low">Mileage: Low → High</SelectItem>
                      <SelectItem value="quality-high">Quality: Best First</SelectItem>
                      <SelectItem value="quality-low">Quality: Worst First</SelectItem>
                      <SelectItem value="name-az">Name: A → Z</SelectItem>
                      <SelectItem value="name-za">Name: Z → A</SelectItem>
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

                  {(activeFilterCount > 0 || searchTerm) && (
                    <Button variant="ghost" size="sm" onClick={clearAllBrowseFilters}>
                      <X className="w-4 h-4 mr-1" />
                      Clear all
                    </Button>
                  )}
                </div>

                {/* Advanced Filters Panel */}
                <Collapsible open={showAdvancedFilters} onOpenChange={setShowAdvancedFilters}>
                  <CollapsibleContent className="pt-2">
                    <div className="p-4 rounded-lg border bg-muted/30 space-y-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Make</Label>
                          <Select value={filterMake} onValueChange={handleMakeFilterChange}>
                            <SelectTrigger className="h-9">
                              <SelectValue placeholder="All Makes" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">All Makes</SelectItem>
                              {uniqueMakes.map(make => (
                                <SelectItem key={make} value={make!}>{make}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Model</Label>
                          <Select value={filterModel} onValueChange={(v) => { setFilterModel(v); setCurrentPage(1); }}>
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
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Euro Norm</Label>
                          <Select value={filterEuro} onValueChange={(v) => { setFilterEuro(v); setCurrentPage(1); }}>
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
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">
                            Quality: {qualityRange[0]}% – {qualityRange[1]}%
                          </Label>
                          <Slider
                            value={qualityRange}
                            onValueChange={(v) => { setQualityRange(v as [number, number]); setCurrentPage(1); }}
                            min={0}
                            max={100}
                            step={5}
                            className="mt-2"
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Year From</Label>
                          <Input type="number" placeholder="Min" value={yearRange.min} onChange={(e) => { setYearRange(prev => ({ ...prev, min: e.target.value })); setCurrentPage(1); }} className="h-9" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Year To</Label>
                          <Input type="number" placeholder="Max" value={yearRange.max} onChange={(e) => { setYearRange(prev => ({ ...prev, max: e.target.value })); setCurrentPage(1); }} className="h-9" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Mileage Min</Label>
                          <Input type="number" placeholder="0" value={mileageRange.min} onChange={(e) => { setMileageRange(prev => ({ ...prev, min: e.target.value })); setCurrentPage(1); }} className="h-9" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Mileage Max</Label>
                          <Input type="number" placeholder="∞" value={mileageRange.max} onChange={(e) => { setMileageRange(prev => ({ ...prev, max: e.target.value })); setCurrentPage(1); }} className="h-9" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Price Min (€)</Label>
                          <Input type="number" placeholder="0" value={priceRange.min} onChange={(e) => { setPriceRange(prev => ({ ...prev, min: e.target.value })); setCurrentPage(1); }} className="h-9" />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs font-medium text-muted-foreground">Price Max (€)</Label>
                          <Input type="number" placeholder="∞" value={priceRange.max} onChange={(e) => { setPriceRange(prev => ({ ...prev, max: e.target.value })); setCurrentPage(1); }} className="h-9" />
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t">
                        <span className="text-sm text-muted-foreground">
                          Showing {sortedComparables.length} of {comparables?.length || 0} records
                        </span>
                        {activeFilterCount > 0 && (
                          <Button variant="ghost" size="sm" onClick={clearAllBrowseFilters}>
                            <X className="w-4 h-4 mr-1" />
                            Clear all filters
                          </Button>
                        )}
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </CardHeader>

              <CardContent>
                {loadingComparables ? (
                  <div className="space-y-2">
                    {[...Array(5)].map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : sortedComparables.length > 0 ? (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/50">
                          {canPerformDestructiveActions && (
                            <TableHead className="w-10">
                              <SelectAllCheckbox
                                allIds={paginatedComparables.map(c => c.id)}
                                selectedIds={selectedComparables}
                                onSelectAll={handleSelectAllComparables}
                                onClearAll={() => setSelectedComparables([])}
                              />
                            </TableHead>
                          )}
                          <TableHead>Vehicle</TableHead>
                          <TableHead>Year</TableHead>
                          <TableHead>Mileage</TableHead>
                          <TableHead>Euro</TableHead>
                          <TableHead>Price</TableHead>
                          <TableHead>Source</TableHead>
                          <TableHead>Quality</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedComparables.map((comp) => (
                          <TableRow key={comp.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedComparable(comp)}>
                            {canPerformDestructiveActions && (
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <SelectCheckbox
                                  id={comp.id}
                                  selected={selectedComparables.includes(comp.id)}
                                  onSelect={handleSelectComparable}
                                />
                              </TableCell>
                            )}
                            <TableCell>
                              <div className="flex items-center gap-3">
                                {comp.image_url ? (
                                  <img src={comp.image_url} alt="" className="w-10 h-10 rounded-lg object-cover flex-shrink-0" />
                                ) : (
                                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                                    <Database className="w-5 h-5 text-muted-foreground" />
                                  </div>
                                )}
                                <div>
                                  <p className="font-medium">{comp.make} {comp.model}</p>
                                  <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                                    {comp.title}
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                            <TableCell>{comp.year || '—'}</TableCell>
                            <TableCell>{comp.mileage ? `${formatNumber(comp.mileage)} km` : '—'}</TableCell>
                            <TableCell>
                              {comp.euro_norm && (
                                <Badge variant="outline" className="text-xs">{comp.euro_norm}</Badge>
                              )}
                            </TableCell>
                            <TableCell className="font-medium">
                              {formatPrice(comp.price_eur || comp.asking_price, comp.currency)}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-1">
                                <span className="text-xs">{comp.source_site}</span>
                                {comp.source_url && (
                                  <a href={comp.source_url} target="_blank" rel="noopener noreferrer">
                                    <ExternalLink className="h-3 w-3 text-muted-foreground hover:text-primary" />
                                  </a>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Progress value={comp.data_quality_score || 0} className="w-16 h-2" />
                                <span className="text-xs text-muted-foreground">{comp.data_quality_score}%</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right">
                              {canPerformDestructiveActions && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => deleteComparableMutation.mutate(comp.id)}
                                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className="flex items-center justify-between px-4 py-3 border-t">
                        <span className="text-sm text-muted-foreground">
                          Showing {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, sortedComparables.length)} of {sortedComparables.length} records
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
                            {Array.from({ length: totalPages }, (_, i) => i + 1)
                              .filter(page => page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1)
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
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            disabled={currentPage >= totalPages}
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
                    <Database className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No comparables found</p>
                    <p className="text-sm">
                      {searchTerm || activeFilterCount > 0
                        ? 'Try adjusting your filters'
                        : 'Start by scraping some sites!'}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Scrape Tab */}
          <TabsContent value="scrape" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  Site Scraper
                </CardTitle>
                <CardDescription>
                  Scrape closed/sold bus listings from EU auction and marketplace sites for pricing data.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Site checkbox list */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Select Sites</label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {selectedSites.size} of {EU_BUS_SITES.length} selected
                      </span>
                      <Button variant="ghost" size="sm" onClick={toggleAllSites} className="h-7 text-xs">
                        {selectedSites.size === EU_BUS_SITES.length ? 'Deselect All' : 'Select All'}
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5 rounded-lg border p-3 max-h-[280px] overflow-y-auto">
                    {EU_BUS_SITES.map(site => {
                      const domain = new URL(site.url).hostname;
                      const checked = selectedSites.has(site.id);
                      return (
                        <label
                          key={site.id}
                          className={`flex items-center gap-2.5 rounded-md px-3 py-2 cursor-pointer transition-colors hover:bg-muted/60 ${checked ? 'bg-muted' : ''}`}
                        >
                          <Checkbox
                            checked={checked}
                            onCheckedChange={() => toggleSite(site.id)}
                          />
                          <img
                            src={`https://www.google.com/s2/favicons?domain=${domain}&sz=16`}
                            alt=""
                            className="h-4 w-4 shrink-0"
                            onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                          />
                          <span className="text-sm truncate">{site.name}</span>
                          {'label' in site && (site as any).label && (
                            <Badge variant="secondary" className="text-[10px] shrink-0">{(site as any).label}</Badge>
                          )}
                          <Badge variant="outline" className="text-[10px] ml-auto shrink-0">{site.region}</Badge>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* Custom URL fallback */}
                <div className="space-y-2">
                  <label className="text-sm font-medium">Or Custom URL</label>
                  <Input
                    placeholder="https://example.com/buses"
                    value={customUrl}
                    onChange={(e) => setCustomUrl(e.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-end gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Pages per Site</label>
                    <Select value={maxPages.toString()} onValueChange={(v) => setMaxPages(parseInt(v))}>
                      <SelectTrigger className="w-[220px]">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="5">5 pages</SelectItem>
                        <SelectItem value="10">10 pages</SelectItem>
                        <SelectItem value="20">20 pages</SelectItem>
                        <SelectItem value="50">50 pages</SelectItem>
                        <SelectItem value="100">100 pages</SelectItem>
                        <SelectItem value="200">200 pages</SelectItem>
                        <SelectItem value="0">Unlimited (all pages)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* AI Options */}
                  <div className="flex items-center space-x-2 pb-1">
                    <Checkbox
                      id="ai-deep-scan"
                      checked={aiDeepScan}
                      onCheckedChange={(checked) => setAiDeepScan(checked === true)}
                    />
                    <label htmlFor="ai-deep-scan" className="flex items-center gap-1.5 text-sm font-medium cursor-pointer">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      Smart Extraction
                    </label>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={handleStartScrape}
                    disabled={startScrapeMutation.isPending || (selectedSites.size === 0 && !customUrl)}
                  >
                    {startScrapeMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Scraping...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Scrape Selected ({selectedSites.size || (customUrl ? 1 : 0)})
                      </>
                    )}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Authenticated Scraping Suggestion */}
            <Card className="border-dashed border-primary/30 bg-primary/5">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <div className="p-2 rounded-full bg-primary/10">
                    <Globe className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 space-y-2">
                    <h4 className="text-sm font-semibold">Sign in for deeper access</h4>
                    <p className="text-xs text-muted-foreground">
                      Some sites restrict sold/closed listings to logged-in users. Providing your personal credentials 
                      enables the scraper to access detailed pricing, VINs, and full auction history.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { site: 'Ritchie Bros', hint: 'Sold prices & buyer data', configured: true },
                        { site: 'Fleequid', hint: 'Full auction archive', configured: false },
                        { site: 'Troostwijk', hint: 'Closed lot details', configured: false },
                        { site: 'BPI Auctions', hint: 'Historical pricing', configured: false },
                      ].map(s => (
                        <Badge 
                          key={s.site} 
                          variant={s.configured ? 'default' : 'outline'} 
                          className="text-xs cursor-default gap-1"
                        >
                          {s.configured ? <CheckCircle2 className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                          {s.site}
                          {s.configured && <span className="text-[10px] opacity-70">✓ configured</span>}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-[10px] text-muted-foreground italic">
                      Credentials are stored encrypted and only used for automated scraping. Contact admin to configure.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Live Progress Tracker */}
            {(() => {
              const activeJob = scrapeJobs?.find(j => j.status === 'pending' || j.status === 'running');
              const lastJob = scrapeJobs?.[0];
              const recentJob = lastJob && (lastJob.status === 'completed' || lastJob.status === 'failed') && 
                (Date.now() - new Date(lastJob.completed_at || lastJob.created_at).getTime()) < 60000
                ? lastJob : null;
              const jobToShow = activeJob || recentJob;
              return jobToShow ? (
                <ScrapeProgressTracker 
                  activeJob={jobToShow} 
                  maxPages={maxPages} 
                  onCancel={(id) => cancelScrapeMutation.mutate(id)}
                  isCancelling={cancelScrapeMutation.isPending}
                  onChangeMaxPages={(pages) => setMaxPages(pages)}
                />
              ) : null;
            })()}

          </TabsContent>

          {/* Jobs History Tab */}
          <TabsContent value="jobs" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Scrape History
                </CardTitle>
                <CardDescription>Recent scraping jobs and their status</CardDescription>
              </CardHeader>
              <CardContent>
                {loadingJobs ? (
                  <div className="space-y-2">
                    {[...Array(3)].map((_, i) => (
                      <Skeleton key={i} className="h-16 w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {scrapeJobs?.map(job => (
                      <div 
                        key={job.id} 
                        className="flex items-center justify-between p-4 border rounded-lg"
                      >
                        <div className="flex items-center gap-4">
                          {job.status === 'completed' && (
                            <CheckCircle2 className="h-5 w-5 text-green-500" />
                          )}
                          {job.status === 'failed' && (
                            <XCircle className="h-5 w-5 text-destructive" />
                          )}
                          {job.status === 'running' && (
                            <Loader2 className="h-5 w-5 text-primary animate-spin" />
                          )}
                          {job.status === 'pending' && (
                            <Clock className="h-5 w-5 text-muted-foreground" />
                          )}
                          <div>
                            <p className="font-medium">{job.source_site}</p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(job.created_at).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          {job.status === 'completed' && (
                            <div className="text-right">
                              <p className="text-sm">
                                {job.pages_scraped} pages → {job.items_found} found → {job.items_saved} saved
                              </p>
                            </div>
                          )}
                          {job.status === 'running' && job.pages_scraped && (
                            <p className="text-sm text-muted-foreground">
                              {job.pages_scraped} pages scraped...
                            </p>
                          )}
                          {job.status === 'failed' && (
                            <p className="text-sm text-destructive">{job.error_message}</p>
                          )}
                          <Badge variant={
                            job.status === 'completed' ? 'default' :
                            job.status === 'failed' ? 'destructive' :
                            job.status === 'running' ? 'secondary' : 'outline'
                          }>
                            {job.status}
                          </Badge>
                        </div>
                      </div>
                    ))}
                    {scrapeJobs?.length === 0 && (
                      <p className="text-center py-8 text-muted-foreground">
                        No scrape jobs yet. Start by scraping a site!
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Export to Training Data Dialog */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              Export to Training Data
            </DialogTitle>
            <DialogDescription>
              Convert high-quality scraped comparables into training data for ML model retraining.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Minimum Quality Score</label>
              <Select 
                value={minQualityScore.toString()} 
                onValueChange={(v) => setMinQualityScore(parseInt(v))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="35">35% (All scraped)</SelectItem>
                  <SelectItem value="50">50% (Medium quality)</SelectItem>
                  <SelectItem value="65">65% (High quality)</SelectItem>
                  <SelectItem value="80">80% (Premium quality)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-lg border p-4 bg-muted/50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Records to Export</span>
                <Badge variant="default">{eligibleForExport}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {eligibleForExport > 0 
                  ? `${eligibleForExport} records with quality score ≥ ${minQualityScore}% will be added to training data.`
                  : 'No records meet the minimum quality threshold.'}
              </p>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs text-amber-800">
                <strong>Note:</strong> Exported records will be marked as processed and won't appear in future exports.
                Training data is used to improve ML model pricing accuracy.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExportDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => exportToTrainingMutation.mutate(minQualityScore)}
              disabled={exportToTrainingMutation.isPending || eligibleForExport === 0}
            >
              {exportToTrainingMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Export {eligibleForExport} Records
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Processed Dialog */}
      <Dialog open={showResetDialog} onOpenChange={setShowResetDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-primary" />
              Reset Processed Records
            </DialogTitle>
            <DialogDescription>
              Mark previously exported records as unprocessed to allow re-exporting for ML retraining.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="rounded-lg border p-4 bg-muted/50">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Records to Reset</span>
                <Badge variant="default">{processedCount}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                {processedCount > 0 
                  ? `${processedCount} previously exported records will be available for re-export.`
                  : 'No processed records found.'}
              </p>
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
              <p className="text-xs text-amber-800">
                <strong>Note:</strong> This will allow you to re-export all previously processed records.
                Use this when you need to retrain the ML model with updated data.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowResetDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => resetProcessedMutation.mutate()}
              disabled={resetProcessedMutation.isPending || processedCount === 0}
            >
              {resetProcessedMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Resetting...
                </>
              ) : (
                <>
                  <RotateCcw className="h-4 w-4 mr-2" />
                  Reset {processedCount} Records
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Comparable Detail Dialog */}
      <Dialog open={!!selectedComparable} onOpenChange={(open) => !open && setSelectedComparable(null)}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          {selectedComparable && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-3">
                  {selectedComparable.image_url && (
                    <img src={selectedComparable.image_url} alt="" className="w-12 h-12 rounded-lg object-cover" />
                  )}
                  {selectedComparable.make} {selectedComparable.model}
                </DialogTitle>
                <DialogDescription>{selectedComparable.title}</DialogDescription>
              </DialogHeader>

              {/* Hero Image */}
              {selectedComparable.image_url && (
                <div className="rounded-lg overflow-hidden border">
                  <img src={selectedComparable.image_url} alt={`${selectedComparable.make} ${selectedComparable.model}`} className="w-full h-48 object-cover" />
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-3">
                  <div>
                    <span className="text-xs text-muted-foreground">Year</span>
                    <p className="font-medium">{selectedComparable.year || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Mileage</span>
                    <p className="font-medium">{selectedComparable.mileage ? `${formatNumber(selectedComparable.mileage)} km` : '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Euro Norm</span>
                    <p className="font-medium">{selectedComparable.euro_norm || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Price</span>
                    <p className="font-mono font-bold text-primary">{formatPrice(selectedComparable.price_eur || selectedComparable.asking_price, selectedComparable.currency)}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Source</span>
                    <p className="font-medium">{selectedComparable.source_site}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  <div>
                    <span className="text-xs text-muted-foreground">Fuel Type</span>
                    <p className="font-medium">{selectedComparable.fuel_type || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Transmission</span>
                    <p className="font-medium">{selectedComparable.transmission || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Engine Power</span>
                    <p className="font-medium">{selectedComparable.engine_power_kw ? `${selectedComparable.engine_power_kw} kW` : '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Seats</span>
                    <p className="font-medium">{selectedComparable.seating_capacity || '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Height</span>
                    <p className="font-medium">{selectedComparable.height_meters ? `${selectedComparable.height_meters}m` : '—'}</p>
                  </div>
                  <div>
                    <span className="text-xs text-muted-foreground">Country / Region</span>
                    <p className="font-medium">{[selectedComparable.country, selectedComparable.region].filter(Boolean).join(', ') || '—'}</p>
                  </div>
                </div>
              </div>

              {selectedComparable.condition_description && (
                <div>
                  <span className="text-xs text-muted-foreground">Condition</span>
                  <p className="text-sm mt-1">{selectedComparable.condition_description}</p>
                </div>
              )}

              <div className="flex items-center justify-between pt-2 border-t">
                <div className="flex items-center gap-2">
                  <Badge variant={selectedComparable.is_auction ? 'default' : 'outline'}>
                    {selectedComparable.is_auction ? 'Auction' : 'Listing'}
                  </Badge>
                  <span className="text-xs text-muted-foreground">
                    Scraped {new Date(selectedComparable.scraped_at).toLocaleDateString('en-GB')}
                  </span>
                </div>
                {selectedComparable.source_url && (
                  <a href={selectedComparable.source_url} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm" className="gap-1">
                      <ExternalLink className="w-3 h-3" />
                      View Original
                    </Button>
                  </a>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

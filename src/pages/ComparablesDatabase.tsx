import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  RotateCcw
} from 'lucide-react';

// EU-focused bus auction sites
const EU_BUS_SITES = [
  { id: 'fleequid', name: 'Fleequid', url: 'https://fleequid.com/en', region: 'EU' },
  { id: 'truckscout24', name: 'TruckScout24', url: 'https://www.truckscout24.com/buses/used', region: 'EU' },
  { id: 'autoline', name: 'Autoline', url: 'https://autoline.info/-/buses--c65', region: 'EU' },
  { id: 'bpi_auctions', name: 'BPI Auctions', url: 'https://www.bpiauctions.com/auctions/buy-cars-commercial-vehicles/buses-coaches/', region: 'UK' },
  { id: 'troostwijk', name: 'Troostwijk', url: 'https://www.troostwijkauctions.com', region: 'EU' },
  { id: 'euro_auctions', name: 'Euro Auctions', url: 'https://www.euroauctions.com/en/equipment-search/commercial-vehicles/buses', region: 'EU' },
  { id: 'tradus', name: 'Tradus', url: 'https://www.tradus.com/en/buses', region: 'EU' },
  { id: 'belgian_bus_sales', name: 'Belgian Bus Sales', url: 'https://www.belgianbussales.com/en/vehicles', region: 'BE' },
  { id: 'rbauction', name: 'Ritchie Bros (RB Auction)', url: 'https://www.rbauction.eu/search?categories=buses&rbaLocationLevelOne=EUR', region: 'EU' },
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
  
  const [selectedSite, setSelectedSite] = useState<string>('');
  const [customUrl, setCustomUrl] = useState('');
  const [maxPages, setMaxPages] = useState(10);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMake, setFilterMake] = useState<string>('all');
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [minQualityScore, setMinQualityScore] = useState(50);
  const [selectedComparables, setSelectedComparables] = useState<string[]>([]);
  const [aiDeepScan, setAiDeepScan] = useState(false);
  const { canPerformDestructiveActions } = useRolePermissions();

  // Fetch comparables
  const { data: comparables, isLoading: loadingComparables } = useQuery({
    queryKey: ['scraped-comparables', searchTerm, filterMake],
    queryFn: async () => {
      let query = supabase
        .from('scraped_comparables')
        .select('*')
        .order('scraped_at', { ascending: false })
        .limit(500);

      if (searchTerm) {
        query = query.or(`title.ilike.%${searchTerm}%,make.ilike.%${searchTerm}%,model.ilike.%${searchTerm}%`);
      }
      if (filterMake && filterMake !== 'all') {
        query = query.eq('make', filterMake);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as ScrapedComparable[];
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

  // Statistics
  const stats = {
    totalRecords: comparables?.length || 0,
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
    if (!selectedSite && !customUrl) {
      toast({
        title: 'Select a site',
        description: 'Please select a site or enter a custom URL to scrape.',
        variant: 'destructive',
      });
      return;
    }
    startScrapeMutation.mutate({
      siteId: selectedSite || undefined,
      customUrl: customUrl || undefined,
      maxPages,
    });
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
            <TabsTrigger value="browse">Browse Data</TabsTrigger>
            <TabsTrigger value="scrape">Site Scraper</TabsTrigger>
            <TabsTrigger value="jobs">Scrape History</TabsTrigger>
          </TabsList>

          {/* Browse Tab */}
          <TabsContent value="browse" className="space-y-4">
            <Card>
              <CardHeader className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>Scraped Comparables</CardTitle>
                    <CardDescription>Bus listings scraped from EU auction and marketplace sites</CardDescription>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search..."
                      className="pl-8 w-[200px]"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <Select value={filterMake} onValueChange={setFilterMake}>
                    <SelectTrigger className="w-[150px]">
                      <SelectValue placeholder="Filter by make" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Makes</SelectItem>
                      {uniqueMakes.map(make => (
                        <SelectItem key={make} value={make!}>{make}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {isAdmin && (
                    <>
                      <Button 
                        onClick={() => setShowExportDialog(true)}
                        variant="outline"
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
              </CardHeader>
              <CardContent>
                {loadingComparables ? (
                  <div className="space-y-2">
                    {[...Array(5)].map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-md border">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          {canPerformDestructiveActions && (
                            <TableHead className="w-10">
                              <SelectAllCheckbox
                                allIds={comparables?.slice(0, 100).map(c => c.id) || []}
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
                        {comparables?.slice(0, 100).map((comp) => (
                          <TableRow key={comp.id}>
                            {canPerformDestructiveActions && (
                              <TableCell>
                                <SelectCheckbox
                                  id={comp.id}
                                  selected={selectedComparables.includes(comp.id)}
                                  onSelect={handleSelectComparable}
                                />
                              </TableCell>
                            )}
                            <TableCell>
                              <div>
                                <p className="font-medium">{comp.make} {comp.model}</p>
                                <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                                  {comp.title}
                                </p>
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
                        {comparables?.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={canPerformDestructiveActions ? 9 : 8} className="text-center py-8 text-muted-foreground">
                              No comparables found. Start by scraping some sites!
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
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
                  Scrape bus listings from EU auction and marketplace sites. Limited to 100 pages per run.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Select Site</label>
                    <Select value={selectedSite} onValueChange={setSelectedSite}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a pre-configured site" />
                      </SelectTrigger>
                      <SelectContent>
                        {EU_BUS_SITES.map(site => (
                          <SelectItem key={site.id} value={site.id}>
                            {site.name} ({site.region})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Or Custom URL</label>
                    <Input
                      placeholder="https://example.com/buses"
                      value={customUrl}
                      onChange={(e) => setCustomUrl(e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium">Max Pages to Scrape</label>
                  <Select value={maxPages.toString()} onValueChange={(v) => setMaxPages(parseInt(v))}>
                    <SelectTrigger className="w-[200px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">5 pages</SelectItem>
                      <SelectItem value="10">10 pages</SelectItem>
                      <SelectItem value="25">25 pages</SelectItem>
                      <SelectItem value="50">50 pages</SelectItem>
                      <SelectItem value="100">100 pages (max)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* AI Options */}
                <div className="flex flex-col gap-3 p-4 rounded-lg border bg-muted/30">
                  <div className="flex items-center space-x-2">
                    <Checkbox
                      id="ai-deep-scan"
                      checked={aiDeepScan}
                      onCheckedChange={(checked) => setAiDeepScan(checked === true)}
                    />
                    <div className="grid gap-0.5 leading-none">
                      <label htmlFor="ai-deep-scan" className="flex items-center gap-1.5 text-sm font-medium cursor-pointer">
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        Smart Extraction (AI-Powered)
                      </label>
                      <p className="text-xs text-muted-foreground">
                        Uses AI to deeply scan each listing for missing attributes. Recommended for new or unfamiliar sites.
                      </p>
                    </div>
                  </div>
                </div>

                <Button 
                  onClick={handleStartScrape}
                  disabled={startScrapeMutation.isPending || (!selectedSite && !customUrl)}
                  className="w-full md:w-auto"
                >
                  {startScrapeMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Scraping...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Start Scraping
                    </>
                  )}
                </Button>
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
                />
              ) : null;
            })()}

            {/* Available Sites */}
            <Card>
              <CardHeader>
                <CardTitle>Available Sites</CardTitle>
                <CardDescription>Pre-configured EU bus auction and marketplace sites</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {EU_BUS_SITES.map(site => (
                    <Card key={site.id} className="cursor-pointer hover:border-primary transition-colors" onClick={() => setSelectedSite(site.id)}>
                      <CardContent className="pt-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="font-medium">{site.name}</p>
                            <Badge variant="outline" className="text-xs mt-1">{site.region}</Badge>
                          </div>
                          <a 
                            href={site.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <ExternalLink className="h-4 w-4 text-muted-foreground hover:text-primary" />
                          </a>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
                
                {/* AI Site Discovery */}
                <div className="mt-4 p-4 border border-dashed rounded-lg flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium flex items-center gap-1.5">
                      <Brain className="h-4 w-4 text-primary" />
                      Discover New Bus Sites
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Use AI to find and suggest additional bus listing sites to add as scrapers
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => {
                      toast({
                        title: 'Coming soon',
                        description: 'AI-powered site discovery will be available in a future update.',
                      });
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Discover Sites
                  </Button>
                </div>
              </CardContent>
            </Card>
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
    </>
  );
}

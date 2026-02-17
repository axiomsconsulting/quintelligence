import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { 
  Calendar,
  Clock,
  Play,
  Settings,
  ChevronDown,
  ChevronUp,
  Loader2,
  CheckCircle2,
  Globe,
  ExternalLink,
  Zap
} from 'lucide-react';

// EU-focused bus auction & sales sites
const EU_BUS_SITES = [
  { id: 'fleequid', name: 'Fleequid', region: 'IT/EU', type: 'Auction' },
  { id: 'truckscout24', name: 'TruckScout24', region: 'DE/EU', type: 'Marketplace' },
  { id: 'autoline', name: 'Autoline', region: 'EU', type: 'Marketplace' },
  { id: 'tradus', name: 'Tradus', region: 'EU', type: 'Marketplace' },
  { id: 'bpi_auctions', name: 'BPI Auctions', region: 'UK', type: 'Auction' },
  { id: 'troostwijk', name: 'Troostwijk Auctions', region: 'NL/EU', type: 'Auction' },
  { id: 'euro_auctions', name: 'Euro Auctions', region: 'EU', type: 'Auction' },
  { id: 'belgian_bus_sales', name: 'Belgian Bus Sales', region: 'BE', type: 'Dealer' },
  { id: 'rbauction', name: 'Ritchie Bros (RB Auction)', region: 'EU', type: 'Auction' },
  { id: 'mascus', name: 'Mascus', region: 'EU', type: 'Marketplace' },
  { id: 'bus_trader_uk', name: 'Bus & Coach Buyer', region: 'UK', type: 'Marketplace' },
  { id: 'klein_anzeigen', name: 'Kleinanzeigen (eBay DE)', region: 'DE', type: 'Classifieds' },
  { id: 'mobile_de', name: 'Mobile.de', region: 'DE', type: 'Marketplace' },
  { id: 'marktplaats', name: 'Marktplaats', region: 'NL', type: 'Classifieds' },
  { id: 'leboncoin', name: 'Leboncoin', region: 'FR', type: 'Classifieds' },
  { id: 'subito', name: 'Subito', region: 'IT', type: 'Classifieds' },
];

interface ScheduleSettingsPanelProps {
  isAdmin: boolean;
}

export function ScheduleSettingsPanel({ isAdmin }: ScheduleSettingsPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [scrapingSites, setScrapingSites] = useState<Set<string>>(new Set());

  // Fetch Firecrawl usage stats
  const { data: usageStats } = useQuery({
    queryKey: ['firecrawl-usage'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('firecrawl_usage')
        .select('pages_scraped, created_at')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      const totalPages = data?.reduce((sum, row) => sum + (row.pages_scraped || 0), 0) || 0;
      const thisMonth = data?.filter(row => {
        const date = new Date(row.created_at);
        const now = new Date();
        return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
      }).reduce((sum, row) => sum + (row.pages_scraped || 0), 0) || 0;
      
      return { totalPages, thisMonth, jobCount: data?.length || 0 };
    },
  });

  // Fetch last scrape job per site
  const { data: lastScrapes } = useQuery({
    queryKey: ['last-scrapes-by-site'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scrape_jobs')
        .select('source_site, completed_at, status, items_saved')
        .order('completed_at', { ascending: false });
      
      if (error) throw error;
      
      // Get last successful scrape for each site
      const bySite: Record<string, { lastRun: string; itemsSaved: number }> = {};
      data?.forEach(job => {
        if (job.status === 'completed' && !bySite[job.source_site]) {
          bySite[job.source_site] = {
            lastRun: job.completed_at || '',
            itemsSaved: job.items_saved || 0,
          };
        }
      });
      
      return bySite;
    },
  });

  // Trigger manual scrape for a site
  const triggerScrapeMutation = useMutation({
    mutationFn: async (siteId: string) => {
      setScrapingSites(prev => new Set(prev).add(siteId));
      
      // Create job record first
      const site = EU_BUS_SITES.find(s => s.id === siteId);
      const { data: job, error: jobError } = await supabase
        .from('scrape_jobs')
        .insert({
          source_site: site?.name || siteId,
          source_url: `https://${siteId}.com`,
          status: 'pending',
        })
        .select()
        .single();

      if (jobError) throw jobError;

      // Call the edge function
      const { data, error } = await supabase.functions.invoke('scrape-bus-listings', {
        body: { siteId, maxPages: 25, jobId: job.id },
      });

      if (error) throw error;
      return { siteId, ...data };
    },
    onSuccess: (data) => {
      setScrapingSites(prev => {
        const next = new Set(prev);
        next.delete(data.siteId);
        return next;
      });
      toast({
        title: 'Scrape completed',
        description: `Found ${data.itemsFound} listings, saved ${data.itemsSaved} to database.`,
      });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
      queryClient.invalidateQueries({ queryKey: ['scrape-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['last-scrapes-by-site'] });
      queryClient.invalidateQueries({ queryKey: ['firecrawl-usage'] });
    },
    onError: (error: Error, siteId) => {
      setScrapingSites(prev => {
        const next = new Set(prev);
        next.delete(siteId);
        return next;
      });
      toast({
        title: 'Scrape failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Trigger scrape for all sites
  const triggerAllScrapesMutation = useMutation({
    mutationFn: async () => {
      const results = [];
      for (const site of EU_BUS_SITES.slice(0, 4)) { // Limit to top 4 sites
        setScrapingSites(prev => new Set(prev).add(site.id));
        try {
          const { data: job } = await supabase
            .from('scrape_jobs')
            .insert({
              source_site: site.name,
              source_url: `https://${site.id}.com`,
              status: 'pending',
            })
            .select()
            .single();

          const { data, error } = await supabase.functions.invoke('scrape-bus-listings', {
            body: { siteId: site.id, maxPages: 25, jobId: job?.id },
          });

          if (error) throw error;
          results.push({ siteId: site.id, ...data });
        } catch (e) {
          console.error(`Failed to scrape ${site.name}:`, e);
        } finally {
          setScrapingSites(prev => {
            const next = new Set(prev);
            next.delete(site.id);
            return next;
          });
        }
      }
      return results;
    },
    onSuccess: (results) => {
      const totalFound = results.reduce((sum, r) => sum + (r.itemsFound || 0), 0);
      const totalSaved = results.reduce((sum, r) => sum + (r.itemsSaved || 0), 0);
      toast({
        title: 'All scrapes completed',
        description: `Found ${totalFound} listings, saved ${totalSaved} to database.`,
      });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
      queryClient.invalidateQueries({ queryKey: ['scrape-jobs'] });
      queryClient.invalidateQueries({ queryKey: ['last-scrapes-by-site'] });
      queryClient.invalidateQueries({ queryKey: ['firecrawl-usage'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Some scrapes failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const formatRelativeTime = (dateStr: string) => {
    if (!dateStr) return 'Never';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    
    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHours > 0) return `${diffHours}h ago`;
    return 'Just now';
  };

  return (
    <Card>
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-base">Schedule Settings</CardTitle>
                  <CardDescription className="text-xs">
                    Automated weekly scrapes • Sundays at 2:00 AM
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="gap-1">
                  <Clock className="h-3 w-3" />
                  Weekly
                </Badge>
                <Badge variant="secondary" className="gap-1">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  Active
                </Badge>
                {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="space-y-6 border-t pt-6">
            {/* Firecrawl Usage Stats */}
            <div className="rounded-lg border bg-muted/30 p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-500" />
                  <span className="font-medium text-sm">Firecrawl Usage</span>
                </div>
                <a 
                  href="https://firecrawl.dev/app" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline flex items-center gap-1"
                >
                  Manage Quota
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="text-2xl font-bold">{usageStats?.totalPages?.toLocaleString() || 0}</p>
                  <p className="text-xs text-muted-foreground">Total Pages Scraped</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{usageStats?.thisMonth?.toLocaleString() || 0}</p>
                  <p className="text-xs text-muted-foreground">This Month</p>
                </div>
                <div>
                  <p className="text-2xl font-bold">{usageStats?.jobCount || 0}</p>
                  <p className="text-xs text-muted-foreground">Total Jobs</p>
                </div>
              </div>
            </div>

            {/* Schedule Info */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium">Automatic Schedule</h4>
                <Badge variant="outline" className="text-xs">
                  <Calendar className="h-3 w-3 mr-1" />
                  Every Sunday 2:00 AM UTC
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                The system automatically scrapes top 4 sites (Fleequid, TruckScout24, Autoline, Tradus) 
                with 25 pages each to keep the comparables database fresh.
              </p>
            </div>

            {/* Manual Trigger Section */}
            {isAdmin && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-medium">Manual Scrape</h4>
                  <Button
                    size="sm"
                    onClick={() => triggerAllScrapesMutation.mutate()}
                    disabled={triggerAllScrapesMutation.isPending || scrapingSites.size > 0}
                  >
                    {triggerAllScrapesMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Running All...
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 mr-2" />
                        Run All Sites
                      </>
                    )}
                  </Button>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {EU_BUS_SITES.map(site => {
                    const lastScrape = lastScrapes?.[site.name];
                    const isScraping = scrapingSites.has(site.id);
                    
                    return (
                      <div 
                        key={site.id}
                        className="rounded-lg border p-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <Globe className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <span className="text-xs font-medium truncate">{site.name}</span>
                          </div>
                          <Badge variant="outline" className="text-[10px] shrink-0">{site.region}</Badge>
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          <span className="font-medium">{site.type}</span>
                          {' · '}
                          {lastScrape ? (
                            <>{formatRelativeTime(lastScrape.lastRun)} ({lastScrape.itemsSaved} saved)</>
                          ) : (
                            'Never scraped'
                          )}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          className="w-full mt-auto"
                          onClick={() => triggerScrapeMutation.mutate(site.id)}
                          disabled={isScraping}
                        >
                          {isScraping ? (
                            <>
                              <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                              Scraping...
                            </>
                          ) : (
                            <>
                              <Play className="h-3 w-3 mr-1" />
                              Scrape Now
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

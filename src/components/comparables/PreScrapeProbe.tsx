import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import {
  Loader2,
  Search,
  Sparkles,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Zap,
} from 'lucide-react';

interface SiteProbeResult {
  siteId: string;
  siteName: string;
  totalListings: number;
  totalPages: number;
  itemsPerPage: number;
  status: 'pending' | 'probing' | 'done' | 'error';
  error?: string;
}

interface PreScrapeProbeProps {
  selectedSites: Set<string>;
  siteConfigs: Array<{ id: string; name: string; url: string }>;
  onProbeComplete: (results: SiteProbeResult[]) => void;
  onSelectPages: (pages: number) => void;
}

export function PreScrapeProbe({ selectedSites, siteConfigs, onProbeComplete, onSelectPages }: PreScrapeProbeProps) {
  const [results, setResults] = useState<SiteProbeResult[]>([]);
  const [isProbing, setIsProbing] = useState(false);

  const probeMutation = useMutation({
    mutationFn: async () => {
      const sites = siteConfigs.filter(s => selectedSites.has(s.id));
      const probeResults: SiteProbeResult[] = sites.map(s => ({
        siteId: s.id,
        siteName: s.name,
        totalListings: 0,
        totalPages: 0,
        itemsPerPage: 0,
        status: 'pending' as const,
      }));

      setResults([...probeResults]);
      setIsProbing(true);

      // Probe each site sequentially to avoid rate limits
      for (let i = 0; i < probeResults.length; i++) {
        probeResults[i].status = 'probing';
        setResults([...probeResults]);

        try {
          const { data, error } = await supabase.functions.invoke('scrape-bus-listings', {
            body: { siteId: probeResults[i].siteId, maxPages: 0, probeOnly: true },
          });

          if (error) throw error;

          probeResults[i] = {
            ...probeResults[i],
            totalListings: data?.probeResult?.totalListings || 0,
            totalPages: data?.probeResult?.totalPages || 0,
            itemsPerPage: data?.probeResult?.itemsPerPage || 0,
            status: 'done',
          };
        } catch (err) {
          probeResults[i] = {
            ...probeResults[i],
            status: 'error',
            error: err instanceof Error ? err.message : 'Probe failed',
          };
        }

        setResults([...probeResults]);
      }

      setIsProbing(false);
      onProbeComplete(probeResults);
      return probeResults;
    },
  });

  if (selectedSites.size === 0) return null;

  const totalListings = results.reduce((sum, r) => sum + r.totalListings, 0);
  const totalPages = results.reduce((sum, r) => sum + r.totalPages, 0);
  const completedCount = results.filter(r => r.status === 'done' || r.status === 'error').length;
  const progress = results.length > 0 ? (completedCount / results.length) * 100 : 0;

  return (
    <Card className="border-dashed border-primary/30">
      <CardContent className="pt-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">Pre-Scrape Probe</span>
            <Badge variant="outline" className="text-[10px]">
              {selectedSites.size} sites selected
            </Badge>
          </div>
          {!isProbing && results.length === 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => probeMutation.mutate()}
              disabled={probeMutation.isPending}
              className="gap-1.5"
            >
              <Zap className="h-3.5 w-3.5" />
              Analyze Sites
            </Button>
          )}
        </div>

        {/* Probing progress */}
        {isProbing && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Analyzing {completedCount}/{results.length} sites...</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}

        {/* Results */}
        {results.length > 0 && (
          <div className="space-y-2">
            {results.map(result => (
              <div
                key={result.siteId}
                className="flex items-center justify-between py-1.5 px-3 rounded-md border bg-muted/30 text-sm"
              >
                <div className="flex items-center gap-2">
                  {result.status === 'pending' && <div className="h-3.5 w-3.5 rounded-full border-2 border-muted-foreground/30" />}
                  {result.status === 'probing' && <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />}
                  {result.status === 'done' && <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />}
                  {result.status === 'error' && <XCircle className="h-3.5 w-3.5 text-destructive" />}
                  <span className="font-medium">{result.siteName}</span>
                </div>
                <div className="flex items-center gap-2">
                  {result.status === 'done' && result.totalListings > 0 ? (
                    <span className="text-xs">
                      <span className="font-semibold text-primary">{result.totalListings.toLocaleString()}</span>
                      {' listings '}
                      <span className="text-muted-foreground">across</span>
                      {' '}
                      <span className="font-semibold">{result.totalPages}</span>
                      {' pages'}
                    </span>
                  ) : result.status === 'done' ? (
                    <span className="text-xs text-muted-foreground">No listings detected</span>
                  ) : result.status === 'error' ? (
                    <span className="text-xs text-destructive">{result.error}</span>
                  ) : null}
                </div>
              </div>
            ))}

            {/* Summary */}
            {!isProbing && results.some(r => r.status === 'done') && (
              <div className="p-3 rounded-md bg-primary/10 border border-primary/20 space-y-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold text-primary">
                    Total: {totalListings.toLocaleString()} listings across {totalPages} pages
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted-foreground mr-1">Quick scrape:</span>
                  {[5, 10, 20, 50].map(p => (
                    <Button
                      key={p}
                      variant="outline"
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => onSelectPages(p)}
                    >
                      {p} pages
                    </Button>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-xs"
                    onClick={() => onSelectPages(0)}
                  >
                    All pages
                  </Button>
                  <ArrowRight className="h-3 w-3 text-muted-foreground mx-1" />
                  <span className="text-xs text-muted-foreground">then hit Scrape</span>
                </div>
              </div>
            )}

            {/* Re-probe button */}
            {!isProbing && (
              <Button
                variant="ghost"
                size="sm"
                className="text-xs"
                onClick={() => {
                  setResults([]);
                  probeMutation.mutate();
                }}
              >
                Re-analyze
              </Button>
            )}
          </div>
        )}

        {results.length === 0 && !isProbing && (
          <p className="text-xs text-muted-foreground">
            Click "Analyze Sites" to detect how many listings are available across your selected sites before scraping.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

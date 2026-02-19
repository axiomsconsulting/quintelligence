import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Loader2,
  CheckCircle2,
  Globe,
  FileSearch,
  Database,
  Sparkles,
  Clock,
  ArrowRight,
  XCircle,
  Square,
  Bus,
} from 'lucide-react';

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

interface ScrapeProgressTrackerProps {
  activeJob: ScrapeJob | null;
  maxPages: number;
  onCancel?: (jobId: string) => void;
  isCancelling?: boolean;
  onChangeMaxPages?: (pages: number) => void;
}

// Parse detection info from the job's error_message field (set by AI page analysis)
function parseDetectionInfo(errorMessage: string | null): { totalListings: number; totalPages: number } | null {
  if (!errorMessage) return null;
  const match = errorMessage.match(/Detected (\d+) listings across (\d+) pages/);
  if (!match) return null;
  return { totalListings: parseInt(match[1]), totalPages: parseInt(match[2]) };
}

const STAGES = [
  { key: 'connecting', label: 'Connecting', icon: Globe, description: 'Establishing connection to site' },
  { key: 'crawling', label: 'Crawling Pages', icon: FileSearch, description: 'Downloading and scanning pages' },
  { key: 'parsing', label: 'Extracting Listings', icon: Sparkles, description: 'Parsing bus data from content' },
  { key: 'saving', label: 'Saving to Database', icon: Database, description: 'Storing validated records' },
  { key: 'complete', label: 'Complete', icon: CheckCircle2, description: 'Scraping finished' },
] as const;

type StageKey = typeof STAGES[number]['key'];

function getStage(job: ScrapeJob): StageKey {
  if (job.status === 'completed' || job.status === 'cancelled') return 'complete';
  if (job.status === 'failed') return 'complete';
  if (job.items_saved !== null && job.items_saved > 0) return 'saving';
  if (job.items_found !== null && job.items_found > 0) return 'parsing';
  if (job.pages_scraped !== null && job.pages_scraped > 0) return 'crawling';
  if (job.status === 'running') return 'connecting';
  return 'connecting';
}

function getOverallProgress(job: ScrapeJob, maxPages: number): number {
  if (job.status === 'completed' || job.status === 'cancelled') return 100;
  if (job.status === 'failed') return 100;
  if (job.status === 'pending') return 2;

  const pagesProgress = job.pages_scraped
    ? Math.min((job.pages_scraped / Math.max(maxPages, 1)) * 70, 70)
    : 5;

  if (job.items_saved !== null && job.items_saved > 0) return Math.min(pagesProgress + 25, 95);
  if (job.items_found !== null && job.items_found > 0) return Math.min(pagesProgress + 15, 90);
  return Math.max(pagesProgress, 5);
}

export function ScrapeProgressTracker({ activeJob, maxPages, onCancel, isCancelling, onChangeMaxPages }: ScrapeProgressTrackerProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const isActive = activeJob && (activeJob.status === 'pending' || activeJob.status === 'running');

  // Poll the latest scraped comparables from this source to show "currently processing" pill
  const { data: latestComparables } = useQuery({
    queryKey: ['scrape-latest-comparables', activeJob?.source_site],
    queryFn: async () => {
      if (!activeJob) return null;
      const { data } = await supabase
        .from('scraped_comparables')
        .select('make, model, year, mileage')
        .eq('source_site', activeJob.source_site)
        .order('scraped_at', { ascending: false })
        .limit(3);
      return data;
    },
    enabled: !!isActive,
    refetchInterval: isActive ? 2000 : false,
  });

  const latestComparable = latestComparables?.[0] ?? null;

  useEffect(() => {
    if (!isActive || !activeJob) {
      setElapsedSeconds(0);
      return;
    }

    const startTime = activeJob.started_at
      ? new Date(activeJob.started_at).getTime()
      : new Date(activeJob.created_at).getTime();

    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [isActive, activeJob?.started_at, activeJob?.created_at]);

  if (!activeJob) return null;

  const currentStage = getStage(activeJob);
  const progress = getOverallProgress(activeJob, maxPages);
  const currentStageIndex = STAGES.findIndex(s => s.key === currentStage);
  const isFailed = activeJob.status === 'failed';
  const isComplete = activeJob.status === 'completed';
  const isCancelled = activeJob.status === 'cancelled';

  const estimatedTotalSeconds = activeJob.pages_scraped && activeJob.pages_scraped > 0
    ? Math.round((elapsedSeconds / activeJob.pages_scraped) * maxPages * 1.3)
    : maxPages * 8;
  const remainingSeconds = Math.max(0, estimatedTotalSeconds - elapsedSeconds);

  const formatTime = (seconds: number) => {
    if (seconds < 60) return `${seconds}s`;
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  // Show fallback message if error_message mentions retry
  const showFallbackNote = activeJob.error_message?.includes('retrying with scrape mode');

  return (
    <Card className={`border-2 transition-colors ${
      isFailed ? 'border-destructive/50 bg-destructive/5' :
      isCancelled ? 'border-muted-foreground/30 bg-muted/30' :
      isComplete ? 'border-green-500/50 bg-green-500/5' :
      'border-primary/50 bg-primary/5'
    }`}>
      <CardContent className="pt-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isActive && <Loader2 className="h-5 w-5 text-primary animate-spin" />}
            {isComplete && <CheckCircle2 className="h-5 w-5 text-green-500" />}
            {isCancelled && <Square className="h-5 w-5 text-muted-foreground" />}
            {isFailed && <XCircle className="h-5 w-5 text-destructive" />}
            <div>
              <p className="font-semibold text-sm">
                {isCancelled ? 'Scrape Cancelled' :
                 isFailed ? 'Scrape Failed' : 
                 isComplete ? 'Scrape Complete' : 'Scraping in Progress'}
              </p>
              <p className="text-xs text-muted-foreground">{activeJob.source_site}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isActive && onCancel && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onCancel(activeJob.id)}
                disabled={isCancelling}
                className="gap-1.5"
              >
                {isCancelling ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Square className="h-3.5 w-3.5" />
                )}
                {isCancelling ? 'Cancelling...' : 'Cancel'}
              </Button>
            )}
            <Badge variant={
              isCancelled ? 'outline' :
              isFailed ? 'destructive' : 
              isComplete ? 'default' : 'secondary'
            }>
              {activeJob.status}
            </Badge>
          </div>
        </div>

        {/* Fallback note */}
        {showFallbackNote && isActive && (
          <div className="p-2.5 rounded-md bg-amber-500/10 border border-amber-500/20">
            <p className="text-xs text-amber-700 dark:text-amber-400 font-medium">
              ⚡ Crawl returned 0 results — automatically retrying with page-by-page scrape mode...
            </p>
          </div>
        )}

        {/* Detection Info Banner */}
        {(() => {
          const detection = parseDetectionInfo(activeJob.error_message);
          if (!detection || detection.totalListings === 0) return null;
          const { totalListings, totalPages: detectedPages } = detection;
          const quickOptions = [
            { label: '5 pages', value: 5 },
            { label: '10 pages', value: 10 },
            { label: '20 pages', value: 20 },
            { label: '50 pages', value: 50 },
            ...(detectedPages > 50 ? [{ label: `All ${detectedPages}`, value: 0 }] : []),
          ].filter(o => o.value === 0 || o.value <= detectedPages);

          return (
            <div className="p-3 rounded-md bg-primary/10 border border-primary/20 space-y-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <p className="text-sm font-semibold text-primary">
                  Found {totalListings.toLocaleString()} listings across {detectedPages} pages
                </p>
              </div>
              {onChangeMaxPages && isActive && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-muted-foreground mr-1">Scrape:</span>
                  {quickOptions.map(opt => (
                    <Button
                      key={opt.value}
                      variant={maxPages === opt.value ? 'default' : 'outline'}
                      size="sm"
                      className="h-6 px-2 text-xs"
                      onClick={() => onChangeMaxPages(opt.value)}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{Math.round(progress)}% complete</span>
            {isActive && <span>~{formatTime(remainingSeconds)} remaining</span>}
          </div>
          <Progress value={progress} className="h-3" />
        </div>

        {/* Stage Pipeline */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1">
          {STAGES.map((stage, idx) => {
            const Icon = stage.icon;
            const isCurrentStage = idx === currentStageIndex;
            const isPastStage = idx < currentStageIndex;

            return (
              <div key={stage.key} className="flex items-center gap-1">
                <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all ${
                  isCurrentStage && !isFailed && !isCancelled
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : isPastStage
                    ? 'bg-primary/20 text-primary'
                    : isFailed && isCurrentStage
                    ? 'bg-destructive text-destructive-foreground'
                    : isCancelled && isCurrentStage
                    ? 'bg-muted text-muted-foreground'
                    : 'bg-muted text-muted-foreground'
                }`}>
                  <Icon className={`h-3.5 w-3.5 ${isCurrentStage && isActive ? 'animate-pulse' : ''}`} />
                  <span className="hidden sm:inline">{stage.label}</span>
                </div>
                {idx < STAGES.length - 1 && (
                  <ArrowRight className={`h-3 w-3 flex-shrink-0 ${isPastStage ? 'text-primary' : 'text-muted-foreground/40'}`} />
                )}
              </div>
            );
          })}
        </div>

        {/* Currently Processing Pill */}
        {isActive && latestComparable && (latestComparable.make || latestComparable.model) && (
          <div className="flex items-center gap-2 animate-fade-in">
            <Badge variant="outline" className="gap-1.5 py-1 px-3 text-xs font-medium border-primary/30 bg-primary/5">
              <Bus className="h-3 w-3 text-primary animate-pulse" />
              <span className="text-muted-foreground">Processing:</span>
              <span className="font-semibold">
                {[latestComparable.make, latestComparable.model, latestComparable.year].filter(Boolean).join(' ')}
              </span>
              {latestComparable.mileage && (
                <span className="text-muted-foreground">· {latestComparable.mileage.toLocaleString()} km</span>
              )}
            </Badge>
          </div>
        )}

        {/* Live Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatBox
            label="Elapsed"
            value={formatTime(elapsedSeconds)}
            icon={<Clock className="h-3.5 w-3.5" />}
          />
          <StatBox
            label="Pages Crawled"
            value={`${activeJob.pages_scraped ?? 0} / ${maxPages}`}
            icon={<FileSearch className="h-3.5 w-3.5" />}
            highlight={isActive && (activeJob.pages_scraped ?? 0) > 0}
          />
          <StatBox
            label="Listings Found"
            value={`${activeJob.items_found ?? 0}`}
            icon={<Sparkles className="h-3.5 w-3.5" />}
            highlight={isActive && (activeJob.items_found ?? 0) > 0}
          />
          <StatBox
            label="Saved to DB"
            value={`${activeJob.items_saved ?? 0}`}
            icon={<Database className="h-3.5 w-3.5" />}
            highlight={(activeJob.items_saved ?? 0) > 0}
            pulse={isActive && (activeJob.items_saved ?? 0) > 0}
          />
        </div>

        {/* Error Message */}
        {isFailed && activeJob.error_message && (
          <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20">
            <p className="text-xs text-destructive font-medium">Error: {activeJob.error_message}</p>
          </div>
        )}

        {/* Cancelled Summary */}
        {isCancelled && (
          <div className="p-3 rounded-md bg-muted border">
            <p className="text-xs text-muted-foreground font-medium">
              Scrape was cancelled. {activeJob.items_saved ? `${activeJob.items_saved} listings were saved before cancellation.` : 'No listings were saved.'}
            </p>
          </div>
        )}

        {/* Completion Summary */}
        {isComplete && (
          <div className="p-3 rounded-md bg-green-500/10 border border-green-500/20">
            <p className="text-xs text-green-700 dark:text-green-400 font-medium">
              Scraped {activeJob.pages_scraped ?? 0} pages in {formatTime(elapsedSeconds)} — 
              found {activeJob.items_found ?? 0} listings, saved {activeJob.items_saved ?? 0} to database.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StatBox({ label, value, icon, highlight, pulse }: { label: string; value: string; icon: React.ReactNode; highlight?: boolean; pulse?: boolean }) {
  return (
    <div className={`p-2.5 rounded-lg border text-center transition-colors ${
      highlight ? 'bg-primary/10 border-primary/30' : 'bg-muted/50'
    }`}>
      <div className="flex items-center justify-center gap-1 text-muted-foreground mb-0.5">
        {icon}
        <span className="text-[10px] uppercase tracking-wider">{label}</span>
      </div>
      <p className={`text-sm font-bold ${highlight ? 'text-primary' : ''} ${pulse ? 'animate-pulse' : ''}`}>{value}</p>
    </div>
  );
}

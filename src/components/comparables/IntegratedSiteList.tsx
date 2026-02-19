import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Checkbox } from '@/components/ui/checkbox';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Loader2,
  Search,
  KeyRound,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Shield,
  Zap,
  Sparkles,
} from 'lucide-react';

interface SiteConfig {
  id: string;
  name: string;
  url: string;
  region: string;
  label?: string;
}

interface ProbeResult {
  totalListings: number;
  totalPages: number;
  status: 'idle' | 'probing' | 'done' | 'error';
  error?: string;
}

interface IntegratedSiteListProps {
  sites: SiteConfig[];
  selectedSites: Set<string>;
  onToggleSite: (siteId: string) => void;
  onToggleAll: () => void;
  onSelectPages: (pages: number) => void;
  isAdmin: boolean;
}

export function IntegratedSiteList({
  sites,
  selectedSites,
  onToggleSite,
  onToggleAll,
  onSelectPages,
  isAdmin,
}: IntegratedSiteListProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Credential state
  const [editingSiteId, setEditingSiteId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Probe state
  const [probeResults, setProbeResults] = useState<Record<string, ProbeResult>>({});
  const [isProbing, setIsProbing] = useState(false);

  // Fetch configured credentials
  const { data: configuredSites } = useQuery({
    queryKey: ['scrape-credentials-status'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('manage-scrape-credentials', {
        body: { action: 'list' },
      });
      if (error) throw error;
      return (data?.configured || []) as string[];
    },
    enabled: isAdmin,
  });

  // Save credentials
  const saveMutation = useMutation({
    mutationFn: async ({ siteId, email, password }: { siteId: string; email: string; password: string }) => {
      const { data, error } = await supabase.functions.invoke('manage-scrape-credentials', {
        body: { action: 'save', siteId, email, password },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (_, variables) => {
      toast({ title: 'Credentials saved', description: `${variables.siteId} credentials stored securely.` });
      queryClient.invalidateQueries({ queryKey: ['scrape-credentials-status'] });
      setEditingSiteId(null);
      setEmail('');
      setPassword('');
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to save', description: error.message, variant: 'destructive' });
    },
  });

  // Probe selected sites
  const runProbe = async () => {
    const selected = sites.filter(s => selectedSites.has(s.id));
    if (selected.length === 0) return;

    setIsProbing(true);
    const results: Record<string, ProbeResult> = {};
    selected.forEach(s => {
      results[s.id] = { totalListings: 0, totalPages: 0, status: 'probing' };
    });
    setProbeResults({ ...results });

    for (const site of selected) {
      try {
        const { data, error } = await supabase.functions.invoke('scrape-bus-listings', {
          body: { siteId: site.id, maxPages: 0, probeOnly: true },
        });
        if (error) throw error;
        results[site.id] = {
          totalListings: data?.probeResult?.totalListings || 0,
          totalPages: data?.probeResult?.totalPages || 0,
          status: 'done',
        };
      } catch (err) {
        results[site.id] = {
          totalListings: 0,
          totalPages: 0,
          status: 'error',
          error: err instanceof Error ? err.message : 'Probe failed',
        };
      }
      setProbeResults({ ...results });
    }
    setIsProbing(false);
  };

  const completedProbes = Object.values(probeResults).filter(r => r.status === 'done' || r.status === 'error').length;
  const totalProbes = Object.values(probeResults).length;
  const probeProgress = totalProbes > 0 ? (completedProbes / totalProbes) * 100 : 0;
  const totalListings = Object.values(probeResults).reduce((sum, r) => sum + r.totalListings, 0);
  const totalPages = Object.values(probeResults).reduce((sum, r) => sum + r.totalPages, 0);
  const hasProbeResults = Object.keys(probeResults).length > 0 && !isProbing;
  const editingSite = sites.find(s => s.id === editingSiteId);

  return (
    <>
      <div className="space-y-3">
        {/* Header */}
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium">Select Sites</label>
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {selectedSites.size} of {sites.length} selected
            </span>
            <Button variant="ghost" size="sm" onClick={onToggleAll} className="h-7 text-xs">
              {selectedSites.size === sites.length ? 'Deselect All' : 'Select All'}
            </Button>
          </div>
        </div>

        {/* Site list */}
        <div className="rounded-lg border p-3 max-h-[360px] overflow-y-auto space-y-1">
          {sites.map(site => {
            const domain = new URL(site.url).hostname;
            const checked = selectedSites.has(site.id);
            const hasCredential = configuredSites?.includes(site.id);
            const probe = probeResults[site.id];

            return (
              <div
                key={site.id}
                className={`flex items-center gap-2.5 rounded-md px-3 py-2 transition-colors hover:bg-muted/60 ${checked ? 'bg-muted' : ''}`}
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => onToggleSite(site.id)}
                />
                <img
                  src={`https://www.google.com/s2/favicons?domain=${domain}&sz=16`}
                  alt=""
                  className="h-4 w-4 shrink-0"
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
                <span className="text-sm font-medium truncate">{site.name}</span>
                {site.label && (
                  <Badge variant="secondary" className="text-[10px] shrink-0">{site.label}</Badge>
                )}
                <Badge variant="outline" className="text-[10px] shrink-0">{site.region}</Badge>

                {/* Probe result inline */}
                {probe && probe.status === 'probing' && (
                  <Loader2 className="h-3 w-3 animate-spin text-primary shrink-0 ml-auto" />
                )}
                {probe && probe.status === 'done' && probe.totalListings > 0 && (
                  <span className="text-[11px] text-primary font-semibold ml-auto shrink-0">
                    {probe.totalListings.toLocaleString()} listings · {probe.totalPages} pg
                  </span>
                )}
                {probe && probe.status === 'done' && probe.totalListings === 0 && (
                  <span className="text-[11px] text-muted-foreground ml-auto shrink-0">No listings</span>
                )}
                {probe && probe.status === 'error' && (
                  <span className="text-[11px] text-destructive ml-auto shrink-0 truncate max-w-[120px]">{probe.error}</span>
                )}

                {/* Credential indicator + configure button */}
                {isAdmin && !probe && (
                  <div className="flex items-center gap-1 ml-auto shrink-0">
                    {hasCredential ? (
                      <Badge variant="outline" className="text-[10px] text-green-600 border-green-300 gap-0.5">
                        <Shield className="h-2.5 w-2.5" />
                        Auth
                      </Badge>
                    ) : (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 px-2 text-[10px] text-muted-foreground"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingSiteId(site.id);
                          setEmail('');
                          setPassword('');
                          setShowPassword(false);
                        }}
                      >
                        <KeyRound className="h-3 w-3 mr-1" />
                        Add Login
                      </Button>
                    )}
                  </div>
                )}
                {isAdmin && probe && hasCredential && (
                  <Badge variant="outline" className="text-[10px] text-green-600 border-green-300 gap-0.5 shrink-0">
                    <Shield className="h-2.5 w-2.5" />
                    Auth
                  </Badge>
                )}
              </div>
            );
          })}
        </div>

        {/* Probe progress */}
        {isProbing && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Analyzing {completedProbes}/{totalProbes} sites...</span>
              <span>{Math.round(probeProgress)}%</span>
            </div>
            <Progress value={probeProgress} className="h-2" />
          </div>
        )}

        {/* Probe summary */}
        {hasProbeResults && totalListings > 0 && (
          <div className="p-3 rounded-md bg-primary/10 border border-primary/20 space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold text-primary">
                Total: {totalListings.toLocaleString()} listings across {totalPages} pages
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground mr-1">Quick select:</span>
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
            </div>
          </div>
        )}

        {/* Action buttons: Probe first, then Scrape is handled by parent */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={runProbe}
            disabled={isProbing || selectedSites.size === 0}
            className="gap-1.5"
          >
            {isProbing ? (
              <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Analyzing...</>
            ) : (
              <><Search className="h-3.5 w-3.5" /> Analyze Sites ({selectedSites.size})</>
            )}
          </Button>
        </div>
      </div>

      {/* Credential Dialog */}
      <Dialog open={!!editingSiteId} onOpenChange={(open) => !open && setEditingSiteId(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              {editingSite?.name} Credentials
            </DialogTitle>
            <DialogDescription>
              Enter login credentials for {editingSite?.name} to access restricted auction data.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="cred-email">Email / Username</Label>
              <Input
                id="cred-email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cred-password">Password</Label>
              <div className="relative">
                <Input
                  id="cred-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-3">
              <p className="text-xs text-amber-800 dark:text-amber-300">
                <strong>Security:</strong> Credentials are encrypted at rest and only used during automated scraping.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingSiteId(null)}>Cancel</Button>
            <Button
              onClick={() => editingSiteId && saveMutation.mutate({ siteId: editingSiteId, email, password })}
              disabled={!email || !password || saveMutation.isPending}
            >
              {saveMutation.isPending ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</>
              ) : (
                <><Shield className="h-4 w-4 mr-2" /> Save Credentials</>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

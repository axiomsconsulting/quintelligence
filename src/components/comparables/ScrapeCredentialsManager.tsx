import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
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
  KeyRound,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  Loader2,
  Shield,
  Trash2,
} from 'lucide-react';

interface SiteCredential {
  site_id: string;
  site_name: string;
  hint: string;
  configured: boolean;
}

const CREDENTIAL_SITES: SiteCredential[] = [
  { site_id: 'fleequid', site_name: 'Fleequid', hint: 'Full auction archive & VINs', configured: false },
  { site_id: 'troostwijk', site_name: 'Troostwijk', hint: 'Closed lot details & pricing', configured: false },
  { site_id: 'bpi_auctions', site_name: 'BPI Auctions', hint: 'Historical pricing data', configured: false },
  { site_id: 'rbauction', site_name: 'Ritchie Bros', hint: 'Sold prices & buyer data', configured: false },
  { site_id: 'truckscout24', site_name: 'TruckScout24', hint: 'Premium listing details', configured: false },
  { site_id: 'autoline', site_name: 'Autoline', hint: 'Extended vehicle specifications', configured: false },
  { site_id: 'tradus', site_name: 'Tradus', hint: 'Cross-border pricing data', configured: false },
  { site_id: 'mascus', site_name: 'Mascus', hint: 'Dealer network pricing', configured: false },
];

interface CredentialsManagerProps {
  isAdmin: boolean;
}

export function ScrapeCredentialsManager({ isAdmin }: CredentialsManagerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editingSite, setEditingSite] = useState<SiteCredential | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [deletingSite, setDeletingSite] = useState<string | null>(null);

  // Fetch configured credentials (just the site IDs, not actual values)
  const { data: configuredSites, isLoading } = useQuery({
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
      setEditingSite(null);
      setEmail('');
      setPassword('');
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to save', description: error.message, variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (siteId: string) => {
      const { data, error } = await supabase.functions.invoke('manage-scrape-credentials', {
        body: { action: 'delete', siteId },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      toast({ title: 'Credentials removed' });
      queryClient.invalidateQueries({ queryKey: ['scrape-credentials-status'] });
      setDeletingSite(null);
    },
    onError: (error: Error) => {
      toast({ title: 'Failed to remove', description: error.message, variant: 'destructive' });
    },
  });

  const sites = CREDENTIAL_SITES.map(s => ({
    ...s,
    configured: configuredSites?.includes(s.site_id) || false,
  }));

  if (!isAdmin) return null;

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound className="h-4 w-4" />
            Site Credentials
          </CardTitle>
          <CardDescription className="text-xs">
            Configure login credentials for restricted auction sites to access sold prices and full history.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {isLoading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading...
            </div>
          ) : (
            <div className="space-y-1.5">
              {sites.map(site => (
                <div
                  key={site.site_id}
                  className="flex items-center justify-between py-2 px-3 rounded-md border bg-muted/30 hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    {site.configured ? (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    ) : (
                      <XCircle className="h-4 w-4 text-muted-foreground" />
                    )}
                    <div>
                      <span className="text-sm font-medium">{site.site_name}</span>
                      <p className="text-[10px] text-muted-foreground">{site.hint}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {site.configured && (
                      <Badge variant="outline" className="text-[10px] text-green-600 border-green-300">
                        <Shield className="h-2.5 w-2.5 mr-0.5" />
                        Active
                      </Badge>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => {
                        setEditingSite(site);
                        setEmail('');
                        setPassword('');
                        setShowPassword(false);
                      }}
                    >
                      {site.configured ? 'Update' : 'Configure'}
                    </Button>
                    {site.configured && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
                        onClick={() => setDeletingSite(site.site_id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="text-[10px] text-muted-foreground pt-1 flex items-center gap-1">
            <Shield className="h-3 w-3" />
            Credentials are encrypted and stored securely. Only used for automated scraping.
          </p>
        </CardContent>
      </Card>

      {/* Edit Credentials Dialog */}
      <Dialog open={!!editingSite} onOpenChange={(open) => !open && setEditingSite(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-primary" />
              {editingSite?.site_name} Credentials
            </DialogTitle>
            <DialogDescription>
              Enter your login credentials for {editingSite?.site_name}. These are used to access restricted auction data.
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
                <strong>Security:</strong> Credentials are encrypted at rest and only transmitted to {editingSite?.site_name} during automated scraping sessions. They are never logged or exposed.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingSite(null)}>Cancel</Button>
            <Button
              onClick={() => editingSite && saveMutation.mutate({ siteId: editingSite.site_id, email, password })}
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

      {/* Delete Confirmation */}
      <Dialog open={!!deletingSite} onOpenChange={(open) => !open && setDeletingSite(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove Credentials</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove the stored credentials? The scraper will use anonymous access.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingSite(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deletingSite && deleteMutation.mutate(deletingSite)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Trash2 className="h-4 w-4 mr-2" />}
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

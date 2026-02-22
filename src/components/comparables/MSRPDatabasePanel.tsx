import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
  PaginationEllipsis,
} from '@/components/ui/pagination';
import {
  Search, RefreshCw, Trash2, Plus, Loader2, Image, Edit,
  ArrowUpDown, Sparkles, Database as DatabaseIcon, BarChart3,
  ImagePlus, Compass, Download
} from 'lucide-react';
import { downloadCSV } from '@/lib/csv-export';

interface MSRPRecord {
  id: string;
  make: string;
  model: string;
  variant: string | null;
  original_price_eur: number;
  confidence_score: number;
  source: string;
  source_details: string | null;
  year_from: number | null;
  year_to: number | null;
  image_url: string | null;
  created_at: string;
  updated_at: string;
}

type SortField = 'make' | 'model' | 'original_price_eur' | 'confidence_score' | 'source' | 'updated_at';
type SortDir = 'asc' | 'desc';

export function MSRPDatabasePanel() {
  const { isAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterMake, setFilterMake] = useState('all');
  const [filterSource, setFilterSource] = useState('all');
  const [sortField, setSortField] = useState<SortField>('make');
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newRecord, setNewRecord] = useState({ make: '', model: '', variant: '', price: '' });
  const [bulkPopulating, setBulkPopulating] = useState(false);
  const [editRecord, setEditRecord] = useState<MSRPRecord | null>(null);
  const [editForm, setEditForm] = useState({ make: '', model: '', variant: '', price: '', year_from: '', year_to: '', confidence_score: '', source_details: '' });
  const [generatingImageForId, setGeneratingImageForId] = useState<string | null>(null);
  const [bulkImageProgress, setBulkImageProgress] = useState<{ running: boolean; done: number; total: number; failed: number } | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const itemsPerPage = 20;

  // Fetch MSRP records
  const { data: records, isLoading } = useQuery({
    queryKey: ['msrp-records'],
    queryFn: async () => {
      const allRows: MSRPRecord[] = [];
      let from = 0;
      const batchSize = 1000;
      while (true) {
        const { data, error } = await supabase
          .from('original_selling_prices')
          .select('*')
          .order('make', { ascending: true })
          .range(from, from + batchSize - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        allRows.push(...(data as unknown as MSRPRecord[]));
        if (data.length < batchSize) break;
        from += batchSize;
      }
      return allRows;
    },
  });

  // Fetch coverage stats
  const { data: coverageStats } = useQuery({
    queryKey: ['msrp-coverage'],
    queryFn: async () => {
      const { data: compMakes } = await supabase
        .from('scraped_comparables')
        .select('make, model')
        .not('make', 'is', null)
        .not('model', 'is', null);

      const { data: msrpMakes } = await supabase
        .from('original_selling_prices')
        .select('make, model');

      const uniqueComps = new Set((compMakes || []).map(c => `${c.make?.toLowerCase()}|${c.model?.toLowerCase()}`));
      const msrpSet = new Set((msrpMakes || []).map(m => `${m.make.toLowerCase()}|${m.model.toLowerCase()}`));

      let covered = 0;
      uniqueComps.forEach(key => { if (msrpSet.has(key)) covered++; });

      return {
        totalMSRP: msrpMakes?.length || 0,
        uniqueComparables: uniqueComps.size,
        covered,
        coveragePercent: uniqueComps.size > 0 ? Math.round((covered / uniqueComps.size) * 100) : 0,
      };
    },
  });

  const uniqueMakes = useMemo(
    () => [...new Set(records?.map(r => r.make) || [])].sort(),
    [records]
  );

  const uniqueSources = useMemo(
    () => [...new Set(records?.map(r => r.source) || [])].sort(),
    [records]
  );

  // Filter & sort
  const filtered = useMemo(() => {
    let result = records || [];
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(r =>
        r.make.toLowerCase().includes(term) ||
        r.model.toLowerCase().includes(term) ||
        (r.variant && r.variant.toLowerCase().includes(term))
      );
    }
    if (filterMake !== 'all') result = result.filter(r => r.make === filterMake);
    if (filterSource !== 'all') result = result.filter(r => r.source === filterSource);

    result.sort((a, b) => {
      let cmp = 0;
      const av = a[sortField], bv = b[sortField];
      if (typeof av === 'string' && typeof bv === 'string') cmp = av.localeCompare(bv);
      else if (typeof av === 'number' && typeof bv === 'number') cmp = av - bv;
      else cmp = String(av || '').localeCompare(String(bv || ''));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return result;
  }, [records, searchTerm, filterMake, filterSource, sortField, sortDir]);

  const totalPages = Math.ceil(filtered.length / itemsPerPage);
  const paginated = filtered.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Record<string, any> }) => {
      const { error } = await supabase.from('original_selling_prices').update(updates).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      setEditRecord(null);
      toast({ title: 'Record updated' });
    },
    onError: (err: Error) => toast({ title: 'Update failed', description: err.message, variant: 'destructive' }),
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('original_selling_prices').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      setEditRecord(null);
      toast({ title: 'Record deleted' });
    },
  });

  // Add record mutation
  const addMutation = useMutation({
    mutationFn: async (rec: typeof newRecord) => {
      const { error } = await supabase.from('original_selling_prices').insert({
        make: rec.make,
        model: rec.model,
        variant: rec.variant || null,
        original_price_eur: parseFloat(rec.price),
        confidence_score: 0.9,
        source: 'manual',
        source_details: 'Manually added by admin',
        year_from: 2025,
        year_to: 2026,
        price_type: 'msrp',
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      setShowAddDialog(false);
      setNewRecord({ make: '', model: '', variant: '', price: '' });
      toast({ title: 'Record added' });
    },
    onError: (err: Error) => toast({ title: 'Failed to add', description: err.message, variant: 'destructive' }),
  });

  // Refresh single row with AI
  const refreshRowMutation = useMutation({
    mutationFn: async (row: MSRPRecord) => {
      const { data, error } = await supabase.functions.invoke('lookup-original-price', {
        body: { make: row.make, model: row.model, variant: row.variant },
      });
      if (error) throw error;
      if (data?.success && data.originalPrice) {
        const { error: updateErr } = await supabase
          .from('original_selling_prices')
          .update({
            original_price_eur: data.originalPrice,
            confidence_score: data.confidence,
            source: data.source === 'ai' ? 'ai_grounded' : data.source,
            source_details: data.details?.sourceDetails || data.aiReasoning || 'AI refreshed',
          })
          .eq('id', row.id);
        if (updateErr) throw updateErr;
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      toast({ title: 'Price refreshed with AI' });
    },
    onError: (err: Error) => toast({ title: 'Refresh failed', description: err.message, variant: 'destructive' }),
  });

  // Generate image for a record
  const handleGenerateImage = async (row: MSRPRecord) => {
    setGeneratingImageForId(row.id);
    try {
      const { data, error } = await supabase.functions.invoke('generate-stock-image', {
        body: { make: row.make, model: row.model, year: row.year_from || 2025 },
      });
      if (error) throw error;
      if (data?.imageUrl) {
        await supabase
          .from('original_selling_prices')
          .update({ image_url: data.imageUrl })
          .eq('id', row.id);
        queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
        if (editRecord?.id === row.id) {
          setEditRecord(prev => prev ? { ...prev, image_url: data.imageUrl } : null);
        }
        toast({ title: 'Image generated successfully' });
      } else {
        toast({ title: 'No image returned', description: data?.error || 'Try again later', variant: 'destructive' });
      }
    } catch (err: any) {
      toast({ title: 'Image generation failed', description: err.message, variant: 'destructive' });
    } finally {
      setGeneratingImageForId(null);
    }
  };

  // Bulk generate AI images for records missing images
  const handleBulkGenerateImages = async () => {
    const missing = (records || []).filter(r => !r.image_url);
    if (missing.length === 0) {
      toast({ title: 'All records already have images' });
      return;
    }
    setBulkImageProgress({ running: true, done: 0, total: missing.length, failed: 0 });
    let done = 0;
    let failed = 0;

    // Process in batches of 2 to avoid rate limits
    for (let i = 0; i < missing.length; i += 2) {
      const batch = missing.slice(i, i + 2);
      const results = await Promise.allSettled(
        batch.map(async (row) => {
          const { data, error } = await supabase.functions.invoke('generate-stock-image', {
            body: { make: row.make, model: row.model, year: row.year_from || 2025 },
          });
          if (error) throw error;
          if (data?.imageUrl) {
            await supabase.from('original_selling_prices').update({ image_url: data.imageUrl }).eq('id', row.id);
          } else {
            throw new Error('No image returned');
          }
        })
      );
      for (const r of results) {
        if (r.status === 'fulfilled') done++;
        else failed++;
      }
      setBulkImageProgress({ running: true, done, total: missing.length, failed });
      // Small delay between batches
      if (i + 2 < missing.length) await new Promise(res => setTimeout(res, 2000));
    }

    setBulkImageProgress({ running: false, done, total: missing.length, failed });
    queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
    toast({ title: 'Bulk image generation complete', description: `Generated: ${done}, Failed: ${failed}` });
    setTimeout(() => setBulkImageProgress(null), 5000);
  };

  // Bulk populate existing gaps
  const handleBulkPopulate = async () => {
    setBulkPopulating(true);
    try {
      const { data, error } = await supabase.functions.invoke('populate-msrp-database', {
        body: { mode: 'auto-discover' },
      });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      queryClient.invalidateQueries({ queryKey: ['msrp-coverage'] });
      toast({
        title: 'Bulk populate complete',
        description: `Added: ${data.added}, Updated: ${data.updated}, Failed: ${data.failed}`,
      });
    } catch (err: any) {
      toast({ title: 'Bulk populate failed', description: err.message, variant: 'destructive' });
    } finally {
      setBulkPopulating(false);
    }
  };

  // Discover new manufacturers, models and variants not in the database
  const handleDiscoverNewModels = async () => {
    setDiscovering(true);
    try {
      const { data, error } = await supabase.functions.invoke('populate-msrp-database', {
        body: { mode: 'discover-new' },
      });
      if (error) throw error;
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      queryClient.invalidateQueries({ queryKey: ['msrp-coverage'] });
      toast({
        title: 'Discovery complete',
        description: `Found & added: ${data.added} new models/variants. Failed: ${data.failed}`,
      });
    } catch (err: any) {
      toast({ title: 'Discovery failed', description: err.message, variant: 'destructive' });
    } finally {
      setDiscovering(false);
    }
  };

  const openEditDialog = (row: MSRPRecord) => {
    setEditRecord(row);
    setEditForm({
      make: row.make,
      model: row.model,
      variant: row.variant || '',
      price: String(row.original_price_eur),
      year_from: String(row.year_from || ''),
      year_to: String(row.year_to || ''),
      confidence_score: String(row.confidence_score),
      source_details: row.source_details || '',
    });
  };

  const saveEditDialog = () => {
    if (!editRecord) return;
    const price = parseFloat(editForm.price);
    if (isNaN(price)) return;
    updateMutation.mutate({
      id: editRecord.id,
      updates: {
        make: editForm.make,
        model: editForm.model,
        variant: editForm.variant || null,
        original_price_eur: price,
        year_from: editForm.year_from ? parseInt(editForm.year_from) : null,
        year_to: editForm.year_to ? parseInt(editForm.year_to) : null,
        confidence_score: editForm.confidence_score ? parseFloat(editForm.confidence_score) : 0.5,
        source_details: editForm.source_details || null,
      },
    });
  };

  const getConfidenceBadge = (score: number) => {
    if (score >= 0.8) return <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">High ({(score * 100).toFixed(0)}%)</Badge>;
    if (score >= 0.6) return <Badge className="bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">Medium ({(score * 100).toFixed(0)}%)</Badge>;
    return <Badge variant="destructive">Low ({(score * 100).toFixed(0)}%)</Badge>;
  };

  const getSourceBadge = (source: string) => {
    const colors: Record<string, string> = {
      manual: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
      ai: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
      ai_grounded: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
      database: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    };
    return <Badge className={colors[source] || 'bg-muted text-muted-foreground'}>{source}</Badge>;
  };

  const getPageNumbers = () => {
    const pages: (number | 'ellipsis')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push('ellipsis');
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push('ellipsis');
      pages.push(totalPages);
    }
    return pages;
  };

  const missingImageCount = (records || []).filter(r => !r.image_url).length;

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-6 space-y-4">
          {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Stats Banner */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">{coverageStats?.totalMSRP || records?.length || 0}</div>
            <div className="text-sm text-muted-foreground">Total MSRP Records</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">{uniqueMakes.length}</div>
            <div className="text-sm text-muted-foreground">Unique Makes</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">{coverageStats?.coveragePercent || 0}%</div>
            <div className="text-sm text-muted-foreground">Comparable Coverage</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <div className="text-2xl font-bold text-primary">
              €{records?.length ? Math.round((records.reduce((s, r) => s + r.original_price_eur, 0) / records.length)).toLocaleString() : 0}
            </div>
            <div className="text-sm text-muted-foreground">Avg MSRP</div>
          </CardContent>
        </Card>
      </div>

      {/* Bulk Image Progress */}
      {bulkImageProgress && (
        <Card>
          <CardContent className="p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                {bulkImageProgress.running ? 'Generating images...' : 'Image generation complete'}
              </span>
              <span className="text-muted-foreground">
                {bulkImageProgress.done}/{bulkImageProgress.total} done
                {bulkImageProgress.failed > 0 && `, ${bulkImageProgress.failed} failed`}
              </span>
            </div>
            <Progress value={(bulkImageProgress.done / bulkImageProgress.total) * 100} />
          </CardContent>
        </Card>
      )}

      {/* Controls */}
      <Card>
        <CardHeader>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2">
                <DatabaseIcon className="h-5 w-5" />
                MSRP Reference Database
              </CardTitle>
              <CardDescription>
                {filtered.length} records — click any row to edit
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <>
              <Button
                    onClick={() => {
                      if (!records?.length) return;
                      const filename = `msrp-database-${new Date().toISOString().split('T')[0]}.csv`;
                      downloadCSV(records, filename, ['image_url']);
                      toast({ title: `Exported ${records.length} MSRP records to CSV` });
                    }}
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    disabled={!records?.length}
                  >
                    <Download className="h-4 w-4" /> Export CSV
                  </Button>
                  <Button onClick={() => setShowAddDialog(true)} variant="outline" size="sm" className="gap-1">
                    <Plus className="h-4 w-4" /> Add Record
                  </Button>
                  <Button
                    onClick={handleBulkGenerateImages}
                    disabled={bulkImageProgress?.running || missingImageCount === 0}
                    variant="outline"
                    size="sm"
                    className="gap-1"
                  >
                    {bulkImageProgress?.running ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                    {bulkImageProgress?.running ? 'Generating...' : `Bulk Generate Images (${missingImageCount})`}
                  </Button>
                  <Button
                    onClick={handleDiscoverNewModels}
                    disabled={discovering}
                    variant="outline"
                    size="sm"
                    className="gap-1"
                  >
                    {discovering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Compass className="h-4 w-4" />}
                    {discovering ? 'Discovering...' : 'Discover New Models'}
                  </Button>
                  <Button
                    onClick={handleBulkPopulate}
                    disabled={bulkPopulating}
                    size="sm"
                    className="gap-1"
                  >
                    {bulkPopulating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {bulkPopulating ? 'Populating...' : 'Bulk Populate with AI'}
                  </Button>
                </>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search make, model, variant..."
                value={searchTerm}
                onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                className="pl-9"
              />
            </div>
            <Select value={filterMake} onValueChange={v => { setFilterMake(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-[160px]"><SelectValue placeholder="All Makes" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Makes</SelectItem>
                {uniqueMakes.map(m => <SelectItem key={m} value={m}>{m}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterSource} onValueChange={v => { setFilterSource(v); setCurrentPage(1); }}>
              <SelectTrigger className="w-[140px]"><SelectValue placeholder="All Sources" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sources</SelectItem>
                {uniqueSources.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[60px]">Image</TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('make')}>
                    <div className="flex items-center gap-1">Make <ArrowUpDown className="h-3 w-3" /></div>
                  </TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('model')}>
                    <div className="flex items-center gap-1">Model <ArrowUpDown className="h-3 w-3" /></div>
                  </TableHead>
                  <TableHead>Variant</TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort('original_price_eur')}>
                    <div className="flex items-center gap-1 justify-end">MSRP (EUR) <ArrowUpDown className="h-3 w-3" /></div>
                  </TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('confidence_score')}>
                    <div className="flex items-center gap-1">Confidence <ArrowUpDown className="h-3 w-3" /></div>
                  </TableHead>
                  <TableHead className="cursor-pointer" onClick={() => toggleSort('source')}>
                    <div className="flex items-center gap-1">Source <ArrowUpDown className="h-3 w-3" /></div>
                  </TableHead>
                  <TableHead>Years</TableHead>
                  {isAdmin && <TableHead className="w-[80px]">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map(row => (
                  <TableRow
                    key={row.id}
                    className="cursor-pointer hover:bg-muted/50"
                    onClick={() => openEditDialog(row)}
                  >
                    <TableCell>
                      {row.image_url ? (
                        <img src={row.image_url} alt={`${row.make} ${row.model}`} className="w-10 h-10 object-cover rounded" loading="lazy" />
                      ) : (
                        <div className="w-10 h-10 bg-muted rounded flex items-center justify-center">
                          <Image className="h-4 w-4 text-muted-foreground" />
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{row.make}</TableCell>
                    <TableCell>{row.model}</TableCell>
                    <TableCell>{row.variant || '—'}</TableCell>
                    <TableCell className="text-right font-mono">€{row.original_price_eur.toLocaleString()}</TableCell>
                    <TableCell>{getConfidenceBadge(row.confidence_score)}</TableCell>
                    <TableCell>{getSourceBadge(row.source)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.year_from && row.year_to ? `${row.year_from}–${row.year_to}` : '—'}
                    </TableCell>
                    {isAdmin && (
                      <TableCell>
                        <div className="flex gap-1" onClick={e => e.stopPropagation()}>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => refreshRowMutation.mutate(row)}
                            disabled={refreshRowMutation.isPending}
                            title="Refresh with AI"
                          >
                            <RefreshCw className={`h-3 w-3 ${refreshRowMutation.isPending ? 'animate-spin' : ''}`} />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
                {paginated.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={isAdmin ? 9 : 8} className="text-center py-8 text-muted-foreground">
                      No MSRP records found. {isAdmin && 'Click "Bulk Populate with AI" to get started.'}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <Pagination>
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    className={currentPage === 1 ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  />
                </PaginationItem>
                {getPageNumbers().map((page, i) =>
                  page === 'ellipsis' ? (
                    <PaginationItem key={`ellipsis-${i}`}>
                      <PaginationEllipsis />
                    </PaginationItem>
                  ) : (
                    <PaginationItem key={page}>
                      <PaginationLink
                        isActive={currentPage === page}
                        onClick={() => setCurrentPage(page as number)}
                        className="cursor-pointer"
                      >
                        {page}
                      </PaginationLink>
                    </PaginationItem>
                  )
                )}
                <PaginationItem>
                  <PaginationNext
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    className={currentPage === totalPages ? 'pointer-events-none opacity-50' : 'cursor-pointer'}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}

          <div className="text-sm text-muted-foreground text-center">
            Showing {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filtered.length)} of {filtered.length} records
          </div>
        </CardContent>
      </Card>

      {/* Edit Record Dialog */}
      <Dialog open={!!editRecord} onOpenChange={(open) => { if (!open) setEditRecord(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="h-5 w-5" />
              Edit MSRP Record
            </DialogTitle>
            <DialogDescription>
              {editRecord?.make} {editRecord?.model} {editRecord?.variant ? `(${editRecord.variant})` : ''}
            </DialogDescription>
          </DialogHeader>

          {/* Image Section */}
          <div className="flex flex-col items-center gap-3">
            {editRecord?.image_url ? (
              <img
                src={editRecord.image_url}
                alt={`${editRecord.make} ${editRecord.model}`}
                className="w-full max-h-48 object-cover rounded-lg border"
              />
            ) : (
              <div className="w-full h-32 bg-muted rounded-lg flex items-center justify-center border">
                <Image className="h-8 w-8 text-muted-foreground" />
              </div>
            )}
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => editRecord && handleGenerateImage(editRecord)}
                disabled={generatingImageForId === editRecord?.id}
                className="gap-1"
              >
                {generatingImageForId === editRecord?.id ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Image className="h-4 w-4" />
                )}
                {editRecord?.image_url ? 'Regenerate Image' : 'Generate Image'}
              </Button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Make</Label>
              <Input value={editForm.make} onChange={e => setEditForm(f => ({ ...f, make: e.target.value }))} disabled={!isAdmin} />
            </div>
            <div>
              <Label>Model</Label>
              <Input value={editForm.model} onChange={e => setEditForm(f => ({ ...f, model: e.target.value }))} disabled={!isAdmin} />
            </div>
            <div>
              <Label>Variant</Label>
              <Input value={editForm.variant} onChange={e => setEditForm(f => ({ ...f, variant: e.target.value }))} disabled={!isAdmin} />
            </div>
            <div>
              <Label>MSRP (EUR)</Label>
              <Input type="number" value={editForm.price} onChange={e => setEditForm(f => ({ ...f, price: e.target.value }))} disabled={!isAdmin} />
            </div>
            <div>
              <Label>Year From</Label>
              <Input type="number" value={editForm.year_from} onChange={e => setEditForm(f => ({ ...f, year_from: e.target.value }))} disabled={!isAdmin} />
            </div>
            <div>
              <Label>Year To</Label>
              <Input type="number" value={editForm.year_to} onChange={e => setEditForm(f => ({ ...f, year_to: e.target.value }))} disabled={!isAdmin} />
            </div>
            <div>
              <Label>Confidence (0-1)</Label>
              <Input type="number" step="0.01" value={editForm.confidence_score} onChange={e => setEditForm(f => ({ ...f, confidence_score: e.target.value }))} disabled={!isAdmin} />
            </div>
            <div>
              <Label>Source</Label>
              <Input value={editRecord?.source || ''} disabled className="bg-muted" />
            </div>
          </div>
          <div>
            <Label>Source Details</Label>
            <Input value={editForm.source_details} onChange={e => setEditForm(f => ({ ...f, source_details: e.target.value }))} disabled={!isAdmin} />
          </div>

          <DialogFooter className="flex justify-between sm:justify-between">
            {isAdmin && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => editRecord && deleteMutation.mutate(editRecord.id)}
                disabled={deleteMutation.isPending}
              >
                {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Trash2 className="h-4 w-4 mr-1" />}
                Delete
              </Button>
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditRecord(null)}>Cancel</Button>
              {isAdmin && (
                <Button onClick={saveEditDialog} disabled={updateMutation.isPending || !editForm.make || !editForm.model || !editForm.price}>
                  {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                  Save Changes
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Record Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add MSRP Record</DialogTitle>
            <DialogDescription>Add a new manufacturer reference price manually.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Make</Label>
              <Input value={newRecord.make} onChange={e => setNewRecord(r => ({ ...r, make: e.target.value }))} placeholder="e.g. Mercedes-Benz" />
            </div>
            <div>
              <Label>Model</Label>
              <Input value={newRecord.model} onChange={e => setNewRecord(r => ({ ...r, model: e.target.value }))} placeholder="e.g. Tourismo" />
            </div>
            <div>
              <Label>Variant (optional)</Label>
              <Input value={newRecord.variant} onChange={e => setNewRecord(r => ({ ...r, variant: e.target.value }))} placeholder="e.g. RHD-L" />
            </div>
            <div>
              <Label>MSRP (EUR)</Label>
              <Input type="number" value={newRecord.price} onChange={e => setNewRecord(r => ({ ...r, price: e.target.value }))} placeholder="e.g. 320000" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button
              onClick={() => addMutation.mutate(newRecord)}
              disabled={!newRecord.make || !newRecord.model || !newRecord.price || addMutation.isPending}
            >
              {addMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Add Record
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

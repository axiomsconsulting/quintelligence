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
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  Search, RefreshCw, Trash2, Plus, Loader2, Image, ChevronLeft, ChevronRight,
  ArrowUpDown, Sparkles, Database as DatabaseIcon, BarChart3
} from 'lucide-react';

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
  const [editingCell, setEditingCell] = useState<{ id: string; field: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [newRecord, setNewRecord] = useState({ make: '', model: '', variant: '', price: '' });
  const [bulkPopulating, setBulkPopulating] = useState(false);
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

  // Inline edit mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, field, value }: { id: string; field: string; value: any }) => {
      const { error } = await supabase
        .from('original_selling_prices')
        .update({ [field]: value })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      setEditingCell(null);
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

  // Generate image for row
  const generateImageMutation = useMutation({
    mutationFn: async (row: MSRPRecord) => {
      const { data, error } = await supabase.functions.invoke('generate-stock-image', {
        body: { make: row.make, model: row.model, year: row.year_from || 2025 },
      });
      if (error) throw error;
      if (data?.imageUrl) {
        const { error: updateErr } = await supabase
          .from('original_selling_prices')
          .update({ image_url: data.imageUrl })
          .eq('id', row.id);
        if (updateErr) throw updateErr;
      }
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['msrp-records'] });
      toast({ title: 'Image generated' });
    },
    onError: (err: Error) => toast({ title: 'Image generation failed', description: err.message, variant: 'destructive' }),
  });

  // Bulk populate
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

  const startEdit = (id: string, field: string, currentValue: any) => {
    setEditingCell({ id, field });
    setEditValue(String(currentValue ?? ''));
  };

  const saveEdit = () => {
    if (!editingCell) return;
    let value: any = editValue;
    if (['original_price_eur', 'confidence_score', 'year_from', 'year_to'].includes(editingCell.field)) {
      value = parseFloat(editValue);
      if (isNaN(value)) return;
    }
    updateMutation.mutate({ id: editingCell.id, field: editingCell.field, value });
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
                {filtered.length} records — editable reference prices for valuation engine
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {isAdmin && (
                <>
                  <Button onClick={() => setShowAddDialog(true)} variant="outline" size="sm" className="gap-1">
                    <Plus className="h-4 w-4" /> Add Record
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
                  {isAdmin && <TableHead className="w-[140px]">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.map(row => (
                  <TableRow key={row.id}>
                    <TableCell>
                      {row.image_url ? (
                        <img src={row.image_url} alt={`${row.make} ${row.model}`} className="w-10 h-10 object-cover rounded" loading="lazy" />
                      ) : (
                        isAdmin ? (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-10 w-10"
                            onClick={() => generateImageMutation.mutate(row)}
                            disabled={generateImageMutation.isPending}
                          >
                            <Image className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        ) : (
                          <div className="w-10 h-10 bg-muted rounded flex items-center justify-center">
                            <Image className="h-4 w-4 text-muted-foreground" />
                          </div>
                        )
                      )}
                    </TableCell>
                    <TableCell className="font-medium">{row.make}</TableCell>
                    <TableCell>{row.model}</TableCell>
                    <TableCell>
                      {editingCell?.id === row.id && editingCell.field === 'variant' ? (
                        <Input
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          onBlur={saveEdit}
                          onKeyDown={e => e.key === 'Enter' && saveEdit()}
                          autoFocus
                          className="h-8 w-28"
                        />
                      ) : (
                        <span
                          className={isAdmin ? 'cursor-pointer hover:underline' : ''}
                          onClick={() => isAdmin && startEdit(row.id, 'variant', row.variant)}
                        >
                          {row.variant || '—'}
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right font-mono">
                      {editingCell?.id === row.id && editingCell.field === 'original_price_eur' ? (
                        <Input
                          type="number"
                          value={editValue}
                          onChange={e => setEditValue(e.target.value)}
                          onBlur={saveEdit}
                          onKeyDown={e => e.key === 'Enter' && saveEdit()}
                          autoFocus
                          className="h-8 w-32 text-right"
                        />
                      ) : (
                        <span
                          className={isAdmin ? 'cursor-pointer hover:underline' : ''}
                          onClick={() => isAdmin && startEdit(row.id, 'original_price_eur', row.original_price_eur)}
                        >
                          €{row.original_price_eur.toLocaleString()}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>{getConfidenceBadge(row.confidence_score)}</TableCell>
                    <TableCell>{getSourceBadge(row.source)}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {row.year_from && row.year_to ? `${row.year_from}–${row.year_to}` : '—'}
                    </TableCell>
                    {isAdmin && (
                      <TableCell>
                        <div className="flex gap-1">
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
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => deleteMutation.mutate(row.id)}
                            title="Delete"
                          >
                            <Trash2 className="h-3 w-3" />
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
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages} ({filtered.length} records)
              </span>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={currentPage === 1} onClick={() => setCurrentPage(p => p - 1)}>
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button variant="outline" size="sm" disabled={currentPage === totalPages} onClick={() => setCurrentPage(p => p + 1)}>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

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

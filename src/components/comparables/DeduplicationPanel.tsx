import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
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
import { 
  Copy,
  Merge,
  Trash2,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Search
} from 'lucide-react';

interface DuplicateGroup {
  key: string;
  matchType: 'vin' | 'exact_match' | 'similarity';
  records: Array<{
    id: string;
    make: string | null;
    model: string | null;
    year: number | null;
    mileage: number | null;
    price_eur: number | null;
    source_site: string;
    data_quality_score: number | null;
    vin?: string | null;
  }>;
  bestRecord: string; // ID of the record to keep
}

interface DeduplicationPanelProps {
  isAdmin: boolean;
}

export function DeduplicationPanel({ isAdmin }: DeduplicationPanelProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [showMergeDialog, setShowMergeDialog] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState<DuplicateGroup | null>(null);
  const [isScanning, setIsScanning] = useState(false);

  // Fetch and detect duplicates
  const { data: duplicates, isLoading, refetch } = useQuery({
    queryKey: ['duplicate-comparables'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('scraped_comparables')
        .select('id, make, model, year, mileage, price_eur, source_site, data_quality_score, vin')
        .order('data_quality_score', { ascending: false });
      
      if (error) throw error;
      if (!data) return [];

      const groups: DuplicateGroup[] = [];
      const processed = new Set<string>();

      // Group by VIN first (exact match)
      const byVin = new Map<string, typeof data>();
      data.forEach(record => {
        if (record.vin && record.vin.length >= 10) {
          const key = record.vin.toUpperCase();
          if (!byVin.has(key)) byVin.set(key, []);
          byVin.get(key)!.push(record);
        }
      });
      
      byVin.forEach((records, vin) => {
        if (records.length > 1) {
          records.forEach(r => processed.add(r.id));
          // Best record is the one with highest quality score
          const bestRecord = records.reduce((best, curr) => 
            (curr.data_quality_score || 0) > (best.data_quality_score || 0) ? curr : best
          );
          groups.push({
            key: `vin-${vin}`,
            matchType: 'vin',
            records,
            bestRecord: bestRecord.id,
          });
        }
      });

      // Group by exact make/model/year/price match
      const byExact = new Map<string, typeof data>();
      data.forEach(record => {
        if (processed.has(record.id)) return;
        if (record.make && record.model && record.year && record.price_eur) {
          const key = `${record.make.toLowerCase()}-${record.model.toLowerCase()}-${record.year}-${Math.round(record.price_eur / 1000)}`;
          if (!byExact.has(key)) byExact.set(key, []);
          byExact.get(key)!.push(record);
        }
      });

      byExact.forEach((records, key) => {
        if (records.length > 1) {
          records.forEach(r => processed.add(r.id));
          const bestRecord = records.reduce((best, curr) => 
            (curr.data_quality_score || 0) > (best.data_quality_score || 0) ? curr : best
          );
          groups.push({
            key: `exact-${key}`,
            matchType: 'exact_match',
            records,
            bestRecord: bestRecord.id,
          });
        }
      });

      // Group by similarity (make/model/year with similar price ±10%)
      const bySimilar = new Map<string, typeof data>();
      data.forEach(record => {
        if (processed.has(record.id)) return;
        if (record.make && record.model && record.year && record.price_eur) {
          const priceRange = Math.round(record.price_eur / 5000) * 5000; // Round to nearest 5k
          const key = `${record.make.toLowerCase()}-${record.model.toLowerCase()}-${record.year}-${priceRange}`;
          if (!bySimilar.has(key)) bySimilar.set(key, []);
          bySimilar.get(key)!.push(record);
        }
      });

      bySimilar.forEach((records, key) => {
        if (records.length > 1) {
          const bestRecord = records.reduce((best, curr) => 
            (curr.data_quality_score || 0) > (best.data_quality_score || 0) ? curr : best
          );
          groups.push({
            key: `similar-${key}`,
            matchType: 'similarity',
            records,
            bestRecord: bestRecord.id,
          });
        }
      });

      return groups;
    },
    enabled: isOpen,
  });

  // Merge duplicates mutation
  const mergeDuplicatesMutation = useMutation({
    mutationFn: async (group: DuplicateGroup) => {
      // Delete all records except the best one
      const idsToDelete = group.records
        .filter(r => r.id !== group.bestRecord)
        .map(r => r.id);

      const { error } = await supabase
        .from('scraped_comparables')
        .delete()
        .in('id', idsToDelete);

      if (error) throw error;
      return { deletedCount: idsToDelete.length, keptId: group.bestRecord };
    },
    onSuccess: (data) => {
      toast({
        title: 'Duplicates merged',
        description: `Removed ${data.deletedCount} duplicate records, kept best quality record.`,
      });
      setShowMergeDialog(false);
      setSelectedGroup(null);
      queryClient.invalidateQueries({ queryKey: ['duplicate-comparables'] });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Merge failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Merge all duplicates
  const mergeAllMutation = useMutation({
    mutationFn: async () => {
      if (!duplicates) return { totalDeleted: 0 };
      
      let totalDeleted = 0;
      for (const group of duplicates) {
        const idsToDelete = group.records
          .filter(r => r.id !== group.bestRecord)
          .map(r => r.id);

        const { error } = await supabase
          .from('scraped_comparables')
          .delete()
          .in('id', idsToDelete);

        if (error) throw error;
        totalDeleted += idsToDelete.length;
      }
      return { totalDeleted };
    },
    onSuccess: (data) => {
      toast({
        title: 'All duplicates merged',
        description: `Removed ${data.totalDeleted} duplicate records.`,
      });
      queryClient.invalidateQueries({ queryKey: ['duplicate-comparables'] });
      queryClient.invalidateQueries({ queryKey: ['scraped-comparables'] });
    },
    onError: (error: Error) => {
      toast({
        title: 'Merge failed',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  const handleScan = async () => {
    setIsScanning(true);
    await refetch();
    setIsScanning(false);
  };

  const totalDuplicates = duplicates?.reduce((sum, g) => sum + g.records.length - 1, 0) || 0;
  const vinMatches = duplicates?.filter(g => g.matchType === 'vin').length || 0;
  const exactMatches = duplicates?.filter(g => g.matchType === 'exact_match').length || 0;
  const similarMatches = duplicates?.filter(g => g.matchType === 'similarity').length || 0;

  const formatPrice = (price: number | null) => {
    if (!price) return '—';
    return new Intl.NumberFormat('en-EU', {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: 0,
    }).format(price);
  };

  const getMatchBadge = (type: string) => {
    switch (type) {
      case 'vin':
        return <Badge variant="destructive" className="text-xs">VIN Match</Badge>;
      case 'exact_match':
        return <Badge variant="default" className="text-xs">Exact Match</Badge>;
      case 'similarity':
        return <Badge variant="secondary" className="text-xs">Similar</Badge>;
      default:
        return null;
    }
  };

  return (
    <>
      <Card>
        <Collapsible open={isOpen} onOpenChange={setIsOpen}>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Copy className="h-5 w-5 text-amber-500" />
                  <div>
                    <CardTitle className="text-base">Deduplication</CardTitle>
                    <CardDescription className="text-xs">
                      Detect and merge duplicate bus listings
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {totalDuplicates > 0 && (
                    <Badge variant="destructive" className="gap-1">
                      <AlertTriangle className="h-3 w-3" />
                      {totalDuplicates} duplicates
                    </Badge>
                  )}
                  {totalDuplicates === 0 && isOpen && !isLoading && (
                    <Badge variant="outline" className="gap-1">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                      No duplicates
                    </Badge>
                  )}
                  {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </div>
            </CardHeader>
          </CollapsibleTrigger>

          <CollapsibleContent>
            <CardContent className="space-y-4 border-t pt-6">
              {/* Stats */}
              {duplicates && duplicates.length > 0 && (
                <div className="grid grid-cols-4 gap-4 p-4 rounded-lg border bg-muted/30">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-destructive">{totalDuplicates}</p>
                    <p className="text-xs text-muted-foreground">Total Duplicates</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">{vinMatches}</p>
                    <p className="text-xs text-muted-foreground">VIN Matches</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">{exactMatches}</p>
                    <p className="text-xs text-muted-foreground">Exact Matches</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">{similarMatches}</p>
                    <p className="text-xs text-muted-foreground">Similar Listings</p>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between">
                <Button
                  variant="outline"
                  onClick={handleScan}
                  disabled={isLoading || isScanning}
                >
                  {isScanning || isLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Scanning...
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4 mr-2" />
                      Scan for Duplicates
                    </>
                  )}
                </Button>

                {isAdmin && duplicates && duplicates.length > 0 && (
                  <Button
                    variant="destructive"
                    onClick={() => mergeAllMutation.mutate()}
                    disabled={mergeAllMutation.isPending}
                  >
                    {mergeAllMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Merging All...
                      </>
                    ) : (
                      <>
                        <Merge className="h-4 w-4 mr-2" />
                        Merge All ({totalDuplicates} records)
                      </>
                    )}
                  </Button>
                )}
              </div>

              {/* Duplicate Groups List */}
              {duplicates && duplicates.length > 0 && (
                <div className="space-y-3 max-h-[400px] overflow-y-auto">
                  {duplicates.slice(0, 20).map((group) => (
                    <div 
                      key={group.key}
                      className="rounded-lg border p-4 hover:bg-muted/30 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                          {getMatchBadge(group.matchType)}
                          <span className="font-medium">
                            {group.records[0].make} {group.records[0].model} ({group.records[0].year})
                          </span>
                          <Badge variant="outline" className="text-xs">
                            {group.records.length} records
                          </Badge>
                        </div>
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedGroup(group);
                              setShowMergeDialog(true);
                            }}
                          >
                            <Merge className="h-3 w-3 mr-1" />
                            Review & Merge
                          </Button>
                        )}
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Sources: {[...new Set(group.records.map(r => r.source_site))].join(', ')}
                        {' • '}
                        Prices: {group.records.map(r => formatPrice(r.price_eur)).join(', ')}
                      </div>
                    </div>
                  ))}
                  {duplicates.length > 20 && (
                    <p className="text-center text-sm text-muted-foreground py-2">
                      And {duplicates.length - 20} more duplicate groups...
                    </p>
                  )}
                </div>
              )}

              {/* Empty State */}
              {duplicates && duplicates.length === 0 && !isLoading && (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-12 w-12 text-green-500 mx-auto mb-3" />
                  <p className="font-medium">No duplicates found</p>
                  <p className="text-sm text-muted-foreground">
                    Your comparables database is clean!
                  </p>
                </div>
              )}
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {/* Merge Review Dialog */}
      <Dialog open={showMergeDialog} onOpenChange={setShowMergeDialog}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Merge className="h-5 w-5 text-primary" />
              Review Duplicate Records
            </DialogTitle>
            <DialogDescription>
              The record with the highest quality score will be kept. Other duplicates will be removed.
            </DialogDescription>
          </DialogHeader>
          
          {selectedGroup && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                {getMatchBadge(selectedGroup.matchType)}
                <span className="font-medium">
                  {selectedGroup.records[0].make} {selectedGroup.records[0].model}
                </span>
              </div>

              <div className="rounded-md border max-h-[300px] overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">Keep</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Year</TableHead>
                      <TableHead>Mileage</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Quality</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedGroup.records.map((record) => (
                      <TableRow 
                        key={record.id}
                        className={record.id === selectedGroup.bestRecord ? 'bg-green-50 dark:bg-green-950/30' : ''}
                      >
                        <TableCell>
                          {record.id === selectedGroup.bestRecord ? (
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                          ) : (
                            <Trash2 className="h-4 w-4 text-destructive" />
                          )}
                        </TableCell>
                        <TableCell className="font-medium">{record.source_site}</TableCell>
                        <TableCell>{record.year || '—'}</TableCell>
                        <TableCell>{record.mileage?.toLocaleString() || '—'} km</TableCell>
                        <TableCell>{formatPrice(record.price_eur)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Progress value={record.data_quality_score || 0} className="w-12 h-2" />
                            <span className="text-xs">{record.data_quality_score}%</span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs text-amber-800">
                  <strong>Note:</strong> {selectedGroup.records.length - 1} record(s) will be permanently deleted.
                  The record with the highest quality score ({selectedGroup.records.find(r => r.id === selectedGroup.bestRecord)?.data_quality_score}%) 
                  from {selectedGroup.records.find(r => r.id === selectedGroup.bestRecord)?.source_site} will be kept.
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMergeDialog(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={() => selectedGroup && mergeDuplicatesMutation.mutate(selectedGroup)}
              disabled={mergeDuplicatesMutation.isPending}
            >
              {mergeDuplicatesMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Merging...
                </>
              ) : (
                <>
                  <Merge className="h-4 w-4 mr-2" />
                  Merge Records
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

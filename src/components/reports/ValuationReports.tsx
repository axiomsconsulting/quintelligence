import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import { Download, FileText, Search, Calendar, Loader2, ArrowUpDown, ChevronDown, ChevronUp, Info, ChevronLeft, ChevronRight } from 'lucide-react';
import jsPDF from 'jspdf';
import { format } from 'date-fns';

interface BusData {
  make?: string;
  brand?: string;
  model?: string;
  year?: number;
  mileage?: number;
  vin?: string;
  euroNorm?: string;
  conditionRating?: number;
  scrapFlg?: boolean;
  kw?: number;
  height?: number;
}

interface InputData {
  busData?: BusData;
  // Legacy format - flat structure
  make?: string;
  brand?: string;
  model?: string;
  year?: number;
  mileage?: number;
  vin?: string;
  euroNorm?: string;
  conditionRating?: number;
}

interface ValuationLog {
  id: string;
  created_at: string;
  recommended_price: number;
  confidence_score: number | null;
  input_data: InputData;
  output_data: Record<string, unknown>;
  reasoning: string | null;
}

type SortField = 'created_at' | 'make' | 'model' | 'year' | 'recommended_price' | 'confidence_score';
type SortDirection = 'asc' | 'desc';

// Helper to extract bus data from either nested or flat structure
function extractBusData(inputData: InputData): BusData {
  if (inputData?.busData) {
    return inputData.busData;
  }
  // Legacy flat format
  return {
    make: inputData?.make || inputData?.brand,
    brand: inputData?.brand || inputData?.make,
    model: inputData?.model,
    year: inputData?.year,
    mileage: inputData?.mileage,
    vin: inputData?.vin,
    euroNorm: inputData?.euroNorm,
    conditionRating: inputData?.conditionRating,
  };
}

export function ValuationReports() {
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [isExportingAll, setIsExportingAll] = useState(false);
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 25;

  const { data: valuations, isLoading } = useQuery({
    queryKey: ['valuation-reports'],
    queryFn: async () => {
      // Batch-fetch all valuation logs to avoid 1000-row cap
      const allRows: ValuationLog[] = [];
      let from = 0;
      const batchSize = 1000;
      while (true) {
        const { data, error } = await supabase
          .from('valuation_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .range(from, from + batchSize - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        allRows.push(...(data as ValuationLog[]));
        if (data.length < batchSize) break;
        from += batchSize;
      }
      return allRows;
    },
  });

  const filteredAndSortedValuations = useMemo(() => {
    if (!valuations) return [];
    
    let filtered = valuations.filter((v) => {
      const busData = extractBusData(v.input_data);
      const searchLower = searchTerm.toLowerCase();
      const matchesSearch = 
        (busData.make || '').toLowerCase().includes(searchLower) ||
        (busData.brand || '').toLowerCase().includes(searchLower) ||
        (busData.model || '').toLowerCase().includes(searchLower) ||
        (busData.vin || '').toLowerCase().includes(searchLower);
      
      if (dateFilter === 'all') return matchesSearch;
      
      const date = new Date(v.created_at);
      const now = new Date();
      switch (dateFilter) {
        case 'today':
          return matchesSearch && date.toDateString() === now.toDateString();
        case 'week':
          const weekAgo = new Date();
          weekAgo.setDate(weekAgo.getDate() - 7);
          return matchesSearch && date >= weekAgo;
        case 'month':
          const monthAgo = new Date();
          monthAgo.setMonth(monthAgo.getMonth() - 1);
          return matchesSearch && date >= monthAgo;
        default:
          return matchesSearch;
      }
    });

    // Sort
    filtered.sort((a, b) => {
      const busDataA = extractBusData(a.input_data);
      const busDataB = extractBusData(b.input_data);
      
      let comparison = 0;
      switch (sortField) {
        case 'created_at':
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'make':
          comparison = (busDataA.make || busDataA.brand || '').localeCompare(busDataB.make || busDataB.brand || '');
          break;
        case 'model':
          comparison = (busDataA.model || '').localeCompare(busDataB.model || '');
          break;
        case 'year':
          comparison = (busDataA.year || 0) - (busDataB.year || 0);
          break;
        case 'recommended_price':
          comparison = a.recommended_price - b.recommended_price;
          break;
        case 'confidence_score':
          comparison = (a.confidence_score || 0) - (b.confidence_score || 0);
          break;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });

    return filtered;
  }, [valuations, searchTerm, dateFilter, sortField, sortDirection]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const toggleRowExpansion = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const SortableHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <TableHead 
      className="cursor-pointer hover:bg-muted/50 select-none"
      onClick={() => toggleSort(field)}
    >
      <div className="flex items-center gap-1">
        {children}
        <ArrowUpDown className={`h-3 w-3 ${sortField === field ? 'text-primary' : 'text-muted-foreground'}`} />
      </div>
    </TableHead>
  );

  const exportSingleValuation = async (valuation: ValuationLog) => {
    setExportingId(valuation.id);
    try {
      const busData = extractBusData(valuation.input_data);
      
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfWidth = 210;
      
      // Header
      pdf.setFontSize(20);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Valuation Report', pdfWidth / 2, 20, { align: 'center' });
      
      // Vehicle details
      const make = busData.make || busData.brand || 'Unknown';
      const model = busData.model || 'Unknown';
      const year = busData.year || 'N/A';
      
      pdf.setFontSize(14);
      pdf.setTextColor(60, 60, 60);
      pdf.text(`${year} ${make} ${model}`, pdfWidth / 2, 30, { align: 'center' });
      
      if (busData.vin) {
        pdf.setFontSize(10);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`VIN: ${busData.vin}`, pdfWidth / 2, 38, { align: 'center' });
      }
      
      // Date
      pdf.setFontSize(9);
      pdf.text(`Generated: ${format(new Date(valuation.created_at), 'PPpp')}`, pdfWidth / 2, 46, { align: 'center' });
      
      // Divider
      pdf.setDrawColor(200, 200, 200);
      pdf.line(20, 52, pdfWidth - 20, 52);
      
      // Price section
      pdf.setFontSize(16);
      pdf.setTextColor(0, 100, 0);
      pdf.text(`Recommended Price: €${valuation.recommended_price.toLocaleString()}`, 20, 65);
      
      if (valuation.confidence_score) {
        pdf.setFontSize(12);
        pdf.setTextColor(60, 60, 60);
        pdf.text(`Confidence: ${(valuation.confidence_score * 100).toFixed(0)}%`, 20, 75);
      }
      
      // Details
      let yPos = 90;
      pdf.setFontSize(12);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Vehicle Details', 20, yPos);
      
      yPos += 10;
      pdf.setFontSize(10);
      pdf.setTextColor(60, 60, 60);
      
      const details = [
        ['Make', make],
        ['Model', model],
        ['Year', String(year)],
        ['Mileage', busData.mileage ? `${Number(busData.mileage).toLocaleString()} km` : 'N/A'],
        ['Euro Norm', busData.euroNorm || 'N/A'],
        ['Condition', busData.conditionRating ? `${busData.conditionRating}/10` : 'N/A'],
        ['VIN', busData.vin || 'N/A'],
      ];
      
      details.forEach(([label, value]) => {
        pdf.text(`${label}: ${value}`, 25, yPos);
        yPos += 8;
      });
      
      // Reasoning
      if (valuation.reasoning) {
        yPos += 10;
        pdf.setFontSize(12);
        pdf.setTextColor(0, 0, 0);
        pdf.text('AI Analysis', 20, yPos);
        
        yPos += 8;
        pdf.setFontSize(9);
        pdf.setTextColor(80, 80, 80);
        const reasoningLines = pdf.splitTextToSize(valuation.reasoning, pdfWidth - 40);
        pdf.text(reasoningLines, 20, yPos);
      }
      
      // Footer
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text('ML-Powered Valuation • BusValue Platform', pdfWidth / 2, 285, { align: 'center' });
      
      pdf.save(`valuation-${make}-${valuation.id.slice(0, 8)}.pdf`);
      toast.success('Report exported successfully');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export report');
    } finally {
      setExportingId(null);
    }
  };

  const exportAllValuations = async () => {
    if (!filteredAndSortedValuations?.length) {
      toast.error('No valuations to export');
      return;
    }
    
    setIsExportingAll(true);
    try {
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
      const pdfWidth = 297;
      
      // Title page
      pdf.setFontSize(24);
      pdf.text('Valuation Reports Summary', pdfWidth / 2, 80, { align: 'center' });
      pdf.setFontSize(12);
      pdf.setTextColor(100, 100, 100);
      pdf.text(`${filteredAndSortedValuations.length} valuations • Generated ${format(new Date(), 'PPpp')}`, pdfWidth / 2, 95, { align: 'center' });
      
      // Table header
      pdf.addPage();
      let yPos = 20;
      pdf.setFontSize(10);
      pdf.setTextColor(0, 0, 0);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Date', 15, yPos);
      pdf.text('Make', 50, yPos);
      pdf.text('Model', 100, yPos);
      pdf.text('Year', 150, yPos);
      pdf.text('Mileage', 175, yPos);
      pdf.text('Price (€)', 210, yPos);
      pdf.text('Confidence', 250, yPos);
      
      pdf.setFont('helvetica', 'normal');
      yPos += 8;
      
      filteredAndSortedValuations.forEach((v) => {
        if (yPos > 190) {
          pdf.addPage();
          yPos = 20;
        }
        
        const busData = extractBusData(v.input_data);
        pdf.setFontSize(9);
        pdf.text(format(new Date(v.created_at), 'dd/MM/yy'), 15, yPos);
        pdf.text((busData.make || busData.brand || 'Unknown').slice(0, 20), 50, yPos);
        pdf.text((busData.model || 'Unknown').slice(0, 20), 100, yPos);
        pdf.text(String(busData.year || 'N/A'), 150, yPos);
        pdf.text(busData.mileage ? `${Number(busData.mileage).toLocaleString()}` : 'N/A', 175, yPos);
        pdf.text(v.recommended_price.toLocaleString(), 210, yPos);
        pdf.text(v.confidence_score ? `${(v.confidence_score * 100).toFixed(0)}%` : 'N/A', 250, yPos);
        
        yPos += 7;
      });
      
      pdf.save(`valuation-summary-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
      toast.success(`Exported ${filteredAndSortedValuations.length} valuations`);
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export reports');
    } finally {
      setIsExportingAll(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-full max-w-md" />
        <Skeleton className="h-[400px] w-full" />
      </div>
    );
  }

  // Pagination
  const totalPages = Math.ceil((filteredAndSortedValuations?.length || 0) / itemsPerPage);
  const paginatedValuations = filteredAndSortedValuations?.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  ) || [];

  // Reset page when filters change
  const handleSearch = (v: string) => { setSearchTerm(v); setCurrentPage(1); };
  const handleDateFilter = (v: string) => { setDateFilter(v); setCurrentPage(1); };

  return (
    <div className="space-y-6">
      {/* Section description */}
      <div className="flex items-start gap-3 p-4 rounded-lg bg-muted/50 border">
        <Info className="w-5 h-5 text-muted-foreground shrink-0 mt-0.5" />
        <div className="text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Valuation Reports</p>
          <p className="mt-1">
            The complete ledger of every reserve-price valuation performed on the platform. Each row links
            to the same valuation record shown on the Dashboard — click to expand technical details and AI
            reasoning, or export individual or bulk PDF reports for stakeholder review.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by make, model, or VIN..."
            value={searchTerm}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={dateFilter} onValueChange={handleDateFilter}>
          <SelectTrigger className="w-[180px]">
            <Calendar className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Filter by date" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="week">Last 7 Days</SelectItem>
            <SelectItem value="month">Last 30 Days</SelectItem>
          </SelectContent>
        </Select>
        <Button 
          variant="outline" 
          onClick={exportAllValuations}
          disabled={isExportingAll || !filteredAndSortedValuations?.length}
          className="gap-2"
        >
          {isExportingAll ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Export All ({filteredAndSortedValuations?.length || 0})
        </Button>
      </div>

      {/* Results */}
      {!filteredAndSortedValuations?.length ? (
        <Card className="p-12 text-center">
          <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No valuations found</h3>
          <p className="text-muted-foreground">Try adjusting your search or date filters</p>
        </Card>
      ) : (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Valuation History</CardTitle>
            <CardDescription>
              {filteredAndSortedValuations.length} valuations • Page {currentPage} of {totalPages || 1} • Click a row to expand details
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-10"></TableHead>
                    <SortableHeader field="created_at">Date</SortableHeader>
                    <SortableHeader field="make">Make</SortableHeader>
                    <SortableHeader field="model">Model</SortableHeader>
                    <SortableHeader field="year">Year</SortableHeader>
                    <TableHead>Mileage</TableHead>
                    <SortableHeader field="recommended_price">Price</SortableHeader>
                    <SortableHeader field="confidence_score">Confidence</SortableHeader>
                    <TableHead className="w-24">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedValuations.map((valuation) => {
                    const busData = extractBusData(valuation.input_data);
                    const isExpanded = expandedRows.has(valuation.id);
                    const make = busData.make || busData.brand || 'Unknown';
                    const model = busData.model || 'Unknown';
                    
                    return (
                      <>
                        <TableRow 
                          key={valuation.id}
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => toggleRowExpansion(valuation.id)}
                        >
                          <TableCell className="py-2">
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            )}
                          </TableCell>
                          <TableCell className="py-2 text-sm">
                            {format(new Date(valuation.created_at), 'dd MMM yyyy')}
                          </TableCell>
                          <TableCell className="py-2 font-medium">{make}</TableCell>
                          <TableCell className="py-2">{model}</TableCell>
                          <TableCell className="py-2">{busData.year || 'N/A'}</TableCell>
                          <TableCell className="py-2">
                            {busData.mileage ? `${Number(busData.mileage).toLocaleString()} km` : 'N/A'}
                          </TableCell>
                          <TableCell className="py-2 font-semibold text-primary">
                            €{valuation.recommended_price.toLocaleString()}
                          </TableCell>
                          <TableCell className="py-2">
                            {valuation.confidence_score ? (
                              <Badge variant={valuation.confidence_score > 0.8 ? 'default' : valuation.confidence_score > 0.6 ? 'secondary' : 'outline'}>
                                {(valuation.confidence_score * 100).toFixed(0)}%
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">N/A</span>
                            )}
                          </TableCell>
                          <TableCell className="py-2">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              className="gap-1 h-7 text-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                exportSingleValuation(valuation);
                              }}
                              disabled={exportingId === valuation.id}
                            >
                              {exportingId === valuation.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Download className="w-3 h-3" />
                              )}
                              PDF
                            </Button>
                          </TableCell>
                        </TableRow>
                        {isExpanded && (
                          <TableRow key={`${valuation.id}-details`} className="bg-muted/30">
                            <TableCell colSpan={9} className="py-4">
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 px-4">
                                <div>
                                  <h4 className="font-medium text-sm mb-2">Vehicle Details</h4>
                                  <div className="space-y-1 text-sm text-muted-foreground">
                                    <p>VIN: {busData.vin || 'N/A'}</p>
                                    <p>Euro Norm: {busData.euroNorm || 'N/A'}</p>
                                    <p>Condition: {busData.conditionRating ? `${busData.conditionRating}/10` : 'N/A'}</p>
                                    {busData.scrapFlg && (
                                      <Badge variant="destructive" className="mt-1">Scrap</Badge>
                                    )}
                                  </div>
                                </div>
                                <div className="md:col-span-2">
                                  <h4 className="font-medium text-sm mb-2">AI Analysis</h4>
                                  <p className="text-sm text-muted-foreground">
                                    {valuation.reasoning || 'No analysis available'}
                                  </p>
                                </div>
                              </div>
                            </TableCell>
                          </TableRow>
                        )}
                      </>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-6 py-4 border-t">
                <p className="text-sm text-muted-foreground">
                  Showing {((currentPage - 1) * itemsPerPage) + 1}–{Math.min(currentPage * itemsPerPage, filteredAndSortedValuations.length)} of {filteredAndSortedValuations.length}
                </p>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    const startPage = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
                    const page = startPage + i;
                    if (page > totalPages) return null;
                    return (
                      <Button key={page} variant={currentPage === page ? 'default' : 'outline'} size="sm" onClick={() => setCurrentPage(page)} className="w-9">
                        {page}
                      </Button>
                    );
                  })}
                  <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

import { useState, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';
import { Download, FileText, Search, Filter, Calendar, Loader2 } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { format } from 'date-fns';

interface ValuationLog {
  id: string;
  created_at: string;
  recommended_price: number;
  confidence_score: number | null;
  input_data: Record<string, unknown>;
  output_data: Record<string, unknown>;
  reasoning: string | null;
}

export function ValuationReports() {
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [exportingId, setExportingId] = useState<string | null>(null);
  const [isExportingAll, setIsExportingAll] = useState(false);

  const { data: valuations, isLoading } = useQuery({
    queryKey: ['valuation-reports'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('valuation_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;
      return data as ValuationLog[];
    },
  });

  const filteredValuations = valuations?.filter((v) => {
    const inputData = v.input_data as Record<string, unknown>;
    const matchesSearch = 
      (inputData?.brand as string || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inputData?.model as string || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (inputData?.vin as string || '').toLowerCase().includes(searchTerm.toLowerCase());
    
    if (dateFilter === 'all') return matchesSearch;
    
    const date = new Date(v.created_at);
    const now = new Date();
    switch (dateFilter) {
      case 'today':
        return matchesSearch && date.toDateString() === now.toDateString();
      case 'week':
        const weekAgo = new Date(now.setDate(now.getDate() - 7));
        return matchesSearch && date >= weekAgo;
      case 'month':
        const monthAgo = new Date(now.setMonth(now.getMonth() - 1));
        return matchesSearch && date >= monthAgo;
      default:
        return matchesSearch;
    }
  });

  const exportSingleValuation = async (valuation: ValuationLog) => {
    setExportingId(valuation.id);
    try {
      const inputData = valuation.input_data as Record<string, unknown>;
      const outputData = valuation.output_data as Record<string, unknown>;
      
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfWidth = 210;
      
      // Header
      pdf.setFontSize(20);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Valuation Report', pdfWidth / 2, 20, { align: 'center' });
      
      // Vehicle details
      pdf.setFontSize(14);
      pdf.setTextColor(60, 60, 60);
      pdf.text(`${inputData?.year || 'N/A'} ${inputData?.brand || 'Unknown'} ${inputData?.model || 'Unknown'}`, pdfWidth / 2, 30, { align: 'center' });
      
      if (inputData?.vin) {
        pdf.setFontSize(10);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`VIN: ${inputData.vin}`, pdfWidth / 2, 38, { align: 'center' });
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
        ['Brand', inputData?.brand || 'N/A'],
        ['Model', inputData?.model || 'N/A'],
        ['Year', inputData?.year || 'N/A'],
        ['Mileage', inputData?.mileage ? `${Number(inputData.mileage).toLocaleString()} km` : 'N/A'],
        ['Euro Norm', inputData?.euroNorm || 'N/A'],
        ['Condition', inputData?.conditionRating || 'N/A'],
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
      
      pdf.save(`valuation-${inputData?.brand || 'unknown'}-${valuation.id.slice(0, 8)}.pdf`);
      toast.success('Report exported successfully');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export report');
    } finally {
      setExportingId(null);
    }
  };

  const exportAllValuations = async () => {
    if (!filteredValuations?.length) {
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
      pdf.text(`${filteredValuations.length} valuations • Generated ${format(new Date(), 'PPpp')}`, pdfWidth / 2, 95, { align: 'center' });
      
      // Table header
      pdf.addPage();
      let yPos = 20;
      pdf.setFontSize(10);
      pdf.setTextColor(0, 0, 0);
      pdf.setFont('helvetica', 'bold');
      pdf.text('Date', 15, yPos);
      pdf.text('Vehicle', 55, yPos);
      pdf.text('Year', 130, yPos);
      pdf.text('Mileage', 155, yPos);
      pdf.text('Price (€)', 195, yPos);
      pdf.text('Confidence', 240, yPos);
      
      pdf.setFont('helvetica', 'normal');
      yPos += 8;
      
      filteredValuations.forEach((v, index) => {
        if (yPos > 190) {
          pdf.addPage();
          yPos = 20;
        }
        
        const inputData = v.input_data as Record<string, unknown>;
        pdf.setFontSize(9);
        pdf.text(format(new Date(v.created_at), 'dd/MM/yy'), 15, yPos);
        pdf.text(`${inputData?.brand || 'N/A'} ${inputData?.model || 'N/A'}`.slice(0, 30), 55, yPos);
        pdf.text(String(inputData?.year || 'N/A'), 130, yPos);
        pdf.text(inputData?.mileage ? `${Number(inputData.mileage).toLocaleString()}` : 'N/A', 155, yPos);
        pdf.text(v.recommended_price.toLocaleString(), 195, yPos);
        pdf.text(v.confidence_score ? `${(v.confidence_score * 100).toFixed(0)}%` : 'N/A', 240, yPos);
        
        yPos += 7;
      });
      
      pdf.save(`valuation-summary-${format(new Date(), 'yyyy-MM-dd')}.pdf`);
      toast.success(`Exported ${filteredValuations.length} valuations`);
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by brand, model, or VIN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={dateFilter} onValueChange={setDateFilter}>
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
          disabled={isExportingAll || !filteredValuations?.length}
          className="gap-2"
        >
          {isExportingAll ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Export All ({filteredValuations?.length || 0})
        </Button>
      </div>

      {/* Results */}
      {!filteredValuations?.length ? (
        <Card className="p-12 text-center">
          <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium">No valuations found</h3>
          <p className="text-muted-foreground">Try adjusting your search or date filters</p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredValuations.map((valuation) => {
            const inputData = valuation.input_data as Record<string, unknown>;
            return (
              <Card key={valuation.id} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-base">
                        {String(inputData?.brand || 'Unknown')} {String(inputData?.model || 'Unknown')}
                      </CardTitle>
                      <CardDescription>
                        {String(inputData?.year || 'N/A')} • {inputData?.mileage ? `${Number(inputData.mileage).toLocaleString()} km` : 'N/A'}
                      </CardDescription>
                    </div>
                    {valuation.confidence_score && (
                      <Badge variant={valuation.confidence_score > 0.8 ? 'default' : valuation.confidence_score > 0.6 ? 'secondary' : 'outline'}>
                        {(valuation.confidence_score * 100).toFixed(0)}%
                      </Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <p className="text-2xl font-bold text-primary">
                      €{valuation.recommended_price.toLocaleString()}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(valuation.created_at), 'PPp')}
                    </p>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="w-full gap-2"
                    onClick={() => exportSingleValuation(valuation)}
                    disabled={exportingId === valuation.id}
                  >
                    {exportingId === valuation.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    Export PDF
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

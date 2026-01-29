import { useState } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Download, Loader2 } from 'lucide-react';
import { ValuationResult } from '@/lib/valuation-engine/calculator';

interface ValuationExportProps {
  targetRef: React.RefObject<HTMLDivElement>;
  valuation: ValuationResult;
  busDetails: {
    brand: string;
    model: string;
    year: number;
    vin?: string;
  };
}

export function ValuationExport({ targetRef, valuation, busDetails }: ValuationExportProps) {
  const [isExporting, setIsExporting] = useState(false);

  const exportAsPDF = async () => {
    if (!targetRef.current) {
      toast.error('Nothing to export');
      return;
    }

    setIsExporting(true);
    try {
      // Create a clone of the target element to modify for export
      const canvas = await html2canvas(targetRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        logging: false,
        useCORS: true,
        allowTaint: true,
      });

      const imgData = canvas.toDataURL('image/png');
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;

      // Calculate PDF dimensions
      const pdfWidth = 210; // A4 width in mm
      const pdfHeight = 297; // A4 height in mm
      
      const ratio = Math.min((pdfWidth - 20) / imgWidth, (pdfHeight - 60) / imgHeight);
      const scaledWidth = imgWidth * ratio;
      const scaledHeight = imgHeight * ratio;

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // Add header
      pdf.setFontSize(20);
      pdf.setTextColor(0, 0, 0);
      pdf.text('Valuation Report', pdfWidth / 2, 15, { align: 'center' });
      
      // Add bus details
      pdf.setFontSize(14);
      pdf.setTextColor(60, 60, 60);
      pdf.text(`${busDetails.year} ${busDetails.brand} ${busDetails.model}`, pdfWidth / 2, 24, { align: 'center' });
      
      if (busDetails.vin) {
        pdf.setFontSize(10);
        pdf.setTextColor(100, 100, 100);
        pdf.text(`VIN: ${busDetails.vin}`, pdfWidth / 2, 30, { align: 'center' });
      }

      // Add generation date
      pdf.setFontSize(9);
      pdf.setTextColor(120, 120, 120);
      pdf.text(`Generated on ${new Date().toLocaleDateString('en-GB', { 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })}`, pdfWidth / 2, 36, { align: 'center' });

      // Add divider line
      pdf.setDrawColor(200, 200, 200);
      pdf.line(20, 40, pdfWidth - 20, 40);

      // Add the valuation content image
      const xOffset = (pdfWidth - scaledWidth) / 2;
      pdf.addImage(imgData, 'PNG', xOffset, 45, scaledWidth, scaledHeight);

      // Add footer with ML indicator
      const footerY = pdfHeight - 15;
      pdf.setFontSize(8);
      pdf.setTextColor(100, 100, 100);
      pdf.text('ML-Powered Valuation • Based on historical auction data analysis', pdfWidth / 2, footerY, { align: 'center' });
      
      // Add key metrics summary on last page or new page if needed
      if (45 + scaledHeight + 40 > pdfHeight) {
        pdf.addPage();
        addMetricsSummary(pdf, valuation, 20);
      } else {
        addMetricsSummary(pdf, valuation, 45 + scaledHeight + 10);
      }

      // Save
      const filename = `valuation-${busDetails.brand}-${busDetails.model}-${Date.now()}.pdf`;
      pdf.save(filename);

      toast.success('Valuation exported as PDF');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export PDF');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <Button 
      onClick={exportAsPDF} 
      variant="outline" 
      className="gap-2" 
      disabled={isExporting}
    >
      {isExporting ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Download className="w-4 h-4" />
      )}
      Export to PDF
    </Button>
  );
}

function addMetricsSummary(pdf: jsPDF, valuation: ValuationResult, startY: number) {
  const pdfWidth = 210;
  
  pdf.setFontSize(12);
  pdf.setTextColor(0, 0, 0);
  pdf.text('Valuation Summary', 20, startY);
  
  pdf.setFontSize(10);
  pdf.setTextColor(60, 60, 60);
  
  const metrics = [
    { label: 'Estimated Market Value', value: `€${valuation.recommendedReservePrice.toLocaleString()}` },
    { label: 'Suggested Reserve', value: `€${valuation.recommendedStartingPrice.toLocaleString()}` },
    { label: 'Buy It Now Price', value: `€${valuation.recommendedBuyItNowPrice.toLocaleString()}` },
    { label: 'Confidence Score', value: `${(valuation.confidenceScore * 100).toFixed(0)}%` },
  ];
  
  let yPos = startY + 8;
  metrics.forEach((metric) => {
    pdf.text(metric.label + ':', 20, yPos);
    pdf.setTextColor(0, 0, 0);
    pdf.text(metric.value, pdfWidth - 20, yPos, { align: 'right' });
    pdf.setTextColor(60, 60, 60);
    yPos += 6;
  });
  
  // Add factor contributions
  if (valuation.factors && valuation.factors.length > 0) {
    yPos += 6;
    pdf.setFontSize(11);
    pdf.setTextColor(0, 0, 0);
    pdf.text('Price Factor Contributions (from Original MSRP)', 20, yPos);
    
    pdf.setFontSize(9);
    yPos += 6;
    
    valuation.factors.slice(0, 8).forEach((factor) => {
      if (factor.currencyContribution !== undefined) {
        const contribution = factor.currencyContribution > 0 
          ? `+€${factor.currencyContribution.toLocaleString()}` 
          : `-€${Math.abs(factor.currencyContribution).toLocaleString()}`;
        
        pdf.setTextColor(60, 60, 60);
        pdf.text(`• ${factor.name}`, 22, yPos);
        
        pdf.setTextColor(factor.currencyContribution > 0 ? 0 : 180, factor.currencyContribution > 0 ? 128 : 0, 0);
        pdf.text(contribution, pdfWidth - 20, yPos, { align: 'right' });
        yPos += 5;
      }
    });
  }
}

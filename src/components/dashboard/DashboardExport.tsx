import { useState, useRef } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { Download, FileImage, FileText, Loader2 } from 'lucide-react';

interface DashboardExportProps {
  targetRef: React.RefObject<HTMLDivElement>;
  filename?: string;
}

export function DashboardExport({ targetRef, filename = 'ml-dashboard-report' }: DashboardExportProps) {
  const [isExporting, setIsExporting] = useState(false);

  const exportAsPNG = async () => {
    if (!targetRef.current) {
      toast.error('Nothing to export');
      return;
    }

    setIsExporting(true);
    try {
      const canvas = await html2canvas(targetRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        logging: false,
        useCORS: true,
        allowTaint: true,
      });

      const link = document.createElement('a');
      link.download = `${filename}-${new Date().toISOString().split('T')[0]}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();

      toast.success('Dashboard exported as PNG');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export as PNG');
    } finally {
      setIsExporting(false);
    }
  };

  const exportAsPDF = async () => {
    if (!targetRef.current) {
      toast.error('Nothing to export');
      return;
    }

    setIsExporting(true);
    try {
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

      // Calculate PDF dimensions (A4 landscape for dashboards)
      const pdfWidth = 297; // A4 landscape width in mm
      const pdfHeight = 210; // A4 landscape height in mm
      
      const ratio = Math.min(pdfWidth / imgWidth, pdfHeight / imgHeight);
      const scaledWidth = imgWidth * ratio;
      const scaledHeight = imgHeight * ratio;

      // Create PDF with appropriate orientation
      const pdf = new jsPDF({
        orientation: scaledWidth > scaledHeight ? 'landscape' : 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      // Center the image
      const xOffset = (pdf.internal.pageSize.getWidth() - scaledWidth) / 2;
      const yOffset = 10;

      // Add title
      pdf.setFontSize(16);
      pdf.text('ML Training Dashboard Report', pdf.internal.pageSize.getWidth() / 2, 15, { align: 'center' });
      
      pdf.setFontSize(10);
      pdf.setTextColor(100);
      pdf.text(`Generated on ${new Date().toLocaleDateString()}`, pdf.internal.pageSize.getWidth() / 2, 22, { align: 'center' });

      // Add the dashboard image
      pdf.addImage(imgData, 'PNG', xOffset, 30, scaledWidth * 0.9, scaledHeight * 0.9);

      // Save
      pdf.save(`${filename}-${new Date().toISOString().split('T')[0]}.pdf`);

      toast.success('Dashboard exported as PDF');
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Failed to export as PDF');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="gap-2" disabled={isExporting}>
          {isExporting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={exportAsPNG} className="gap-2">
          <FileImage className="w-4 h-4" />
          Export as PNG
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsPDF} className="gap-2">
          <FileText className="w-4 h-4" />
          Export as PDF
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

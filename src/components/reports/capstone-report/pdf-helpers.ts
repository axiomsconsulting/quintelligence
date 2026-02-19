/**
 * PDF Helper Functions for Capstone Report
 */
import jsPDF from 'jspdf';

export function addWrappedText(doc: jsPDF, text: string, x: number, y: number, maxWidth: number, lineHeight: number): number {
  const lines = doc.splitTextToSize(text, maxWidth);
  for (const line of lines) {
    if (y > 270) {
      doc.addPage();
      y = 20;
    }
    doc.text(line, x, y);
    y += lineHeight;
  }
  return y;
}

export function addSectionTitle(doc: jsPDF, title: string, margin: number, y: number): number {
  if (y > 240) { doc.addPage(); y = 20; }
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(title, margin, y);
  doc.setFont('helvetica', 'normal');
  y += 10;
  doc.setFontSize(10);
  return y;
}

export function addSubsectionTitle(doc: jsPDF, title: string, margin: number, y: number): number {
  if (y > 255) { doc.addPage(); y = 20; }
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(title, margin, y);
  doc.setFont('helvetica', 'normal');
  y += 8;
  doc.setFontSize(10);
  return y;
}

export function addTableRow(doc: jsPDF, cols: string[], colWidths: number[], margin: number, y: number, bold = false): number {
  if (y > 270) { doc.addPage(); y = 20; }
  doc.setFontSize(8);
  if (bold) doc.setFont('helvetica', 'bold');
  let x = margin;
  for (let i = 0; i < cols.length; i++) {
    const lines = doc.splitTextToSize(cols[i], colWidths[i] - 2);
    doc.text(lines[0] || '', x, y);
    x += colWidths[i];
  }
  if (bold) doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  return y + 5;
}

export function checkPageBreak(doc: jsPDF, y: number, needed: number): number {
  if (y + needed > 275) {
    doc.addPage();
    return 20;
  }
  return y;
}

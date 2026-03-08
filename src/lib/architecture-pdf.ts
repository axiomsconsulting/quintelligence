import jsPDF from 'jspdf';

const MARGIN = 20;
const PAGE_W = 210;
const PAGE_H = 297;
const CONTENT_W = PAGE_W - MARGIN * 2;
const FOOTER_TEXT = 'Quintelligence  |  Rome Business School  |  March 2026';

function addFooter(doc: jsPDF) {
  doc.setFontSize(8);
  doc.setTextColor(140, 140, 140);
  doc.text(FOOTER_TEXT, PAGE_W / 2, PAGE_H - 10, { align: 'center' });
  doc.setDrawColor(200, 200, 200);
  doc.line(MARGIN, PAGE_H - 15, PAGE_W - MARGIN, PAGE_H - 15);
}

function drawBox(
  doc: jsPDF,
  x: number, y: number, w: number, h: number,
  title: string, items: string[],
  borderColor: [number, number, number],
  fillColor: [number, number, number]
) {
  doc.setFillColor(...fillColor);
  doc.setDrawColor(...borderColor);
  doc.setLineWidth(0.6);
  doc.roundedRect(x, y, w, h, 3, 3, 'FD');

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(40, 40, 40);
  doc.text(title, x + w / 2, y + 10, { align: 'center' });

  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  items.forEach((item, i) => {
    doc.text(`• ${item}`, x + 6, y + 18 + i * 5.5);
  });
}

function drawArrow(doc: jsPDF, x1: number, y1: number, x2: number, y2: number, label?: string) {
  doc.setDrawColor(100, 100, 100);
  doc.setLineWidth(0.5);
  doc.line(x1, y1, x2, y2);
  // arrowhead
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const headLen = 3;
  doc.line(x2, y2, x2 - headLen * Math.cos(angle - 0.4), y2 - headLen * Math.sin(angle - 0.4));
  doc.line(x2, y2, x2 - headLen * Math.cos(angle + 0.4), y2 - headLen * Math.sin(angle + 0.4));
  if (label) {
    doc.setFontSize(7);
    doc.setTextColor(120, 120, 120);
    doc.text(label, (x1 + x2) / 2, (y1 + y2) / 2 - 2, { align: 'center' });
  }
}

function page1Title(doc: jsPDF) {
  doc.setFontSize(28);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 30, 30);
  doc.text('Quintelligence', PAGE_W / 2, 80, { align: 'center' });

  doc.setFontSize(16);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  doc.text('System Architecture Document', PAGE_W / 2, 95, { align: 'center' });

  doc.setDrawColor(59, 130, 246);
  doc.setLineWidth(1);
  doc.line(60, 105, 150, 105);

  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  const meta = [
    'AI-Driven Reserve-Price Engine for Pre-Owned Buses',
    '',
    'Rome Business School — MBA Capstone Project',
    'March 2026',
    '',
    'Contributors:',
    'S. Kashyap  •  L. Volschenk  •  A. Heckroodt  •  T. Patel  •  G. Celestre',
  ];
  meta.forEach((line, i) => {
    if (line === '') return;
    doc.setFont('helvetica', line.startsWith('Contributors') ? 'bold' : 'normal');
    doc.text(line, PAGE_W / 2, 120 + i * 7, { align: 'center' });
  });

  doc.setFontSize(9);
  doc.setTextColor(140, 140, 140);
  doc.text('Built with Lovable (lovable.dev)', PAGE_W / 2, 200, { align: 'center' });
  addFooter(doc);
}

function page2Architecture(doc: jsPDF) {
  doc.addPage();
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 30, 30);
  doc.text('Three-Tier Architecture Overview', MARGIN, 25);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('Presentation → Application → Data layers with clear separation of concerns', MARGIN, 33);

  const boxW = CONTENT_W;
  const boxH = 55;
  const startY = 45;
  const gap = 20;

  // Frontend
  drawBox(doc, MARGIN, startY, boxW, boxH,
    'PRESENTATION LAYER — Frontend',
    [
      'React 18 + TypeScript single-page application',
      'shadcn/ui component library with custom theme system',
      'Client-side valuation engine (calculator.ts, fleet-calculator.ts)',
      'Recharts data visualisations & jsPDF report generation',
      'Responsive layout with sidebar, top-nav, and bottom-nav modes',
      'Role-based UI rendering (admin / user / superuser)',
    ],
    [59, 130, 246], [240, 247, 255]
  );

  drawArrow(doc, PAGE_W / 2, startY + boxH, PAGE_W / 2, startY + boxH + gap, 'HTTPS / REST');

  // Backend
  const y2 = startY + boxH + gap;
  drawBox(doc, MARGIN, y2, boxW, boxH,
    'APPLICATION LAYER — Lovable Cloud',
    [
      '18 Deno Edge Functions (valuate-bus, ai-valuation-enhance, scrape-bus-listings, etc.)',
      'PostgreSQL database with 28 tables and Row-Level Security',
      'Immutable audit logging via log_audit_event() function',
      'Realtime channels for live demo synchronisation',
      'Storage buckets for valuation images and exports',
      'Scheduled reports via cron-triggered Edge Functions',
    ],
    [99, 102, 241], [238, 238, 255]
  );

  drawArrow(doc, PAGE_W / 2, y2 + boxH, PAGE_W / 2, y2 + boxH + gap, 'SQL / RLS');

  // Data
  const y3 = y2 + boxH + gap;
  drawBox(doc, MARGIN, y3, boxW, boxH,
    'DATA LAYER — PostgreSQL Tables',
    [
      'buses (fleet inventory) — 5,834 records with 22 fields',
      'valuation_logs (pricing history) — input_data, output_data, confidence_score',
      'scraped_comparables (market data) — multi-source with data_quality_score',
      'original_selling_prices (MSRP database) — 4-tier fuzzy matching',
      'training_data + model_versions — ML pipeline tracking',
      'user_roles + profiles + audit_logs — governance & access control',
    ],
    [34, 197, 94], [236, 253, 245]
  );

  addFooter(doc);
}

function page3Integrations(doc: jsPDF) {
  doc.addPage();
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 30, 30);
  doc.text('External Service Integrations', MARGIN, 25);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('Third-party services accessed via Edge Functions with secrets managed in Lovable Cloud', MARGIN, 33);

  const services = [
    {
      title: 'Lovable AI Gateway',
      color: [59, 130, 246] as [number, number, number],
      fill: [240, 247, 255] as [number, number, number],
      items: [
        'Models: Gemini 2.5 Pro/Flash, GPT-5, GPT-5-mini',
        'Used for: AI valuation enhancement, market estimates, training data analysis',
        'Edge Functions: ai-valuation-enhance, ai-market-estimate, analyze-training-data',
        'No API key required — managed by Lovable platform',
        'Supports multi-model consensus for confidence scoring',
      ],
    },
    {
      title: 'Firecrawl API',
      color: [249, 115, 22] as [number, number, number],
      fill: [255, 247, 237] as [number, number, number],
      items: [
        'Purpose: Web scraping of bus marketplace listings',
        'Sites: BusStore.com, BusTrader, Coach-Trader, TruckScout24, Mascus',
        'Edge Functions: scrape-bus-listings, fetch-bus-data',
        'Scheduled scraping via cron with configurable intervals',
        'Usage tracked in firecrawl_usage table for cost monitoring',
      ],
    },
    {
      title: 'Resend Email Service',
      color: [239, 68, 68] as [number, number, number],
      fill: [254, 242, 242] as [number, number, number],
      items: [
        'Purpose: Transactional email delivery',
        'Edge Functions: send-invitation, send-scheduled-report',
        'User invitation workflow with role-based access',
        'Automated scheduled report delivery (daily/weekly/monthly)',
        'HTML email templates with branding customisation',
      ],
    },
  ];

  let y = 45;
  services.forEach((svc) => {
    drawBox(doc, MARGIN, y, CONTENT_W, 48, svc.title, svc.items, svc.color, svc.fill);
    y += 58;
  });

  addFooter(doc);
}

function page4DataFlow(doc: jsPDF) {
  doc.addPage();
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 30, 30);
  doc.text('Data Flow: Valuation Request', MARGIN, 25);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 100, 100);
  doc.text('End-to-end flow from user input to reserve price recommendation', MARGIN, 33);

  const steps = [
    { label: 'User Input', desc: 'Make, model, year, mileage,\neuro norm, condition rating' },
    { label: 'Client Engine', desc: 'MSRP lookup → depreciation\ncurve → feature adjustments' },
    { label: 'Champion-\nChallenger', desc: '3 strategies compete:\nMSRP / Comparable / AI' },
    { label: 'AI Enhancement', desc: 'Edge Function calls\nGemini/GPT for consensus' },
    { label: 'Reserve Price', desc: 'Best strategy selected\n+ confidence score' },
    { label: 'Audit & Store', desc: 'valuation_logs + audit_logs\nimmutable record' },
  ];

  const boxW = 42;
  const boxH = 38;
  const startX = MARGIN + 2;
  const y = 50;
  const gapX = (CONTENT_W - steps.length * boxW) / (steps.length - 1);

  steps.forEach((step, i) => {
    const x = startX + i * (boxW + gapX);
    doc.setFillColor(245, 247, 255);
    doc.setDrawColor(99, 102, 241);
    doc.setLineWidth(0.5);
    doc.roundedRect(x, y, boxW, boxH, 2, 2, 'FD');

    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(50, 50, 50);
    const titleLines = step.label.split('\n');
    titleLines.forEach((line, li) => {
      doc.text(line, x + boxW / 2, y + 8 + li * 4, { align: 'center' });
    });

    doc.setFontSize(6.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    const descLines = step.desc.split('\n');
    descLines.forEach((line, li) => {
      doc.text(line, x + boxW / 2, y + 18 + titleLines.length * 2 + li * 3.5, { align: 'center' });
    });

    if (i < steps.length - 1) {
      const arrowX1 = x + boxW + 1;
      const arrowX2 = x + boxW + gapX - 1;
      drawArrow(doc, arrowX1, y + boxH / 2, arrowX2, y + boxH / 2);
    }
  });

  // Security section
  const secY = 110;
  doc.setFontSize(14);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 30, 30);
  doc.text('Security & Governance', MARGIN, secY);

  const secItems = [
    ['Row-Level Security (RLS)', 'Every table enforces user-scoped access via PostgreSQL policies. The has_role() security-definer function prevents recursive policy checks.'],
    ['Immutable Audit Trail', 'All significant actions are logged via log_audit_event() with user_id, action, resource_type, and IP address. Logs cannot be modified or deleted.'],
    ['Role-Based Access Control', 'Three-tier role system (user / admin / superuser) stored in user_roles table. Client UI adapts based on role; backend enforces via RLS.'],
    ['Secret Management', 'API keys (Firecrawl, Resend) stored as encrypted Edge Function secrets in Lovable Cloud. Never exposed to client.'],
    ['Champion-Challenger Transparency', 'Every valuation records the selected strategy, all candidate prices, reason codes, and confidence score for full auditability.'],
  ];

  let itemY = secY + 8;
  secItems.forEach(([title, desc]) => {
    doc.setFontSize(9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(50, 50, 50);
    doc.text(title, MARGIN + 4, itemY);

    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 100, 100);
    const lines = doc.splitTextToSize(desc, CONTENT_W - 10);
    doc.text(lines, MARGIN + 4, itemY + 5);
    itemY += 5 + lines.length * 4 + 4;
  });

  addFooter(doc);
}

export function generateArchitecturePDF() {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  page1Title(doc);
  page2Architecture(doc);
  page3Integrations(doc);
  page4DataFlow(doc);

  doc.save('Quintelligence_System_Architecture.pdf');
}

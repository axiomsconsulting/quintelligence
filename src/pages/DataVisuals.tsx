import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2, XCircle, AlertTriangle, FileText, Brain,
  ArrowRight, ArrowDown, Database, Globe, Shield, Monitor,
  Server, Mail, Flame, Cpu, RefreshCw, UserCheck, ClipboardCheck,
  Layers, BarChart3, Download
} from 'lucide-react';
import { generateArchitecturePDF } from '@/lib/architecture-pdf';

/* ------------------------------------------------------------------ */
/*  1. Dataset Quality Assessment                                      */
/* ------------------------------------------------------------------ */

const VALIDATION_STATS = [
  { label: 'Total Rows', value: '5,834', icon: FileText, color: 'text-primary' },
  { label: 'ML Ready', value: '5,828', icon: CheckCircle2, color: 'text-green-600' },
  { label: 'Excluded', value: '6', icon: XCircle, color: 'text-destructive' },
  { label: 'Warnings', value: '0', icon: AlertTriangle, color: 'text-amber-500' },
  { label: 'Errors', value: '6', icon: XCircle, color: 'text-destructive' },
];

const FIELD_COVERAGE = [
  { field: 'make', pct: 100 },
  { field: 'model', pct: 100 },
  { field: 'year', pct: 100 },
  { field: 'mileage', pct: 99 },
  { field: 'euro_norm', pct: 97 },
  { field: 'condition_rating', pct: 95 },
  { field: 'seats', pct: 93 },
  { field: 'engine_power_kw', pct: 88 },
  { field: 'height', pct: 72 },
  { field: 'sale_event_total_gmv', pct: 17 },
];

function coverageBadgeClass(pct: number) {
  if (pct >= 90) return 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300 border-green-200 dark:border-green-800';
  if (pct >= 70) return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 border-amber-200 dark:border-amber-800';
  return 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300 border-red-200 dark:border-red-800';
}

function DatasetQualityAssessment() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Initial Dataset Quality Assessment</CardTitle>
        <CardDescription>Pre-processing validation of 5,834 auction records</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Validation Summary */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wider">Validation Summary</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {VALIDATION_STATS.map(s => (
              <div key={s.label} className="flex items-center gap-2 rounded-lg border bg-muted/50 p-3">
                <s.icon className={`h-5 w-5 shrink-0 ${s.color}`} />
                <div>
                  <p className="text-lg font-bold leading-none">{s.value}</p>
                  <p className="text-xs text-muted-foreground">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Field Coverage */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wider">Field Coverage</h3>
          <div className="flex flex-wrap gap-2">
            {FIELD_COVERAGE.map(f => (
              <span
                key={f.field}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-medium ${coverageBadgeClass(f.pct)} ${f.field === 'sale_event_total_gmv' ? 'ring-2 ring-red-400 ring-offset-1' : ''}`}
              >
                <span className="font-mono text-xs">{f.field}</span>
                <span className="font-bold">{f.pct}%</span>
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
            <AlertTriangle className="h-3 w-3 text-red-500" />
            <code className="font-mono">sale_event_total_gmv</code> at 17% — insufficient for supervised regression; used only as a secondary signal.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  2. Waterfall Chart – Solaris Urbino Valuation Trace                */
/* ------------------------------------------------------------------ */

const WATERFALL_STEPS = [
  { label: 'MSRP Baseline', value: 280000, delta: null, type: 'start' as const },
  { label: 'Age / Depreciation', value: null, delta: -127000, type: 'negative' as const },
  { label: 'Euro Class', value: null, delta: 61000, type: 'positive' as const },
  { label: 'Mileage', value: null, delta: -83000, type: 'negative' as const },
  { label: 'Condition', value: null, delta: -22000, type: 'negative' as const },
  { label: 'Seats / Config', value: null, delta: -8300, type: 'negative' as const },
  { label: 'Market Adjust', value: null, delta: -34000, type: 'negative' as const },
  { label: 'Final Reserve', value: 66700, delta: null, type: 'end' as const },
];

function computeRunning() {
  let running = 0;
  return WATERFALL_STEPS.map(s => {
    if (s.type === 'start') { running = s.value!; return { ...s, running, barStart: 0, barHeight: s.value! }; }
    if (s.type === 'end') { return { ...s, running, barStart: 0, barHeight: s.value! }; }
    const prevRunning = running;
    running += s.delta!;
    if (s.delta! > 0) return { ...s, running, barStart: prevRunning, barHeight: s.delta! };
    return { ...s, running, barStart: running, barHeight: Math.abs(s.delta!) };
  });
}

function WaterfallChart() {
  const data = computeRunning();
  const maxVal = 280000;
  const barScale = (v: number) => (v / maxVal) * 100;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Factor-by-Factor Trace: Solaris Urbino Valuation</CardTitle>
        <CardDescription>Horizontal waterfall showing sequential adjustments from MSRP to final reserve price</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          {data.map((d, i) => {
            const offsetPct = barScale(d.barStart);
            const widthPct = Math.max(barScale(d.barHeight), 1.5);
            const isStart = d.type === 'start';
            const isEnd = d.type === 'end';
            const isPos = d.type === 'positive';
            const isNeg = d.type === 'negative';

            let barColor = 'bg-primary';
            if (isEnd) barColor = 'bg-primary';
            if (isPos) barColor = 'bg-green-500';
            if (isNeg) barColor = 'bg-red-400';

            const displayValue = isStart || isEnd
              ? `€${(d.value! / 1000).toFixed(0)}k`
              : `${d.delta! > 0 ? '+' : ''}€${(d.delta! / 1000).toFixed(0)}k`;

            return (
              <div key={i} className="flex items-center gap-3">
                <span className="w-36 text-xs font-medium text-right shrink-0 truncate">{d.label}</span>
                <div className="flex-1 relative h-7 bg-muted/40 rounded overflow-hidden">
                  <div
                    className={`absolute top-0 h-full rounded ${barColor} transition-all flex items-center justify-end pr-2`}
                    style={{ left: `${offsetPct}%`, width: `${widthPct}%` }}
                  >
                    {widthPct > 8 && (
                      <span className="text-[10px] font-bold text-white whitespace-nowrap">{displayValue}</span>
                    )}
                  </div>
                  {widthPct <= 8 && (
                    <span
                      className="absolute top-0 h-full flex items-center text-[10px] font-bold text-foreground whitespace-nowrap pl-1"
                      style={{ left: `${offsetPct + widthPct}%` }}
                    >
                      {displayValue}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-between mt-4 pt-3 border-t text-sm">
          <span className="text-muted-foreground">MSRP: <strong className="text-foreground">€280,000</strong></span>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
          <span className="text-muted-foreground">Final Reserve: <strong className="text-primary font-bold">€66,700</strong></span>
          <Badge variant="secondary" className="ml-2">−76.2%</Badge>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  3. Modular System Architecture Diagram                             */
/* ------------------------------------------------------------------ */

function ArchitectureDiagram() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Modular System Architecture</CardTitle>
        <CardDescription>Three-tier architecture with integrated governance and external services</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1.4fr_auto_1fr] gap-4 items-start">
          {/* Frontend */}
          <div className="rounded-xl border-2 border-blue-500/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Monitor className="h-5 w-5 text-blue-500" /> Frontend
            </div>
            <div className="rounded-lg border bg-blue-50 dark:bg-blue-950/30 p-3">
              <p className="text-xs font-semibold mb-1">User Interface</p>
              <ul className="text-[10px] text-muted-foreground space-y-0.5">
                <li>• React 18 + TypeScript SPA</li>
                <li>• shadcn/ui component library</li>
                <li>• Valuation engine (client-side)</li>
                <li>• Recharts visualisations</li>
                <li>• jsPDF report generation</li>
              </ul>
            </div>
          </div>

          {/* Arrow */}
          <div className="hidden lg:flex flex-col items-center justify-center self-center">
            <ArrowRight className="h-6 w-6 text-muted-foreground" />
            <span className="text-[9px] text-muted-foreground">HTTPS</span>
          </div>
          <div className="flex lg:hidden items-center justify-center">
            <ArrowDown className="h-5 w-5 text-muted-foreground" />
          </div>

          {/* Backend & Governance */}
          <div className="rounded-xl border-2 border-primary/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Server className="h-5 w-5 text-primary" /> Backend & Governance
            </div>
            <div className="rounded-lg border bg-accent/30 p-3">
              <p className="text-xs font-semibold mb-1">Lovable Cloud</p>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { icon: Database, label: 'PostgreSQL' },
                  { icon: Cpu, label: 'Edge Functions (Deno)' },
                  { icon: Shield, label: 'Row-Level Security' },
                  { icon: ClipboardCheck, label: 'Immutable audit logging' },
                  { icon: Layers, label: 'Storage buckets' },
                  { icon: BarChart3, label: 'Realtime channels' },
                ].map(c => (
                  <div key={c.label} className="flex items-center gap-1 text-[10px]">
                    <c.icon className="h-3 w-3 shrink-0 text-primary" />
                    <span>{c.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Arrow */}
          <div className="hidden lg:flex flex-col items-center justify-center self-center">
            <ArrowRight className="h-6 w-6 text-muted-foreground" />
            <span className="text-[9px] text-muted-foreground">API</span>
          </div>
          <div className="flex lg:hidden items-center justify-center">
            <ArrowDown className="h-5 w-5 text-muted-foreground" />
          </div>

          {/* Integrations */}
          <div className="rounded-xl border-2 border-purple-500/50 p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Globe className="h-5 w-5 text-purple-500" /> Integrations
            </div>
            <div className="space-y-2">
              {[
                { icon: Brain, label: 'Lovable AI Gateway', desc: 'Gemini / GPT models', color: 'text-blue-500' },
                { icon: Flame, label: 'Firecrawl API', desc: 'Web scraping & comparables', color: 'text-orange-500' },
                { icon: Mail, label: 'Resend', desc: 'Transactional email', color: 'text-red-500' },
              ].map(s => (
                <div key={s.label} className="rounded-lg border bg-purple-50 dark:bg-purple-950/30 p-2.5">
                  <div className="flex items-center gap-1.5">
                    <s.icon className={`h-3.5 w-3.5 ${s.color}`} />
                    <span className="text-xs font-semibold">{s.label}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground ml-5">{s.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  4. Dual-Pathway Validation Framework                               */
/* ------------------------------------------------------------------ */

function DualPathwayDiagram() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Dual-Pathway Validation Framework for Thin-Market Conditions</CardTitle>
        <CardDescription>Combining algorithmic competition with human expertise to ensure defensible valuations</CardDescription>
      </CardHeader>
      <CardContent className="space-y-8">
        {/* Part A: Champion-Challenger */}
        <div>
          <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
            <Badge className="bg-primary/10 text-primary border-primary/20">A</Badge>
            Champion-Challenger Architecture
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] gap-3 items-center">
            {/* Three streams */}
            {[
              { label: 'MSRP Depreciation', desc: 'Baseline × age curve', color: 'border-blue-400 bg-blue-50 dark:bg-blue-950/30' },
              { label: 'Comparable Weighting', desc: 'Market-based pricing', color: 'border-green-400 bg-green-50 dark:bg-green-950/30' },
              { label: 'AI Baseline', desc: 'Gemini consensus estimate', color: 'border-purple-400 bg-purple-50 dark:bg-purple-950/30' },
            ].map((s, i) => (
              <div key={s.label} className="contents">
                <div className={`rounded-lg border-2 ${s.color} p-3 text-center`}>
                  <p className="text-xs font-bold">{s.label}</p>
                  <p className="text-[10px] text-muted-foreground">{s.desc}</p>
                </div>
                {i < 2 && (
                  <div className="hidden md:flex items-center justify-center text-muted-foreground text-xs font-bold">
                    vs
                  </div>
                )}
              </div>
            ))}
            {/* Convergence arrow */}
            <div className="hidden md:flex items-center justify-center">
              <ArrowRight className="h-5 w-5 text-primary" />
            </div>
            <div className="flex md:hidden items-center justify-center">
              <ArrowDown className="h-5 w-5 text-primary" />
            </div>
            {/* Result */}
            <div className="rounded-lg border-2 border-primary bg-accent/40 p-3 text-center">
              <p className="text-xs font-bold text-primary">Best Strategy Selected</p>
              <p className="text-[10px] text-muted-foreground">Lowest reasonableness deviation wins</p>
            </div>
          </div>
        </div>

        {/* Part B: Human-in-the-Loop */}
        <div>
          <h3 className="text-sm font-bold mb-3 flex items-center gap-2">
            <Badge className="bg-primary/10 text-primary border-primary/20">B</Badge>
            Human-in-the-Loop Overrides
          </h3>
          <div className="flex flex-wrap items-center gap-3 justify-center">
            {[
              { label: 'System Generates Reserve', icon: Cpu, color: 'border-primary bg-accent/30' },
              { label: 'Inspector Reviews', icon: UserCheck, color: 'border-amber-400 bg-amber-50 dark:bg-amber-950/30' },
              { label: 'Override Logged\n(with Reason Code)', icon: ClipboardCheck, color: 'border-blue-400 bg-blue-50 dark:bg-blue-950/30' },
              { label: 'Future Supervised\nLearning Loop', icon: RefreshCw, color: 'border-green-400 bg-green-50 dark:bg-green-950/30' },
            ].map((step, i, arr) => (
              <div key={step.label} className="contents">
                <div className={`rounded-lg border-2 ${step.color} p-3 text-center min-w-[130px]`}>
                  <step.icon className="h-5 w-5 mx-auto mb-1 text-muted-foreground" />
                  <p className="text-[11px] font-semibold whitespace-pre-line leading-tight">{step.label}</p>
                </div>
                {i < arr.length - 1 && <ArrowRight className="h-5 w-5 text-muted-foreground shrink-0" />}
              </div>
            ))}
            {/* Loop-back arrow */}
            <div className="w-full flex justify-center mt-1">
              <div className="flex items-center gap-2 text-muted-foreground">
                <RefreshCw className="h-4 w-4" />
                <span className="text-[10px] italic">Feedback loop improves model accuracy over time</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function DataVisuals() {
  return (
    <div className="min-h-screen bg-background p-4 md:p-8 space-y-8 max-w-6xl mx-auto">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold tracking-tight">Capstone Data Visuals</h1>
          <p className="text-muted-foreground text-sm">Presentation-ready figures for the Master's capstone defence</p>
        </div>
        <Button onClick={generateArchitecturePDF} className="gap-2 shrink-0">
          <Download className="h-4 w-4" />
          Download Architecture PDF
        </Button>
      </header>

      <DatasetQualityAssessment />
      <WaterfallChart />
      <ArchitectureDiagram />
      <DualPathwayDiagram />
    </div>
  );
}

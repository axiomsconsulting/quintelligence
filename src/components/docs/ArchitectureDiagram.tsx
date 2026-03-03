import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Monitor, Server, Database, Globe, ArrowDown, ArrowRight,
  Cpu, Shield, HardDrive, Mail, Brain, Flame, Code2,
  Users, FileText, BarChart3, Layers, Calculator, Palette
} from 'lucide-react';

const EDGE_FUNCTIONS = [
  'valuate-bus', 'bulk-valuate', 'ai-valuation-enhance',
  'fetch-bus-data', 'scrape-bus-listings', 'train-model',
  'analyze-training-data', 'lookup-original-price',
  'manage-users', 'send-scheduled-report', 'parse-website-theme',
];

const DB_TABLES = [
  { name: 'buses', desc: 'Fleet inventory' },
  { name: 'valuation_logs', desc: 'Pricing results' },
  { name: 'scraped_comparables', desc: 'Market listings' },
  { name: 'training_data', desc: 'ML training set' },
  { name: 'model_versions', desc: 'Model registry' },
  { name: 'auction_history', desc: 'Historical sales' },
  { name: 'profiles', desc: 'User profiles' },
  { name: 'reason_codes', desc: 'Explainability codes' },
  { name: 'branding_settings', desc: 'White-label config' },
  { name: 'themes', desc: 'Theme definitions' },
];

function LayerBox({ title, icon: Icon, color, children }: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={`border-2 ${color}`}>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Icon className="h-5 w-5" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function FlowArrow({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center py-2 text-muted-foreground">
      <ArrowDown className="h-5 w-5" />
      <span className="text-xs font-medium">{label}</span>
    </div>
  );
}

export default function ArchitectureDiagram() {
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground mb-6">
        System architecture for the Quintelligence bus valuation platform, showing four distinct layers and external integrations.
      </p>

      {/* Frontend Layer */}
      <LayerBox title="Presentation Layer — React SPA" icon={Monitor} color="border-blue-500/50">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
          {[
            { icon: Calculator, label: 'Valuation Engine' },
            { icon: BarChart3, label: 'Dashboard' },
            { icon: Brain, label: 'Model Hub' },
            { icon: Layers, label: 'Reports Centre' },
            { icon: Database, label: 'Comparables' },
            { icon: FileText, label: 'Documentation' },
            { icon: Palette, label: 'White-Label' },
            { icon: Users, label: 'User Mgmt' },
            { icon: Shield, label: 'Auth Guards' },
            { icon: Globe, label: 'i18n' },
          ].map(m => (
            <div key={m.label} className="flex items-center gap-1.5 rounded-md border bg-muted/50 px-2 py-1.5 text-xs font-medium">
              <m.icon className="h-3.5 w-3.5 shrink-0 text-primary" />
              {m.label}
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          React 18 · Vite · TypeScript · Tailwind CSS · shadcn/ui · Recharts · jsPDF
        </p>
      </LayerBox>

      <FlowArrow label="HTTPS / Supabase JS SDK" />

      {/* Backend Layer */}
      <LayerBox title="Application Layer — Edge Functions" icon={Server} color="border-green-500/50">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
          {EDGE_FUNCTIONS.map(fn => (
            <div key={fn} className="flex items-center gap-1.5 rounded-md border bg-muted/50 px-2 py-1.5 text-xs font-mono">
              <Code2 className="h-3 w-3 shrink-0 text-green-600" />
              {fn}
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3 mt-3">
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Shield className="h-3 w-3" /> Row-Level Security
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Users className="h-3 w-3" /> JWT Auth
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <HardDrive className="h-3 w-3" /> Storage Buckets
          </span>
        </div>
      </LayerBox>

      <FlowArrow label="PostgreSQL / PostgREST" />

      {/* Database Layer */}
      <LayerBox title="Data Layer — PostgreSQL" icon={Database} color="border-amber-500/50">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
          {DB_TABLES.map(t => (
            <div key={t.name} className="rounded-md border bg-muted/50 px-2 py-1.5">
              <p className="text-xs font-mono font-semibold">{t.name}</p>
              <p className="text-[10px] text-muted-foreground">{t.desc}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          25 tables · RLS policies on all user-scoped data · Audit logging via triggers
        </p>
      </LayerBox>

      <FlowArrow label="API Calls" />

      {/* External Integrations */}
      <LayerBox title="External Integrations" icon={Globe} color="border-purple-500/50">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="flex items-start gap-2 rounded-md border bg-muted/50 p-3">
            <Flame className="h-4 w-4 text-orange-500 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Firecrawl</p>
              <p className="text-xs text-muted-foreground">Web scraping from 9 EU bus auction sites; theme extraction for white-labelling</p>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-md border bg-muted/50 p-3">
            <Brain className="h-4 w-4 text-blue-500 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Google Gemini AI</p>
              <p className="text-xs text-muted-foreground">Training data analysis, valuation enhancement, field mapping for bulk imports</p>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-md border bg-muted/50 p-3">
            <Mail className="h-4 w-4 text-red-500 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">SMTP (Resend)</p>
              <p className="text-xs text-muted-foreground">Scheduled report delivery, user invitations, password resets</p>
            </div>
          </div>
        </div>
      </LayerBox>

      {/* Data Flow Summary */}
      <Card className="mt-6">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <ArrowRight className="h-5 w-5" />
            Data Flow Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {['User Input', 'Edge Function', 'AI Model (optional)', 'Database', 'UI Response'].map((step, i, arr) => (
              <span key={step} className="flex items-center gap-2">
                <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{step}</span>
                {i < arr.length - 1 && <ArrowRight className="h-4 w-4 text-muted-foreground" />}
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3">
            All requests are authenticated via JWT tokens. Row-Level Security enforces per-user data isolation at the database layer. 
            Edge Functions run on Deno Deploy with automatic scaling. AI enrichment is invoked asynchronously where applicable.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

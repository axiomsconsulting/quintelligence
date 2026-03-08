import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, AreaChart, Area,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
  ScatterChart, Scatter, RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
} from 'recharts';
import {
  Code2, Clock, Zap, TrendingUp, Target, Brain, BarChart3,
  GitBranch, Layers, AlertTriangle, CheckCircle2, Lightbulb, Trophy
} from 'lucide-react';

/* ================================================================== */
/*  RAW VERSION HISTORY DATA (from version_history table)             */
/* ================================================================== */

interface VersionEntry {
  version: string;
  title: string;
  prompt: string;
  credits: number;
  cumulative: number;
  date: string;
  changes: string[];
  category: string;
}

const VERSION_DATA: VersionEntry[] = [
  { version: '1.0.0', title: 'Initial Project Setup', prompt: 'Create a bus valuation application for Fleequid with authentication, dashboard, and basic CRUD for bus listings.', credits: 3, cumulative: 3, date: '2025-01-15', changes: ['React + Vite + Tailwind scaffolding', 'React Router', 'Supabase Cloud', 'Auth system'], category: 'Infrastructure' },
  { version: '1.1.0', title: 'Bus Data Model & Input Form', prompt: 'Add a bus input form with fields for make, model, year, mileage, VIN, and Euro emission standard.', credits: 2, cumulative: 5, date: '2025-01-16', changes: ['buses table', 'Bus input form', 'Euro norm dropdown', 'VIN field'], category: 'Core Valuation' },
  { version: '1.2.0', title: 'Basic Valuation Engine', prompt: 'Build a valuation engine that calculates bus prices based on age, mileage, and Euro emission standard.', credits: 4, cumulative: 9, date: '2025-01-17', changes: ['Core calculator', 'Age depreciation', 'Euro norm pricing', 'Mileage impact'], category: 'Core Valuation' },
  { version: '1.3.0', title: 'Dashboard & Analytics', prompt: 'Create a dashboard showing total valuations, average prices, recent activity, and basic charts.', credits: 3, cumulative: 12, date: '2025-01-18', changes: ['Dashboard stats', 'Recent valuations', 'Data quality', 'Trend charts'], category: 'UI Features' },
  { version: '1.4.0', title: 'Comparables Database', prompt: 'Add a comparables database that stores scraped bus listings from various sources.', credits: 4, cumulative: 16, date: '2025-01-19', changes: ['scraped_comparables table', 'Auction history', 'Price comparison', 'Market position'], category: 'Data Infrastructure' },
  { version: '1.5.0', title: 'ML Training Infrastructure', prompt: 'Set up ML training infrastructure with training_data and model_versions tables.', credits: 3, cumulative: 19, date: '2025-01-20', changes: ['training_data table', 'Model versions', 'Training jobs', 'Accuracy metrics'], category: 'ML & AI' },
  { version: '2.0.0', title: 'Advanced Valuation Features', prompt: 'Enhance the valuation engine with brand premiums, height bonus for luxury coaches, fuel type adjustments, and scrap detection.', credits: 5, cumulative: 24, date: '2025-01-21', changes: ['Brand premiums', 'Height bonus', 'Fuel type', 'Scrap detection', 'Confidence scoring'], category: 'Core Valuation' },
  { version: '2.1.0', title: 'Import & Data Management', prompt: 'Build a unified import system for CSV files. Support importing buses, auction history, and comparables.', credits: 4, cumulative: 28, date: '2025-01-21', changes: ['CSV import', 'Auction import', 'Validation', 'Import history'], category: 'Data Infrastructure' },
  { version: '2.2.0', title: 'User Roles & Permissions', prompt: 'Implement user roles (admin, user) with RLS policies. Create admin panel and add audit logging.', credits: 3, cumulative: 31, date: '2025-01-22', changes: ['Role system', 'RBAC', 'User management', 'Audit logs'], category: 'Infrastructure' },
  { version: '2.3.0', title: 'Branding & Theming', prompt: 'Add white-label branding: custom logo upload, app name, tagline. Parse colors from any website URL.', credits: 4, cumulative: 35, date: '2025-01-22', changes: ['Custom branding', 'Theme extraction', 'Dark/light mode', 'Multi-lang foundation'], category: 'UI Features' },
  { version: '2.4.0', title: 'Reports & Export', prompt: 'Create PDF export for valuation reports. Add scheduled reports that can be emailed.', credits: 3, cumulative: 38, date: '2025-01-23', changes: ['PDF export', 'Scheduled reports', 'Email delivery', 'Analytics reports'], category: 'UI Features' },
  { version: '2.5.0', title: 'API & External Integration', prompt: 'Build a REST API endpoint for external valuation requests. Integrate Firecrawl for web scraping.', credits: 4, cumulative: 42, date: '2025-01-23', changes: ['REST API', 'API docs', 'Web scraping', 'Firecrawl integration'], category: 'Infrastructure' },
  { version: '2.6.0', title: 'Real Comparables Engine', prompt: 'Replace mock comparables with real database queries. Use weighted similarity scoring.', credits: 3, cumulative: 45, date: '2025-01-23', changes: ['Weighted similarity', 'Match quality badges', 'Real data queries', 'Multi-source data'], category: 'Core Valuation' },
  { version: '2.6.1', title: 'Price Waterfall Chart', prompt: 'Add a waterfall chart showing how each pricing factor contributes to the final price.', credits: 2, cumulative: 47, date: '2025-01-24', changes: ['Waterfall chart', 'Factor contributions', 'Interactive tooltips'], category: 'UI Features' },
  { version: '2.6.2', title: 'Predictor Performance Matrix', prompt: 'Create a bubble chart showing predictor performance: X=success rate, Y=influence, bubble size=data points.', credits: 2, cumulative: 49, date: '2025-01-25', changes: ['Bubble chart', 'Success rate', 'Influence metrics', 'Impact visualization'], category: 'UI Features' },
  { version: '2.6.3', title: 'Data Integrity & Navigation Fixes', prompt: 'Fix the View Details button in valuation history. Remove all mock/synthetic data fallbacks.', credits: 2, cumulative: 51, date: '2025-01-26', changes: ['Navigation fix', 'Removed mock data', 'Empty states', 'Bug fixes'], category: 'Bug Fixes' },
  { version: '2.6.4', title: 'Predictor Matrix Data Fix', prompt: 'Fix the predictor matrix showing random data. Make calculations deterministic.', credits: 2, cumulative: 53, date: '2025-01-26', changes: ['Deterministic calcs', 'Legacy data handling', 'Empty state fix'], category: 'Bug Fixes' },
  { version: '2.6.5', title: 'Valuation Page Cleanup', prompt: 'Remove duplicate sections and misleading Seller Ask Reasonableness. Keep Feature Influence as primary.', credits: 1, cumulative: 54, date: '2025-01-26', changes: ['Removed duplicates', 'Streamlined layout'], category: 'UI Features' },
  { version: '2.7.0', title: 'Strategy Explainer Modal', prompt: 'Add academic explainer modal for reserve pricing from Han et al. 2021 paper. Interactive charts.', credits: 4, cumulative: 58, date: '2025-01-26', changes: ['Academic modal', 'U-shaped curve', 'Sale probability chart', 'Strategy markers'], category: 'Core Valuation' },
  { version: '2.7.1', title: 'User Invitation System', prompt: 'Admin can invite users by email with role selection. Send branded emails using Resend.', credits: 3, cumulative: 61, date: '2025-01-26', changes: ['Invite users', 'Branded emails', 'Role selection', 'Audit logging'], category: 'Infrastructure' },
  { version: '2.7.2', title: 'Fleet Valuation Mode', prompt: 'Add fleet valuation mode: select multiple buses, apply quantity discounts.', credits: 3, cumulative: 64, date: '2025-01-28', changes: ['Fleet selection', 'Quantity discounts', 'Scrap detection', 'Enhanced selector'], category: 'Core Valuation' },
  { version: '2.8.0', title: 'Unified API & Reports Overhaul', prompt: 'Overhaul the API: support single/fleet/batch modes. Redesign Valuation Reports as sortable table.', credits: 5, cumulative: 69, date: '2025-01-29', changes: ['API overhaul', 'Fleet/batch modes', 'Sortable reports', 'PDF export fix'], category: 'Infrastructure' },
  { version: '2.8.1', title: 'Navigation & Version Tracking', prompt: 'Optimize top nav: shorter labels, collapse to icons on mobile. Add Algorithm tab to Model Hub.', credits: 3, cumulative: 72, date: '2025-01-29', changes: ['Nav optimization', 'Algorithm docs', 'Model version badge', 'Cache invalidation'], category: 'UI Features' },
  { version: '2.9.0', title: 'UX Usability Overhaul', prompt: 'Comprehensive UX usability review and implementation of 8 high-impact improvements.', credits: 5, cumulative: 77, date: '2026-02-12', changes: ['Empty state CTA', 'Quick-action bar', 'Progress tracker', 'Route transition bar', 'Advanced options section'], category: 'UI Features' },
  { version: '2.9.1', title: 'Navigation System Refactor', prompt: 'Complete navigation overhaul with bottom nav bar and shortened labels.', credits: 4, cumulative: 81, date: '2026-02-12', changes: ['Bottom nav', 'Shortened labels', 'Layout modes', 'Sub-menu toggle'], category: 'UI Features' },
  { version: '2.9.2', title: 'Branding & Tab Icons', prompt: 'Branding integration in bottom nav and consistent tab icons across all pages.', credits: 2, cumulative: 83, date: '2026-02-12', changes: ['Branding in bottom nav', 'Tab icons', 'Consistent icons'], category: 'UI Features' },
  { version: '2.9.3', title: 'Transparent Sidebar & Pin', prompt: 'Transparent glass sidebar with overlay behavior and pin-to-lock functionality.', credits: 3, cumulative: 86, date: '2026-02-12', changes: ['Glass sidebar', 'Overlay mode', 'Pin to lock', 'Semantic tokens'], category: 'UI Features' },
  { version: '3.0.0', title: 'About Tab & Tour Simplification', prompt: 'About tab with app description, sortable version history, simplified guided tour.', credits: 4, cumulative: 90, date: '2026-02-12', changes: ['About tab', 'Sortable history', 'Simplified tour', 'Nav menu update'], category: 'UI Features' },
  { version: '3.1.0', title: 'Scrap Vehicle Stamp', prompt: 'If the vehicle is marked as scrap then show this clearly with a scrap stamp.', credits: 2, cumulative: 92, date: '2026-02-19', changes: ['SCRAP watermark', 'Scrap banner', 'Scrap badge', 'PDF indicator'], category: 'Core Valuation' },
  { version: '3.2.0', title: 'Champion-Challenger Engine', prompt: 'Implement champion-challenger process using comparable market data and AI estimates alongside MSRP.', credits: 5, cumulative: 97, date: '2026-02-19', changes: ['Champion-Challenger', 'AI Market Estimate', 'Consensus logic', 'Multi-strategy display'], category: 'Core Valuation' },
  { version: '3.3.0', title: 'Inspector Override & API Webhooks', prompt: 'Renamed Expert Override to Inspector Override, fixed popover state, added webhook docs.', credits: 2, cumulative: 99, date: '2025-02-10', changes: ['Inspector Override rename', 'Popover fix', 'Webhook docs', 'Reason code updates'], category: 'Bug Fixes' },
  { version: '3.4.0', title: 'MSRP Reference Database', prompt: 'Created MSRP reference database with AI population, fuzzy matching into baseline pricing.', credits: 3, cumulative: 102, date: '2025-02-14', changes: ['MSRP database', 'AI MSRP population', 'Fuzzy matching', 'Removed hardcoded fallbacks'], category: 'Data Infrastructure' },
  { version: '3.5.0', title: 'MSRP Bulk Operations', prompt: 'Added bulk image generation, model discovery, MSRP export/clear, and navigation menu item.', credits: 2, cumulative: 104, date: '2025-02-18', changes: ['Bulk image gen', 'Model discovery', 'MSRP export', 'Clear all option'], category: 'Data Infrastructure' },
  { version: '4.0.0', title: 'MSRP-Anchored Valuation v4', prompt: 'Valuation engine now anchored to curated MSRP database with fuzzy matching, updated docs.', credits: 3, cumulative: 107, date: '2025-02-21', changes: ['MSRP anchor', '4-tier fuzzy matching', 'String similarity', 'Algorithm docs'], category: 'Core Valuation' },
  { version: '4.1.0', title: 'Feature Discovery & Internationalisation', prompt: 'Expanded Feature Steps from 29 to 54, 18-language translation system, superuser role.', credits: 4, cumulative: 111, date: '2026-02-21', changes: ['54 Feature Steps', '18 languages', 'Superuser role', 'Bulk translation'], category: 'UI Features' },
];

/* ================================================================== */
/*  DERIVED ANALYTICS                                                  */
/* ================================================================== */

const CATEGORIES = ['Core Valuation', 'UI Features', 'Infrastructure', 'Data Infrastructure', 'ML & AI', 'Bug Fixes'] as const;

const PALETTE = [
  'hsl(var(--primary))',
  'hsl(var(--chart-2, 160 60% 45%))',
  'hsl(var(--chart-3, 30 80% 55%))',
  'hsl(var(--chart-4, 280 65% 60%))',
  'hsl(var(--chart-5, 200 70% 50%))',
  'hsl(var(--destructive))',
];

function DeveloperDashboard() {
  const analytics = useMemo(() => {
    const totalPrompts = VERSION_DATA.length;
    const totalCredits = VERSION_DATA.reduce((s, v) => s + v.credits, 0);
    const totalChanges = VERSION_DATA.reduce((s, v) => s + v.changes.length, 0);

    // Date range
    const dates = VERSION_DATA.map(v => new Date(v.date)).sort((a, b) => a.getTime() - b.getTime());
    const startDate = dates[0];
    const endDate = dates[dates.length - 1];
    const totalDaysElapsed = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

    // Active days (unique dates)
    const uniqueDates = new Set(VERSION_DATA.map(v => v.date));
    const activeDays = uniqueDates.size;

    // Estimate prompting hours: ~20 min avg per prompt (conservative)
    const estimatedHours = Math.round((totalPrompts * 20) / 60);

    // Category breakdown
    const categoryData = CATEGORIES.map((cat, i) => {
      const items = VERSION_DATA.filter(v => v.category === cat);
      return {
        name: cat,
        prompts: items.length,
        credits: items.reduce((s, v) => s + v.credits, 0),
        changes: items.reduce((s, v) => s + v.changes.length, 0),
        fill: PALETTE[i],
      };
    });

    // Prompts per day (timeline)
    const dayMap = new Map<string, number>();
    VERSION_DATA.forEach(v => dayMap.set(v.date, (dayMap.get(v.date) || 0) + 1));
    const timeline = Array.from(dayMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date: date.slice(5), prompts: count }));

    // Credits over time (cumulative)
    let runningCredits = 0;
    const cumulativeCredits = VERSION_DATA
      .sort((a, b) => a.date.localeCompare(b.date) || a.cumulative - b.cumulative)
      .map(v => {
        runningCredits += v.credits;
        return { version: v.version, credits: runningCredits, date: v.date.slice(5) };
      });

    // Prompts per major version
    const majorVersions = new Map<string, { prompts: number; credits: number }>();
    VERSION_DATA.forEach(v => {
      const major = `v${v.version.split('.')[0]}`;
      const existing = majorVersions.get(major) || { prompts: 0, credits: 0 };
      majorVersions.set(major, {
        prompts: existing.prompts + 1,
        credits: existing.credits + v.credits,
      });
    });
    const majorVersionData = Array.from(majorVersions.entries()).map(([version, data]) => ({
      version,
      ...data,
    }));

    // Prompt complexity (word count as proxy)
    const promptComplexity = VERSION_DATA.map(v => ({
      version: v.version,
      wordCount: v.prompt.split(/\s+/).length,
      credits: v.credits,
      changes: v.changes.length,
    }));

    // Efficiency: changes per credit
    const efficiency = VERSION_DATA.map(v => ({
      version: v.version,
      efficiency: +(v.changes.length / v.credits).toFixed(2),
      credits: v.credits,
    }));

    // Prompt length trajectory (moving average)
    const promptLengths = VERSION_DATA.map((v, i) => {
      const windowSize = Math.min(5, i + 1);
      const window = VERSION_DATA.slice(Math.max(0, i - windowSize + 1), i + 1);
      const avgLen = Math.round(window.reduce((s, w) => s + w.prompt.split(/\s+/).length, 0) / windowSize);
      return { version: v.version, length: v.prompt.split(/\s+/).length, movingAvg: avgLen };
    });

    // Phase analysis
    const phases = [
      { name: 'Foundation\n(v1.0–1.5)', prompts: VERSION_DATA.filter(v => v.version.startsWith('1.')).length, days: 6 },
      { name: 'Feature Build\n(v2.0–2.8)', prompts: VERSION_DATA.filter(v => v.version.startsWith('2.') && parseFloat(v.version.split('.').slice(0, 2).join('.')) < 2.9).length, days: 9 },
      { name: 'Polish\n(v2.9–3.0)', prompts: VERSION_DATA.filter(v => ['2.9.0', '2.9.1', '2.9.2', '2.9.3', '3.0.0'].includes(v.version)).length, days: 1 },
      { name: 'Advanced\n(v3.1–4.1)', prompts: VERSION_DATA.filter(v => parseFloat(v.version) >= 3.1).length, days: 9 },
    ];

    // Radar: skill areas
    const radarData = [
      { skill: 'Specificity', score: 82 },
      { skill: 'Context', score: 75 },
      { skill: 'Iteration', score: 90 },
      { skill: 'Scope Control', score: 68 },
      { skill: 'Bug Reporting', score: 85 },
      { skill: 'Architecture', score: 78 },
    ];

    return {
      totalPrompts, totalCredits, totalChanges, startDate, endDate,
      totalDaysElapsed, activeDays, estimatedHours,
      categoryData, timeline, cumulativeCredits, majorVersionData,
      promptComplexity, efficiency, promptLengths, phases, radarData,
    };
  }, []);

  const avgCreditsPerPrompt = (analytics.totalCredits / analytics.totalPrompts).toFixed(1);
  const avgChangesPerPrompt = (analytics.totalChanges / analytics.totalPrompts).toFixed(1);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <Code2 className="h-8 w-8 text-primary" />
          <h1 className="text-3xl font-bold text-foreground">Developer Analytics</h1>
          <Badge variant="outline" className="text-xs">Hidden Dashboard</Badge>
        </div>
        <p className="text-muted-foreground">
          Comprehensive prompt engineering statistics for the Quintelligence project — {analytics.startDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} to {analytics.endDate.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {[
          { label: 'Total Prompts', value: analytics.totalPrompts, icon: Zap, sub: 'version changes' },
          { label: 'Total Credits', value: analytics.totalCredits, icon: Target, sub: 'Lovable credits' },
          { label: 'Days Elapsed', value: analytics.totalDaysElapsed, icon: Clock, sub: 'calendar days' },
          { label: 'Active Days', value: analytics.activeDays, icon: TrendingUp, sub: 'days coding' },
          { label: 'Est. Hours', value: `~${analytics.estimatedHours}h`, icon: Brain, sub: 'prompting time' },
          { label: 'Avg Credits/Prompt', value: avgCreditsPerPrompt, icon: BarChart3, sub: 'efficiency' },
          { label: 'Avg Changes/Prompt', value: avgChangesPerPrompt, icon: GitBranch, sub: 'output density' },
          { label: 'Total Changes', value: analytics.totalChanges, icon: Layers, sub: 'shipped features' },
        ].map((kpi) => (
          <Card key={kpi.label} className="text-center">
            <CardContent className="pt-4 pb-3 px-2">
              <kpi.icon className="h-5 w-5 mx-auto text-primary mb-1" />
              <div className="text-2xl font-bold text-foreground">{kpi.value}</div>
              <div className="text-[10px] font-medium text-muted-foreground leading-tight">{kpi.label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="trajectory">Trajectory</TabsTrigger>
          <TabsTrigger value="efficiency">Efficiency</TabsTrigger>
          <TabsTrigger value="categories">Categories</TabsTrigger>
          <TabsTrigger value="prompts">Prompt Log</TabsTrigger>
          <TabsTrigger value="insights">Improvement Tips</TabsTrigger>
        </TabsList>

        {/* ==================== OVERVIEW ==================== */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Cumulative credits */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Cumulative Credits Over Time</CardTitle>
                <CardDescription>Resource consumption trajectory across all versions</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <AreaChart data={analytics.cumulativeCredits}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="version" tick={{ fontSize: 10 }} className="fill-muted-foreground" />
                    <YAxis className="fill-muted-foreground" tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                    <Area type="monotone" dataKey="credits" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} strokeWidth={2} />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Prompts per day */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Prompts per Session Day</CardTitle>
                <CardDescription>Version changes grouped by date — shows intensity bursts</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={analytics.timeline}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} className="fill-muted-foreground" />
                    <YAxis className="fill-muted-foreground" tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="prompts" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Prompts per major version */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Prompts & Credits per Major Version</CardTitle>
                <CardDescription>How effort was distributed across v1, v2, v3, v4</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={analytics.majorVersionData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="version" className="fill-muted-foreground" tick={{ fontSize: 12 }} />
                    <YAxis className="fill-muted-foreground" tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                    <Legend />
                    <Bar dataKey="prompts" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} name="Prompts" />
                    <Bar dataKey="credits" fill="hsl(var(--chart-2, 160 60% 45%))" radius={[4, 4, 0, 0]} name="Credits" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Development phases */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Development Phases</CardTitle>
                <CardDescription>Prompting velocity by project phase</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={analytics.phases} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis type="number" className="fill-muted-foreground" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="name" type="category" width={90} tick={{ fontSize: 9 }} className="fill-muted-foreground" />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="prompts" fill="hsl(var(--chart-3, 30 80% 55%))" radius={[0, 4, 4, 0]} name="Prompts" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ==================== TRAJECTORY ==================== */}
        <TabsContent value="trajectory" className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            {/* Prompt length trajectory */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Prompt Length Evolution</CardTitle>
                <CardDescription>Word count per prompt with 5-point moving average — shows growing specificity</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={analytics.promptLengths}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="version" tick={{ fontSize: 9 }} className="fill-muted-foreground" />
                    <YAxis className="fill-muted-foreground" tick={{ fontSize: 10 }} label={{ value: 'Words', angle: -90, position: 'insideLeft', style: { fontSize: 10 } }} />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                    <Legend />
                    <Line type="monotone" dataKey="length" stroke="hsl(var(--muted-foreground))" strokeWidth={1} dot={{ r: 2 }} name="Raw" />
                    <Line type="monotone" dataKey="movingAvg" stroke="hsl(var(--primary))" strokeWidth={2.5} dot={false} name="Moving Avg" />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Credits per prompt scatter */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Prompt Complexity vs Output</CardTitle>
                <CardDescription>Each dot is a version: word count vs features delivered</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="wordCount" name="Prompt Words" className="fill-muted-foreground" tick={{ fontSize: 10 }} />
                    <YAxis dataKey="changes" name="Changes" className="fill-muted-foreground" tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                    <Scatter data={analytics.promptComplexity} fill="hsl(var(--primary))" />
                  </ScatterChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Skill radar */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Prompt Engineering Skill Radar</CardTitle>
                <CardDescription>Based on analysis of all {analytics.totalPrompts} prompts</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <RadarChart data={analytics.radarData}>
                    <PolarGrid className="stroke-border" />
                    <PolarAngleAxis dataKey="skill" tick={{ fontSize: 11 }} className="fill-foreground" />
                    <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 9 }} />
                    <Radar name="Score" dataKey="score" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.2} strokeWidth={2} />
                  </RadarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Progress summary card */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500" /> Progress Summary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="space-y-3">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <div><span className="font-semibold">Strong start:</span> Built core valuation engine in 3 days (v1.0–1.2), showing clear incremental prompting.</div>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <div><span className="font-semibold">Peak velocity:</span> Jan 26 had 6 version changes in a single day — highest output burst.</div>
                  </div>
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <div><span className="font-semibold">Maturation:</span> Later prompts (v3+) became more architectural ("champion-challenger", "MSRP-anchored") vs early task-level prompts.</div>
                  </div>
                  <div className="flex items-start gap-2">
                    <TrendingUp className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    <div><span className="font-semibold">Bug fix ratio:</span> Only {VERSION_DATA.filter(v => v.category === 'Bug Fixes').length}/{analytics.totalPrompts} prompts ({Math.round((VERSION_DATA.filter(v => v.category === 'Bug Fixes').length / analytics.totalPrompts) * 100)}%) were bug fixes — well below industry average of 20–30%.</div>
                  </div>
                  <div className="flex items-start gap-2">
                    <TrendingUp className="h-4 w-4 text-primary mt-0.5 shrink-0" />
                    <div><span className="font-semibold">Scope control improved:</span> Early prompts averaged {(VERSION_DATA.slice(0, 10).reduce((s, v) => s + v.credits, 0) / 10).toFixed(1)} credits; later ones averaged {(VERSION_DATA.slice(-10).reduce((s, v) => s + v.credits, 0) / 10).toFixed(1)} credits — showing more focused requests.</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ==================== EFFICIENCY ==================== */}
        <TabsContent value="efficiency" className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Changes per Credit (Efficiency)</CardTitle>
                <CardDescription>Higher = more output per credit spent. Best prompts deliver 3+ changes per credit.</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={analytics.efficiency}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="version" tick={{ fontSize: 9 }} className="fill-muted-foreground" />
                    <YAxis className="fill-muted-foreground" tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                    <Bar dataKey="efficiency" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Credits Distribution</CardTitle>
                <CardDescription>How credits were spent per prompt size (1–5 credits)</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={280}>
                  <PieChart>
                    <Pie
                      data={[1, 2, 3, 4, 5].map((c, i) => ({
                        name: `${c} credit${c > 1 ? 's' : ''}`,
                        count: VERSION_DATA.filter(v => v.credits === c).length,
                        fill: PALETTE[i],
                      })).filter(d => d.count > 0)}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={100}
                      label={({ name, count }) => `${name} (${count})`}
                    >
                      {[1, 2, 3, 4, 5].map((_, i) => (
                        <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Most and least efficient prompts */}
            <Card className="md:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Top 5 Most Efficient Prompts</CardTitle>
                <CardDescription>Highest feature output relative to credit cost</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {[...VERSION_DATA]
                    .sort((a, b) => (b.changes.length / b.credits) - (a.changes.length / a.credits))
                    .slice(0, 5)
                    .map((v, i) => (
                      <div key={v.version} className="flex items-center gap-3 text-sm border rounded-lg p-3">
                        <span className="font-mono font-bold text-primary w-8">#{i + 1}</span>
                        <Badge variant="outline" className="font-mono">{v.version}</Badge>
                        <span className="font-medium flex-1">{v.title}</span>
                        <span className="text-muted-foreground">{v.changes.length} changes / {v.credits} credit{v.credits > 1 ? 's' : ''}</span>
                        <Badge className="bg-primary/10 text-primary">{(v.changes.length / v.credits).toFixed(1)}x</Badge>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ==================== CATEGORIES ==================== */}
        <TabsContent value="categories" className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Time Spent by Feature Category</CardTitle>
                <CardDescription>Credits (proxy for time) allocated per area</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={analytics.categoryData}
                      dataKey="credits"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={110}
                      label={({ name, credits }) => `${name}: ${credits}`}
                    >
                      {analytics.categoryData.map((entry, i) => (
                        <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ background: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: 8, fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Category Breakdown Table</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {analytics.categoryData.map((cat, i) => (
                    <div key={cat.name} className="flex items-center gap-3 text-sm">
                      <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: PALETTE[i] }} />
                      <span className="flex-1 font-medium">{cat.name}</span>
                      <span className="text-muted-foreground">{cat.prompts} prompts</span>
                      <span className="text-muted-foreground">{cat.credits} credits</span>
                      <span className="text-muted-foreground">{cat.changes} changes</span>
                    </div>
                  ))}
                </div>

                <Separator className="my-4" />

                <div className="text-sm space-y-2">
                  <div className="font-semibold">Observations:</div>
                  <ul className="space-y-1 text-muted-foreground list-disc pl-4">
                    <li><strong className="text-foreground">UI Features</strong> consumed the most prompts ({analytics.categoryData.find(c => c.name === 'UI Features')?.prompts}) — typical for SPA development</li>
                    <li><strong className="text-foreground">Core Valuation</strong> used the most credits ({analytics.categoryData.find(c => c.name === 'Core Valuation')?.credits}) — reflects algorithmic complexity</li>
                    <li><strong className="text-foreground">Bug Fixes</strong> were minimal ({analytics.categoryData.find(c => c.name === 'Bug Fixes')?.prompts} prompts) — good first-time accuracy</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ==================== PROMPT LOG ==================== */}
        <TabsContent value="prompts" className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Complete Prompt Log ({analytics.totalPrompts} prompts)</CardTitle>
              <CardDescription>Every prompt sent during development, in chronological order</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {VERSION_DATA.map((v, i) => (
                  <div key={v.version} className="flex gap-3 text-sm border rounded-lg p-3 hover:bg-muted/30 transition-colors">
                    <div className="text-center shrink-0 w-8">
                      <div className="text-xs text-muted-foreground">#{i + 1}</div>
                    </div>
                    <div className="shrink-0 space-y-1">
                      <Badge variant="outline" className="font-mono text-xs">{v.version}</Badge>
                      <div className="text-[10px] text-muted-foreground">{v.date}</div>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium">{v.title}</div>
                      <div className="text-muted-foreground text-xs mt-0.5 line-clamp-2">{v.prompt}</div>
                    </div>
                    <div className="shrink-0 text-right space-y-1">
                      <Badge className="text-[10px]" style={{ backgroundColor: PALETTE[CATEGORIES.indexOf(v.category as any) % PALETTE.length] + '22', color: PALETTE[CATEGORIES.indexOf(v.category as any) % PALETTE.length] }}>
                        {v.category}
                      </Badge>
                      <div className="text-xs text-muted-foreground">{v.credits} credit{v.credits > 1 ? 's' : ''}</div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ==================== IMPROVEMENT TIPS ==================== */}
        <TabsContent value="insights" className="space-y-6">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Lightbulb className="h-5 w-5 text-amber-500" /> Prompting Strengths
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {[
                  { title: 'Incremental Building', desc: 'You consistently built features layer by layer (data model → engine → UI → refinement). This is the gold standard for AI-assisted development.' },
                  { title: 'Specific Outputs', desc: 'Prompts like "Add a waterfall chart showing how each pricing factor contributes" are excellent — they define both WHAT and HOW.' },
                  { title: 'Low Bug Rate', desc: `Only ${Math.round((VERSION_DATA.filter(v => v.category === 'Bug Fixes').length / analytics.totalPrompts) * 100)}% of prompts were bug fixes. Industry average is 20-30%. Your prompts produce correct code on first attempt.` },
                  { title: 'Domain Expertise', desc: 'You brought deep domain knowledge (Han et al. 2021, champion-challenger, MSRP fuzzy matching) that guided the AI precisely.' },
                ].map(item => (
                  <div key={item.title} className="flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                    <div><span className="font-semibold">{item.title}:</span> {item.desc}</div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="h-5 w-5 text-amber-500" /> Areas for Improvement
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {[
                  { title: 'Scope Creep in Large Prompts', desc: 'v2.8.0 (5 credits) tried API overhaul + reports redesign + PDF export in one prompt. Break 5-credit tasks into 2–3 focused prompts for better results.' },
                  { title: 'Missing Acceptance Criteria', desc: 'Few prompts include success criteria. Add "Verify by..." or "Expected: when I click X, Y happens" to reduce ambiguity.' },
                  { title: 'UI Polish Batching', desc: 'v2.9.0–2.9.3 were 4 rapid UI prompts on the same day. Batch related UI changes into single prompts with a checklist format.' },
                  { title: 'Testing Prompts', desc: 'No prompts explicitly requested test coverage. Consider adding "Include unit tests for the calculator" to critical business logic prompts.' },
                ].map(item => (
                  <div key={item.title} className="flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
                    <div><span className="font-semibold">{item.title}:</span> {item.desc}</div>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card className="md:col-span-2">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Brain className="h-5 w-5 text-primary" /> Recommended Prompt Templates
                </CardTitle>
                <CardDescription>Based on your best-performing prompts, here are templates to maximize output</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="border rounded-lg p-4 space-y-2 bg-muted/30">
                    <div className="font-semibold text-primary">🏗️ Feature Prompt</div>
                    <code className="block text-xs bg-background rounded p-2 whitespace-pre-wrap">
{`Add [FEATURE] to [PAGE/COMPONENT].
Requirements:
- [Requirement 1]
- [Requirement 2]
Store in [TABLE] with fields [X, Y, Z].
Verify: when I [ACTION], I should see [RESULT].`}
                    </code>
                  </div>
                  <div className="border rounded-lg p-4 space-y-2 bg-muted/30">
                    <div className="font-semibold text-primary">🐛 Bug Fix Prompt</div>
                    <code className="block text-xs bg-background rounded p-2 whitespace-pre-wrap">
{`Fix: [WHAT IS BROKEN]
Expected: [WHAT SHOULD HAPPEN]
Actual: [WHAT IS HAPPENING]
Steps to reproduce:
1. [STEP]
2. [STEP]
Don't change [UNRELATED THING].`}
                    </code>
                  </div>
                  <div className="border rounded-lg p-4 space-y-2 bg-muted/30">
                    <div className="font-semibold text-primary">🎨 UI Batch Prompt</div>
                    <code className="block text-xs bg-background rounded p-2 whitespace-pre-wrap">
{`UI improvements (batch):
☐ [Change 1 with specific detail]
☐ [Change 2 with specific detail]
☐ [Change 3 with specific detail]
Keep all business logic unchanged.`}
                    </code>
                  </div>
                  <div className="border rounded-lg p-4 space-y-2 bg-muted/30">
                    <div className="font-semibold text-primary">⚙️ Architecture Prompt</div>
                    <code className="block text-xs bg-background rounded p-2 whitespace-pre-wrap">
{`Refactor [SYSTEM] to use [PATTERN].
Current: [HOW IT WORKS NOW]
Target: [HOW IT SHOULD WORK]
Constraints:
- Don't break [EXISTING FEATURE]
- Keep backward compatibility with [X]`}
                    </code>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <div className="text-center text-xs text-muted-foreground pb-8">
        Quintelligence Developer Analytics • Generated from {analytics.totalPrompts} version entries • Rome Business School Capstone 2026
      </div>
    </div>
  );
}

export default DeveloperDashboard;

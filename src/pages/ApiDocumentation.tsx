import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import {
  Code,
  Copy,
  CheckCircle,
  Zap,
  Shield,
  BookOpen,
  Truck,
  Users,
  Key,
  Lock,
  PlayCircle,
  ChevronDown,
  Brain,
  Sparkles,
  Database,
  Search,
  FileText,
  Layers
} from 'lucide-react';
import { ApiTester } from '@/components/docs/ApiTester';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const API_BASE_URL = import.meta.env.VITE_SUPABASE_URL;

export default function ApiDocumentation() {
  const [copied, setCopied] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>('endpoints');

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(null), 2000);
  };

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  return (
    <div className="animate-fade-in space-y-8">
      <header className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <Code className="w-8 h-8" />
          API Documentation
        </h1>
        <p className="page-description">
          Complete reference for all API endpoints with interactive testing and code examples.
        </p>
      </header>

      {/* Quick Start Alert */}
      <Alert className="border-primary/50 bg-primary/5">
        <Zap className="w-4 h-4" />
        <AlertTitle>5 API Endpoints Available</AlertTitle>
        <AlertDescription>
          <code className="text-xs bg-muted px-1 rounded">valuate-bus</code> for valuations, 
          <code className="text-xs bg-muted px-1 rounded mx-1">ai-market-estimate</code> for AI pricing,
          <code className="text-xs bg-muted px-1 rounded mx-1">ai-valuation-enhance</code> for AI enhancement,
          <code className="text-xs bg-muted px-1 rounded mx-1">bulk-valuate</code> for bulk operations,
          <code className="text-xs bg-muted px-1 rounded mx-1">lookup-original-price</code> for MSRP lookup.
        </AlertDescription>
      </Alert>

      {/* Feature Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Truck className="w-4 h-4 text-primary" />
              Valuation
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Single, fleet & batch bus valuations with full transparency data.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Brain className="w-4 h-4 text-primary" />
              AI Market
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            AI-powered current auction market value estimates.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-primary" />
              AI Enhance
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Fill missing fields, refine prices, and generate AI comparables.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Search className="w-4 h-4 text-primary" />
              Bulk Ops
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            AI input detection, CSV column mapping, and URL extraction.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Database className="w-4 h-4 text-primary" />
              MSRP Lookup
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Original factory price lookup with AI fallback.
          </CardContent>
        </Card>
      </div>

      {/* API Tester Section */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <PlayCircle className="h-6 w-6 text-primary" />
          <h2 className="text-2xl font-bold">Interactive API Tester</h2>
        </div>
        <p className="text-muted-foreground">
          Test all endpoints in real-time with prepopulated templates. Select a template, edit the request, and see responses instantly.
        </p>
        <ApiTester />
      </div>

      <Separator />

      {/* Authentication Section */}
      <div className="space-y-4">
        <Collapsible open={expandedSection === 'authentication'} onOpenChange={() => toggleSection('authentication')}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-4 h-auto">
              <div className="flex items-center gap-3">
                <Key className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <h2 className="text-xl font-semibold">Authentication</h2>
                  <p className="text-sm text-muted-foreground">How to authenticate API requests</p>
                </div>
              </div>
              <ChevronDown className={`h-5 w-5 transition-transform ${expandedSection === 'authentication' ? 'rotate-180' : ''}`} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-4 pt-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Lock className="h-5 w-5" />
                  Authentication Methods
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-muted/50">
                    <h4 className="font-semibold mb-2 flex items-center gap-2">
                      <Badge>Recommended</Badge>
                      Bearer Token
                    </h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Pass your API key or session token in the Authorization header.
                    </p>
                    <pre className="p-2 rounded bg-sidebar text-xs font-mono">
                      Authorization: Bearer YOUR_API_KEY
                    </pre>
                  </div>
                  <div className="p-4 rounded-lg bg-muted/50">
                    <h4 className="font-semibold mb-2">X-API-Key Header</h4>
                    <p className="text-sm text-muted-foreground mb-3">
                      Alternative method using a custom header (valuate-bus only).
                    </p>
                    <pre className="p-2 rounded bg-sidebar text-xs font-mono">
                      X-API-Key: YOUR_API_KEY
                    </pre>
                  </div>
                </div>

                <Alert>
                  <Shield className="h-4 w-4" />
                  <AlertTitle>Obtaining API Keys</AlertTitle>
                  <AlertDescription>
                    <ul className="list-disc list-inside mt-2 space-y-1 text-sm">
                      <li><strong>Session Token:</strong> Use your logged-in session token for authenticated user requests</li>
                      <li><strong>Service Key:</strong> Contact your administrator for a service-level API key</li>
                      <li><strong>Anon Key:</strong> Public read-only operations (limited functionality)</li>
                    </ul>
                  </AlertDescription>
                </Alert>

                <div className="p-4 rounded-lg border border-destructive/50 bg-destructive/5">
                  <h4 className="font-semibold text-destructive mb-2">Error Responses</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <code className="bg-muted px-2 py-1 rounded">401 Unauthorized</code>
                    <span>Missing or invalid API key</span>
                    <code className="bg-muted px-2 py-1 rounded">403 Forbidden</code>
                    <span>API key lacks required permissions</span>
                    <code className="bg-muted px-2 py-1 rounded">429 Too Many Requests</code>
                    <span>Rate limit exceeded (AI endpoints)</span>
                    <code className="bg-muted px-2 py-1 rounded">402 Payment Required</code>
                    <span>AI credits depleted</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <Separator />

      {/* Endpoint Reference */}
      <div className="space-y-4">
        <Collapsible open={expandedSection === 'endpoints'} onOpenChange={() => toggleSection('endpoints')}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-4 h-auto">
              <div className="flex items-center gap-3">
                <Layers className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <h2 className="text-xl font-semibold">Endpoint Reference</h2>
                  <p className="text-sm text-muted-foreground">Detailed schema for all 5 endpoints</p>
                </div>
              </div>
              <ChevronDown className={`h-5 w-5 transition-transform ${expandedSection === 'endpoints' ? 'rotate-180' : ''}`} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-8 pt-4">

            {/* 1. valuate-bus */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                <h3 className="text-lg font-semibold">/functions/v1/valuate-bus</h3>
                <Badge>Core</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Primary valuation endpoint. Supports single bus, multi-bus batch, and fleet modes with automatic discount tiers.
                Returns reserve price, starting price, buy-it-now price, reason-code predictors, confidence scores, and asset classification.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Request: Single Bus</CardTitle>
                    <CardDescription>Use <code className="text-xs bg-muted px-1 rounded">bus</code> object</CardDescription>
                  </CardHeader>
                  <CardContent className="text-xs space-y-1">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">make*</code><span>Manufacturer</span>
                      <code className="bg-muted px-1 rounded">model*</code><span>Model name</span>
                      <code className="bg-muted px-1 rounded">year*</code><span>Manufacturing year</span>
                      <code className="bg-muted px-1 rounded">mileage*</code><span>Odometer (km)</span>
                      <code className="bg-muted px-1 rounded">euroNorm</code><span>Euro 0–6</span>
                      <code className="bg-muted px-1 rounded">conditionRating</code><span>1–10 scale</span>
                      <code className="bg-muted px-1 rounded">height</code><span>Height (m)</span>
                      <code className="bg-muted px-1 rounded">kw</code><span>Engine power (kW)</span>
                      <code className="bg-muted px-1 rounded">scrapFlg</code><span>Actual scrap sale</span>
                      <code className="bg-muted px-1 rounded">toBeScrapped</code><span>Legal scrap pending</span>
                      <code className="bg-muted px-1 rounded">seats</code><span>Seat count</span>
                      <code className="bg-muted px-1 rounded">standingPlaces</code><span>Standing capacity</span>
                      <code className="bg-muted px-1 rounded">vin</code><span>Vehicle ID number</span>
                      <code className="bg-muted px-1 rounded">wifi / toilet</code><span>Feature flags</span>
                      <code className="bg-muted px-1 rounded">serviceHistoryType</code><span>full / partial / none</span>
                    </div>
                    <p className="text-muted-foreground mt-2">* Required fields</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Request: Fleet Mode</CardTitle>
                    <CardDescription>Use <code className="text-xs bg-muted px-1 rounded">buses[]</code> + <code className="text-xs bg-muted px-1 rounded">fleet</code></CardDescription>
                  </CardHeader>
                  <CardContent className="text-xs space-y-1">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">buses[]</code><span>Array of bus objects</span>
                      <code className="bg-muted px-1 rounded">fleet.enabled</code><span>Enable fleet mode</span>
                      <code className="bg-muted px-1 rounded">applyFleetDiscount</code><span>Apply bulk discount</span>
                      <code className="bg-muted px-1 rounded">customDiscountPercent</code><span>Override %</span>
                    </div>
                    <div className="mt-3 p-2 rounded bg-muted/50">
                      <h5 className="font-medium mb-1">Fleet Discount Tiers</h5>
                      <div className="grid grid-cols-2 gap-1">
                        <span>10+ buses</span><span className="font-mono">8%</span>
                        <span>6–9 buses</span><span className="font-mono">5%</span>
                        <span>3–5 buses</span><span className="font-mono">3%</span>
                        <span>2 buses</span><span className="font-mono">2%</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">seller / buyer (optional)</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">orgName</code><span>Seller org</span>
                      <code className="bg-muted px-1 rounded">urgencyScore</code><span>1–10 urgency</span>
                      <code className="bg-muted px-1 rounded">storageCostPerDay</code><span>Holding cost</span>
                      <code className="bg-muted px-1 rounded">region</code><span>Buyer market</span>
                      <code className="bg-muted px-1 rounded">maxBudget</code><span>Budget cap</span>
                      <code className="bg-muted px-1 rounded">shippingSensitivity</code><span>low/medium/high</span>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Response</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">pricing</code><span>Reserve, starting, buy-it-now, ranges</span>
                      <code className="bg-muted px-1 rounded">predictors[]</code><span>Reason codes with impact %</span>
                      <code className="bg-muted px-1 rounded">confidence</code><span>Overall score + breakdown</span>
                      <code className="bg-muted px-1 rounded">assetClassification</code><span>active / scrap / pending-scrap</span>
                      <code className="bg-muted px-1 rounded">fleetSummary</code><span>Fleet totals & discount (fleet mode)</span>
                      <code className="bg-muted px-1 rounded">storageData</code><span>Request ID, audit trail</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            <Separator />

            {/* 2. ai-market-estimate */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                <h3 className="text-lg font-semibold">/functions/v1/ai-market-estimate</h3>
                <Badge variant="secondary">AI</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Uses AI (Gemini / GPT) to estimate the <strong>current auction/resale market value</strong> of a bus.
                Includes reasoning, price range, and market context. Falls back to a local MSRP depreciation model if AI is unavailable.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Request</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">make*</code><span>Manufacturer</span>
                      <code className="bg-muted px-1 rounded">model*</code><span>Model name</span>
                      <code className="bg-muted px-1 rounded">year*</code><span>Manufacturing year</span>
                      <code className="bg-muted px-1 rounded">mileage</code><span>Odometer (km)</span>
                      <code className="bg-muted px-1 rounded">euroNorm</code><span>Euro standard</span>
                      <code className="bg-muted px-1 rounded">conditionRating</code><span>1–10 scale</span>
                      <code className="bg-muted px-1 rounded">kw</code><span>Engine power (kW)</span>
                      <code className="bg-muted px-1 rounded">height</code><span>Height (m)</span>
                      <code className="bg-muted px-1 rounded">scrapFlg</code><span>Scrap flag</span>
                      <code className="bg-muted px-1 rounded">toBeScrapped</code><span>Legal scrap</span>
                      <code className="bg-muted px-1 rounded">serviceHistory</code><span>full/partial/none</span>
                    </div>
                    <p className="text-muted-foreground mt-2">* Required fields</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Response</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">estimatedPrice</code><span>Current market value (€)</span>
                      <code className="bg-muted px-1 rounded">confidence</code><span>0–1 confidence score</span>
                      <code className="bg-muted px-1 rounded">reasoning</code><span>AI explanation paragraph</span>
                      <code className="bg-muted px-1 rounded">priceRange</code><span>{"{ low, high }"}</span>
                      <code className="bg-muted px-1 rounded">marketContext</code><span>Market trend note</span>
                    </div>
                    <div className="mt-3 p-2 rounded bg-muted/50 text-muted-foreground">
                      <strong>Fallback:</strong> If AI is unavailable, returns a local MSRP depreciation estimate with <code>confidence: 0.45</code>.
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            <Separator />

            {/* 3. ai-valuation-enhance */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                <h3 className="text-lg font-semibold">/functions/v1/ai-valuation-enhance</h3>
                <Badge variant="secondary">AI</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Takes an existing valuation and uses AI to estimate missing fields (e.g. mileage, euroNorm), 
                refine the price, suggest comparable sales, and provide market insights. Uses ✦ symbol to mark AI-generated suggestions.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Request</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">busData.make*</code><span>Manufacturer</span>
                      <code className="bg-muted px-1 rounded">busData.model*</code><span>Model name</span>
                      <code className="bg-muted px-1 rounded">busData.year*</code><span>Year</span>
                      <code className="bg-muted px-1 rounded">busData.mileage*</code><span>Odometer (km)</span>
                      <code className="bg-muted px-1 rounded">busData.euroNorm</code><span>Euro standard</span>
                      <code className="bg-muted px-1 rounded">busData.conditionRating</code><span>1–10</span>
                      <code className="bg-muted px-1 rounded">busData.vin</code><span>VIN</span>
                      <code className="bg-muted px-1 rounded">currentPrice*</code><span>Existing valuation (€)</span>
                      <code className="bg-muted px-1 rounded">missingFields</code><span>Array of field names to estimate</span>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Response</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">estimatedFields[]</code><span>Field, value, confidence%, reasoning</span>
                      <code className="bg-muted px-1 rounded">refinedPrice</code><span>AI-refined price (€)</span>
                      <code className="bg-muted px-1 rounded">priceConfidence</code><span>Confidence %</span>
                      <code className="bg-muted px-1 rounded">priceReasoning</code><span>Explanation</span>
                      <code className="bg-muted px-1 rounded">comparables[]</code><span>2–3 comparable sales</span>
                      <code className="bg-muted px-1 rounded">marketInsights[]</code><span>Key market observations</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            <Separator />

            {/* 4. bulk-valuate */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                <h3 className="text-lg font-semibold">/functions/v1/bulk-valuate</h3>
                <Badge variant="secondary">AI</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Multi-purpose bulk operations endpoint with 3 modes: <strong>detect_input</strong> (classify raw text as VINs, URLs, or listing data),
                <strong> map_csv</strong> (AI-map CSV headers to bus fields), and <strong>fetch_urls</strong> (scrape listing URLs and extract bus data + hero images).
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Mode: detect_input</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">mode*</code><span>"detect_input"</span>
                      <code className="bg-muted px-1 rounded">payload.text*</code><span>Raw user input text</span>
                    </div>
                    <div className="mt-2 text-muted-foreground">
                      Returns: <code>input_type</code> (urls/vins/listing_data/mixed), extracted <code>urls[]</code>, <code>vins[]</code>, <code>buses[]</code>, and a summary.
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Mode: map_csv</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">mode*</code><span>"map_csv"</span>
                      <code className="bg-muted px-1 rounded">payload.headers*</code><span>CSV column headers</span>
                      <code className="bg-muted px-1 rounded">payload.sampleRows*</code><span>First 5 data rows</span>
                    </div>
                    <div className="mt-2 text-muted-foreground">
                      Returns: <code>mappings[]</code> with csvHeader → busField + confidence.
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Mode: fetch_urls</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">mode*</code><span>"fetch_urls"</span>
                      <code className="bg-muted px-1 rounded">payload.urls*</code><span>Array of listing URLs (max 20)</span>
                    </div>
                    <div className="mt-2 text-muted-foreground">
                      Returns: <code>results[]</code> with extracted bus data (make, model, year, mileage, VIN, imageUrl) per URL.
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

            <Separator />

            {/* 5. lookup-original-price */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <Badge variant="outline" className="font-mono text-xs">POST</Badge>
                <h3 className="text-lg font-semibold">/functions/v1/lookup-original-price</h3>
                <Badge>Core</Badge>
              </div>
              <p className="text-sm text-muted-foreground">
                Looks up the <strong>original factory MSRP</strong> (brand-new price) for a bus make/model.
                Checks the database first, then falls back to AI estimation. AI results are cached for future lookups.
                Includes a sanity floor of €80,000 (no new European bus costs less).
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Request</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">make*</code><span>Manufacturer</span>
                      <code className="bg-muted px-1 rounded">model*</code><span>Model name</span>
                      <code className="bg-muted px-1 rounded">variant</code><span>Optional variant</span>
                      <code className="bg-muted px-1 rounded">year</code><span>Manufacturing year</span>
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Response</CardTitle>
                  </CardHeader>
                  <CardContent className="text-xs">
                    <div className="grid grid-cols-2 gap-1">
                      <code className="bg-muted px-1 rounded">originalPrice</code><span>Factory MSRP (€)</span>
                      <code className="bg-muted px-1 rounded">source</code><span>database / ai / fallback</span>
                      <code className="bg-muted px-1 rounded">confidence</code><span>0–1 score</span>
                      <code className="bg-muted px-1 rounded">details</code><span>Make, model, year range, source info</span>
                      <code className="bg-muted px-1 rounded">aiReasoning</code><span>AI explanation (if source=ai)</span>
                    </div>
                    <div className="mt-2 p-2 rounded bg-muted/50 text-muted-foreground">
                      <strong>Cascade:</strong> DB exact match (≥70% confidence) → DB make average → AI estimate → €280k fallback.
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>

          </CollapsibleContent>
        </Collapsible>
      </div>

      <Separator />

      {/* Rate Limits & Best Practices */}
      <div className="space-y-4">
        <Collapsible open={expandedSection === 'best-practices'} onOpenChange={() => toggleSection('best-practices')}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-4 h-auto">
              <div className="flex items-center gap-3">
                <BookOpen className="h-5 w-5 text-primary" />
                <div className="text-left">
                  <h2 className="text-xl font-semibold">Best Practices & Rate Limits</h2>
                  <p className="text-sm text-muted-foreground">Guidelines for production usage</p>
                </div>
              </div>
              <ChevronDown className={`h-5 w-5 transition-transform ${expandedSection === 'best-practices' ? 'rotate-180' : ''}`} />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="space-y-4 pt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Zap className="h-4 w-4" />
                    Performance Tips
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground space-y-2">
                  <ul className="list-disc list-inside space-y-1">
                    <li>Use <code className="text-xs bg-muted px-1 rounded">valuate-bus</code> for deterministic, fast valuations (~200ms)</li>
                    <li>AI endpoints take 2–10s — cache results on your side</li>
                    <li>Use <code className="text-xs bg-muted px-1 rounded">lookup-original-price</code> once per make/model — it auto-caches in DB</li>
                    <li>For bulk operations, <code className="text-xs bg-muted px-1 rounded">fetch_urls</code> processes max 20 URLs per call</li>
                    <li>Include <code className="text-xs bg-muted px-1 rounded">euroNorm</code> and <code className="text-xs bg-muted px-1 rounded">conditionRating</code> for highest confidence scores</li>
                  </ul>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Shield className="h-4 w-4" />
                    Rate Limits
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground space-y-2">
                  <ul className="list-disc list-inside space-y-1">
                    <li><strong>valuate-bus:</strong> No explicit rate limit (deterministic)</li>
                    <li><strong>AI endpoints:</strong> Subject to AI gateway rate limits (429 on excess)</li>
                    <li><strong>bulk-valuate fetch_urls:</strong> Max 20 URLs per request</li>
                    <li><strong>AI credits:</strong> 402 returned when credits are depleted</li>
                    <li>All requests are logged — repeated identical calls are idempotent but consume credits</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </div>
  );
}

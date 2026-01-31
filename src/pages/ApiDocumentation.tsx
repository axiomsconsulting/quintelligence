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
  FileJson,
  Terminal,
  Braces,
  Zap,
  Shield,
  BookOpen,
  Truck,
  Users,
  Key,
  Lock,
  PlayCircle,
  ChevronDown
} from 'lucide-react';
import { ApiTester } from '@/components/docs/ApiTester';
import { BrandedApiEndpoint } from '@/components/docs/BrandedApiEndpoint';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

const API_BASE_URL = import.meta.env.VITE_SUPABASE_URL;

export default function ApiDocumentation() {
  const [copied, setCopied] = useState<string | null>(null);
  const [expandedSection, setExpandedSection] = useState<string | null>('authentication');

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(null), 2000);
  };

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  // Code examples
  const singleBusExample = `curl -X POST "${API_BASE_URL}/functions/v1/valuate-bus" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "bus": {
      "make": "Mercedes-Benz",
      "model": "Tourismo",
      "year": 2019,
      "mileage": 285000,
      "euroNorm": "Euro 6",
      "height": 3.5,
      "scrapFlg": false,
      "vin": "WDB12345678901234"
    },
    "seller": {
      "orgName": "TransCo Fleet",
      "urgencyScore": 5
    },
    "options": {
      "includeTransparencyData": true
    }
  }'`;

  const fleetExample = `curl -X POST "${API_BASE_URL}/functions/v1/valuate-bus" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "buses": [
      { "make": "Mercedes-Benz", "model": "Intouro", "year": 2018, "mileage": 320000, "euroNorm": "Euro 6" },
      { "make": "Mercedes-Benz", "model": "Intouro", "year": 2018, "mileage": 335000, "euroNorm": "Euro 6" },
      { "make": "Mercedes-Benz", "model": "Intouro", "year": 2018, "mileage": 310000, "euroNorm": "Euro 6" }
    ],
    "fleet": {
      "enabled": true,
      "options": { "applyFleetDiscount": true }
    },
    "options": { "includeTransparencyData": true }
  }'`;

  const javascriptExample = `// Unified Valuation API
const API_URL = "${API_BASE_URL}/functions/v1/valuate-bus";

// Single bus valuation
const singleResult = await fetch(API_URL, {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${API_KEY}\`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    bus: {
      make: "Mercedes-Benz",
      model: "Tourismo",
      year: 2019,
      mileage: 285000,
      euroNorm: "Euro 6"
    }
  })
}).then(r => r.json());

// Fleet valuation with discount
const fleetResult = await fetch(API_URL, {
  method: "POST",
  headers: {
    "Authorization": \`Bearer \${API_KEY}\`,
    "Content-Type": "application/json"
  },
  body: JSON.stringify({
    buses: [
      { make: "MAN", model: "Lion's Coach", year: 2020, mileage: 180000, euroNorm: "Euro 6" },
      { make: "MAN", model: "Lion's Coach", year: 2020, mileage: 195000, euroNorm: "Euro 6" }
    ],
    fleet: { enabled: true }
  })
}).then(r => r.json());

console.log("Single Reserve:", singleResult.pricing.suggestedReservePrice);
console.log("Fleet Total:", fleetResult.fleetSummary.fleetDiscountedTotal);
console.log("Fleet Discount:", fleetResult.fleetSummary.fleetDiscountPercent * 100 + "%");`;

  const pythonExample = `import requests

API_URL = "${API_BASE_URL}/functions/v1/valuate-bus"
API_KEY = "YOUR_API_KEY"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

# Single bus valuation
single_response = requests.post(API_URL, headers=headers, json={
    "bus": {
        "make": "Setra",
        "model": "S 417 GT-HD",
        "year": 2017,
        "mileage": 420000,
        "euroNorm": "Euro 6",
        "height": 3.75
    },
    "options": {"includeTransparencyData": True}
})

single = single_response.json()
print(f"Reserve Price: €{single['pricing']['suggestedReservePrice']:,}")
print(f"Confidence: {single['confidence']['overall'] * 100:.1f}%")

# Fleet valuation
fleet_response = requests.post(API_URL, headers=headers, json={
    "buses": [
        {"make": "Volvo", "model": "9700", "year": 2019, "mileage": 280000, "euroNorm": "Euro 6"},
        {"make": "Volvo", "model": "9700", "year": 2019, "mileage": 295000, "euroNorm": "Euro 6"},
        {"make": "Volvo", "model": "9700", "year": 2019, "mileage": 270000, "euroNorm": "Euro 6"}
    ],
    "fleet": {"enabled": True}
})

fleet = fleet_response.json()
print(f"\\nFleet Total: €{fleet['fleetSummary']['fleetDiscountedTotal']:,}")
print(f"Discount: {fleet['fleetSummary']['fleetDiscountPercent'] * 100:.0f}%")
print(f"Per Unit: €{fleet['fleetSummary']['fleetDiscountedPerUnit']:,}")`;

  const singleResponseExample = JSON.stringify({
    success: true,
    timestamp: "2025-01-29T12:00:00Z",
    apiVersion: "2.0.0",
    mode: "single",
    pricing: {
      suggestedReservePrice: 85000,
      suggestedStartingPrice: 63750,
      suggestedBuyItNowPrice: 93500,
      expectedFinalPrice: 86700,
      ranges: {
        reserve: { low: 76500, high: 93500, confidence: 0.85 },
        final: { low: 79764, high: 93636, confidence: 0.765 }
      }
    },
    confidence: {
      overall: 0.85,
      level: "high",
      factors: {
        dataCompleteness: 0.9,
        marketDataAvailability: 0.85,
        comparableSalesCount: 0.8,
        modelAccuracy: 0.87
      }
    },
    predictors: [
      {
        code: "EUR001",
        name: "Euro Norm Premium",
        value: "Euro 6",
        impact: "positive",
        priceImpact: 40,
        confidence: 0.95,
        reasoning: "Euro 6 commands premium for unrestricted city zone access",
        category: "EUR",
        mlWeight: "high"
      },
      {
        code: "BRD001",
        name: "Premium Brand Uplift",
        value: "Mercedes-Benz",
        impact: "positive",
        priceImpact: 20,
        confidence: 0.88,
        reasoning: "Mercedes-Benz commands premium due to build quality and resale value",
        category: "BRD",
        mlWeight: "medium"
      },
      {
        code: "AGE001",
        name: "Standard Depreciation",
        value: "6 years",
        impact: "negative",
        priceImpact: -39,
        confidence: 0.88,
        reasoning: "6.5% annual depreciation rate applied (6 years = 39%)",
        category: "AGE",
        mlWeight: "high"
      }
    ],
    assetClassification: {
      category: "active",
      subcategory: "Long-Distance Coach"
    },
    storageData: {
      requestId: "VAL-1706529600000-ABC123XYZ",
      inputHash: "sha256:a1b2c3d4e5f6...",
      responseSummary: "2019 Mercedes-Benz Tourismo valued at €85,000"
    }
  }, null, 2);

  const fleetResponseExample = JSON.stringify({
    success: true,
    timestamp: "2025-01-29T12:00:00Z",
    apiVersion: "2.0.0",
    mode: "fleet",
    busCount: 3,
    individual: [
      { busIndex: 0, vin: null, valuation: { pricing: { suggestedReservePrice: 72000 } } },
      { busIndex: 1, vin: null, valuation: { pricing: { suggestedReservePrice: 70500 } } },
      { busIndex: 2, vin: null, valuation: { pricing: { suggestedReservePrice: 73000 } } }
    ],
    fleetSummary: {
      totalReservePrice: 215500,
      totalStartingPrice: 161625,
      totalBuyItNowPrice: 237050,
      averagePricePerUnit: 71833,
      busCount: 3,
      fleetDiscountPercent: 0.03,
      fleetDiscountAmount: 6465,
      fleetDiscountedTotal: 209035,
      fleetDiscountedPerUnit: 69678,
      confidenceScore: 0.85,
      reasoning: "Fleet valuation for 3 Mercedes-Benz buses (2018). Combined reserve: €215,500 (avg €71,833/unit). Bulk sale discount of 3% applied, saving €6,465.",
      priceRange: { low: 188131, high: 229938 }
    },
    transparency: {
      modelVersion: "2.0.0",
      fleetDiscountTiers: [
        { minCount: 10, discount: 0.08 },
        { minCount: 6, discount: 0.05 },
        { minCount: 3, discount: 0.03 },
        { minCount: 2, discount: 0.02 }
      ]
    },
    storageData: {
      requestId: "VAL-1706529600000-FLEET456",
      responseSummary: "Fleet of 3 buses valued at €209,035"
    }
  }, null, 2);

  return (
    <div className="animate-fade-in space-y-8">
      <header className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <Code className="w-8 h-8" />
          API Documentation
        </h1>
        <p className="page-description">
          Complete reference for the Valuation API with interactive testing and code examples.
        </p>
      </header>

      {/* Branded API Endpoint */}
      <BrandedApiEndpoint endpoint="valuate-bus" />

      {/* Quick Start Alert */}
      <Alert className="border-primary/50 bg-primary/5">
        <Zap className="w-4 h-4" />
        <AlertTitle>Unified Valuation API</AlertTitle>
        <AlertDescription>
          One endpoint handles single bus, fleet, and batch valuations. Use <code className="text-xs bg-muted px-1 rounded">bus</code> for single, 
          <code className="text-xs bg-muted px-1 rounded mx-1">buses[]</code> for multiple, and add <code className="text-xs bg-muted px-1 rounded">fleet.enabled: true</code> for fleet discounts.
        </AlertDescription>
      </Alert>

      {/* Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Truck className="w-4 h-4 text-primary" />
              Single Valuation
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Value individual vehicles with full transparency data and reason codes.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Fleet Valuation
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Multi-bus valuations with automatic fleet discounts (2-8% based on quantity).
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="w-4 h-4 text-primary" />
              Authentication
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Secure API access via Bearer tokens or API keys in headers.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary" />
              Audit Trail
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Every request generates audit data for compliance and traceability.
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
          Test the API in real-time with prepopulated templates. See responses instantly and copy ready-made code.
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
                      Alternative method using a custom header.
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
                  </div>
                </div>
              </CardContent>
            </Card>
          </CollapsibleContent>
        </Collapsible>
      </div>

      <Separator />

      {/* Code Examples Section */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold">Code Examples</h2>
        
        <Tabs defaultValue="single-curl" className="space-y-4">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="single-curl" className="gap-1 text-xs">
              <Terminal className="w-3 h-3" />
              Single (cURL)
            </TabsTrigger>
            <TabsTrigger value="fleet-curl" className="gap-1 text-xs">
              <Users className="w-3 h-3" />
              Fleet (cURL)
            </TabsTrigger>
            <TabsTrigger value="javascript" className="gap-1 text-xs">
              <Braces className="w-3 h-3" />
              JavaScript
            </TabsTrigger>
            <TabsTrigger value="python" className="gap-1 text-xs">
              <Code className="w-3 h-3" />
              Python
            </TabsTrigger>
            <TabsTrigger value="single-response" className="gap-1 text-xs">
              <FileJson className="w-3 h-3" />
              Single Response
            </TabsTrigger>
            <TabsTrigger value="fleet-response" className="gap-1 text-xs">
              <FileJson className="w-3 h-3" />
              Fleet Response
            </TabsTrigger>
          </TabsList>

          <TabsContent value="single-curl">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Truck className="w-5 h-5" />
                      Single Bus Valuation
                    </CardTitle>
                    <CardDescription>cURL command for single vehicle</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(singleBusExample, 'single-curl')}>
                    {copied === 'single-curl' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">
                    {singleBusExample}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fleet-curl">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Users className="w-5 h-5" />
                      Fleet Valuation
                    </CardTitle>
                    <CardDescription>cURL command for fleet with automatic discount</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(fleetExample, 'fleet-curl')}>
                    {copied === 'fleet-curl' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[300px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">
                    {fleetExample}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="javascript">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Braces className="w-5 h-5" />
                      JavaScript / TypeScript
                    </CardTitle>
                    <CardDescription>Complete examples for single and fleet modes</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(javascriptExample, 'js')}>
                    {copied === 'js' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">
                    {javascriptExample}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="python">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Code className="w-5 h-5" />
                      Python
                    </CardTitle>
                    <CardDescription>Using requests library</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(pythonExample, 'python')}>
                    {copied === 'python' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">
                    {pythonExample}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="single-response">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileJson className="w-5 h-5" />
                      Single Bus Response
                    </CardTitle>
                    <CardDescription>Full response with predictors and transparency data</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(singleResponseExample, 'single-resp')}>
                    {copied === 'single-resp' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono">
                    {singleResponseExample}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fleet-response">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileJson className="w-5 h-5" />
                      Fleet Response
                    </CardTitle>
                    <CardDescription>Fleet summary with discount tiers</CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(fleetResponseExample, 'fleet-resp')}>
                    {copied === 'fleet-resp' ? <CheckCircle className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono">
                    {fleetResponseExample}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Separator />

      {/* Schema Reference */}
      <div className="space-y-6">
        <h2 className="text-xl font-semibold">API Schema Reference</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Request: Single Bus</CardTitle>
              <CardDescription>Use <code>bus</code> object for single valuation</CardDescription>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <code className="bg-muted px-2 py-1 rounded">make*</code><span>Manufacturer name</span>
                <code className="bg-muted px-2 py-1 rounded">model*</code><span>Model name</span>
                <code className="bg-muted px-2 py-1 rounded">year*</code><span>Manufacturing year</span>
                <code className="bg-muted px-2 py-1 rounded">mileage*</code><span>Odometer (km)</span>
                <code className="bg-muted px-2 py-1 rounded">euroNorm</code><span>Euro 0-6</span>
                <code className="bg-muted px-2 py-1 rounded">height</code><span>Height in meters</span>
                <code className="bg-muted px-2 py-1 rounded">scrapFlg</code><span>Actual scrap sale</span>
                <code className="bg-muted px-2 py-1 rounded">toBeScrapped</code><span>Legal scrap pending</span>
                <code className="bg-muted px-2 py-1 rounded">conditionRating</code><span>1-10 scale</span>
                <code className="bg-muted px-2 py-1 rounded">seats</code><span>Seat count</span>
                <code className="bg-muted px-2 py-1 rounded">standingPlaces</code><span>Standing capacity</span>
                <code className="bg-muted px-2 py-1 rounded">windowType</code><span>single/double glazing</span>
                <code className="bg-muted px-2 py-1 rounded">vin</code><span>Vehicle ID number</span>
              </div>
              <p className="text-xs text-muted-foreground mt-2">* Required fields</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Request: Fleet Mode</CardTitle>
              <CardDescription>Use <code>buses[]</code> array + <code>fleet</code> object</CardDescription>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <code className="bg-muted px-2 py-1 rounded">buses[]</code><span>Array of bus objects</span>
                <code className="bg-muted px-2 py-1 rounded">fleet.enabled</code><span>Enable fleet mode</span>
                <code className="bg-muted px-2 py-1 rounded">fleet.options</code><span>Fleet options</span>
                <code className="bg-muted px-2 py-1 rounded">applyFleetDiscount</code><span>Apply bulk discount</span>
                <code className="bg-muted px-2 py-1 rounded">customDiscountPercent</code><span>Override discount %</span>
              </div>
              <div className="mt-4 p-3 rounded-lg bg-muted/50">
                <h5 className="font-medium text-xs mb-2">Fleet Discount Tiers</h5>
                <div className="grid grid-cols-2 gap-1 text-xs">
                  <span>10+ buses</span><span className="font-mono text-success">8% discount</span>
                  <span>6-9 buses</span><span className="font-mono text-success">5% discount</span>
                  <span>3-5 buses</span><span className="font-mono text-success">3% discount</span>
                  <span>2 buses</span><span className="font-mono text-success">2% discount</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">seller / buyer (optional)</CardTitle>
              <CardDescription>Context for pricing adjustments</CardDescription>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <code className="bg-muted px-2 py-1 rounded">orgName</code><span>Seller organization</span>
                <code className="bg-muted px-2 py-1 rounded">urgencyScore</code><span>1-10 urgency level</span>
                <code className="bg-muted px-2 py-1 rounded">storageCostPerDay</code><span>Daily holding cost</span>
                <code className="bg-muted px-2 py-1 rounded">region</code><span>Buyer target market</span>
                <code className="bg-muted px-2 py-1 rounded">maxBudget</code><span>Buyer's budget cap</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">options (optional)</CardTitle>
              <CardDescription>Control response detail level</CardDescription>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <code className="bg-muted px-2 py-1 rounded">includeComparables</code><span>Include comparable sales</span>
                <code className="bg-muted px-2 py-1 rounded">includeTransparencyData</code><span>Include full predictors</span>
                <code className="bg-muted px-2 py-1 rounded">includeAuditTrail</code><span>Include audit events</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <h3 className="text-lg font-semibold mt-8">Response Fields</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">pricing</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Reserve, starting, buy-it-now prices with confidence ranges
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">predictors[]</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Each factor with reason code, impact %, and explanation
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">confidence</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Overall score with breakdown by data quality factors
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">fleetSummary</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Fleet totals, discounts, per-unit averages (fleet mode only)
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">assetClassification</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Category (active/scrap/pending-scrap) and subcategory
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">storageData</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Request ID, input hash, and audit trail for compliance
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

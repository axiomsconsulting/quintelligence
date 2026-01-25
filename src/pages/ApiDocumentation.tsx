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
  Info,
  Zap,
  Shield,
  BookOpen
} from 'lucide-react';

const API_BASE_URL = import.meta.env.VITE_SUPABASE_URL;

export default function ApiDocumentation() {
  const [copied, setCopied] = useState<string | null>(null);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(null), 2000);
  };

  // Code examples
  const curlExample = `curl -X POST "${API_BASE_URL}/functions/v1/valuate-bus" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "buses": [
      {
        "make": "Mercedes-Benz",
        "model": "Tourismo",
        "year": 2019,
        "mileage": 285000,
        "euroNorm": "Euro 6",
        "height": 3.5,
        "scrapFlg": false,
        "vin": "WDB12345678901234"
      }
    ],
    "seller": {
      "org_name": "TransCo Fleet",
      "urgency_score": 5,
      "storage_cost_per_day": 15
    },
    "buyer": {
      "target_market": "local-eu",
      "max_budget": 120000
    },
    "options": {
      "includeComparables": true,
      "includeTransparencyData": true
    }
  }'`;

  const javascriptExample = `// Using fetch API
const response = await fetch(
  "${API_BASE_URL}/functions/v1/valuate-bus",
  {
    method: "POST",
    headers: {
      "Authorization": \`Bearer \${API_KEY}\`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      buses: [{
        make: "Mercedes-Benz",
        model: "Tourismo",
        year: 2019,
        mileage: 285000,
        euroNorm: "Euro 6",
        height: 3.5,
        scrapFlg: false
      }],
      seller: {
        org_name: "TransCo Fleet",
        urgency_score: 5,
        storage_cost_per_day: 15
      },
      buyer: {
        target_market: "local-eu",
        max_budget: 120000
      },
      options: {
        includeComparables: true,
        includeTransparencyData: true
      }
    })
  }
);

const result = await response.json();

// Access pricing
console.log("Reserve Price:", result.pricing.suggestedReservePrice);
console.log("Starting Price:", result.pricing.suggestedStartingPrice);
console.log("Expected Final:", result.pricing.expectedFinalPrice);

// Access transparency data
result.predictors.forEach(predictor => {
  console.log(\`[\${predictor.code}] \${predictor.name}: \${predictor.priceImpact}%\`);
});

// Store audit data
const auditData = {
  requestId: result.storageData.requestId,
  inputHash: result.storageData.inputHash,
  timestamp: result.timestamp,
  pricing: result.pricing
};
// Save to your database for compliance`;

  const pythonExample = `import requests
import json

API_URL = "${API_BASE_URL}/functions/v1/valuate-bus"
API_KEY = "YOUR_API_KEY"

payload = {
    "buses": [{
        "make": "Mercedes-Benz",
        "model": "Tourismo",
        "year": 2019,
        "mileage": 285000,
        "euroNorm": "Euro 6",
        "height": 3.5,
        "scrapFlg": False
    }],
    "seller": {
        "org_name": "TransCo Fleet",
        "urgency_score": 5,
        "storage_cost_per_day": 15
    },
    "buyer": {
        "target_market": "local-eu",
        "max_budget": 120000
    },
    "options": {
        "includeComparables": True,
        "includeTransparencyData": True
    }
}

response = requests.post(
    API_URL,
    headers={
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    },
    json=payload
)

result = response.json()

# Access pricing
print(f"Reserve Price: €{result['pricing']['suggestedReservePrice']:,}")
print(f"Starting Price: €{result['pricing']['suggestedStartingPrice']:,}")
print(f"Expected Final: €{result['pricing']['expectedFinalPrice']:,}")
print(f"Confidence: {result['confidence']['overall'] * 100:.1f}%")

# Access reason codes for transparency
print("\\nPrice Factors:")
for predictor in result['predictors']:
    impact = "+" if predictor['impact'] == 'positive' else ""
    print(f"  [{predictor['code']}] {predictor['name']}: {impact}{predictor['priceImpact']}%")

# Store for audit compliance
audit_record = {
    "request_id": result['storageData']['requestId'],
    "input_hash": result['storageData']['inputHash'],
    "timestamp": result['timestamp'],
    "reserve_price": result['pricing']['suggestedReservePrice'],
    "confidence": result['confidence']['overall'],
    "reason_codes": result['transparency']['reasonCodes']
}
# Save audit_record to your database`;

  const responseExample = JSON.stringify({
    success: true,
    timestamp: "2025-01-25T12:00:00Z",
    apiVersion: "2.0.0",
    pricing: {
      suggestedReservePrice: 85000,
      suggestedStartingPrice: 68000,
      suggestedBuyItNowPrice: 93500,
      expectedFinalPrice: 87500,
      ranges: {
        reserve: { low: 76500, high: 93500, confidence: 0.85 },
        final: { low: 80500, high: 94500, confidence: 0.77 }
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
        name: "Euro 6 Premium",
        value: "Euro 6",
        impact: "positive",
        priceImpact: 40,
        confidence: 0.95,
        reasoning: "Euro 6 vehicles command +40% premium due to unrestricted city zone access",
        category: "EUR",
        mlWeight: "high"
      },
      {
        code: "AGE001",
        name: "Standard Depreciation",
        value: "6 years",
        impact: "negative",
        priceImpact: -32,
        confidence: 0.88,
        reasoning: "6.5% annual depreciation rate applied (6 years = 32%)",
        category: "AGE",
        mlWeight: "high"
      }
    ],
    transparency: {
      modelVersion: "2.0.0",
      trainingDataCount: 15000,
      lastTrainedAt: "2025-01-18T00:00:00Z",
      reasonCodes: ["EUR001", "AGE001", "MIL001", "BRD001"],
      decisionPath: [
        "[EUR001] Euro 6 Premium: +40% adjustment for city zone access",
        "[AGE001] Standard Depreciation: -32% for 6 years",
        "[MIL001] Mileage Adjustment: 285,000 km recorded",
        "[BRD001] Premium Brand Uplift: Mercedes-Benz +20%"
      ]
    },
    assetClassification: {
      category: "active",
      subcategory: "Long-Distance Coach"
    },
    storageData: {
      requestId: "VAL-1706183200000-ABC123XYZ",
      inputHash: "sha256:a1b2c3d4e5f6...",
      responseSummary: "2019 Mercedes-Benz Tourismo valued at €85,000",
      auditTrail: [
        { timestamp: "2025-01-25T12:00:00.000Z", action: "REQUEST_RECEIVED", details: "Valuation request initiated" },
        { timestamp: "2025-01-25T12:00:00.150Z", action: "COMPS_FOUND", details: "12 comparable sales identified" },
        { timestamp: "2025-01-25T12:00:00.350Z", action: "VALUATION_COMPLETE", details: "Price calculated: €85,000" }
      ]
    }
  }, null, 2);

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <Code className="w-8 h-8" />
          API Documentation
        </h1>
        <p className="page-description">
          Complete reference for the BusValue API with interactive code examples in JavaScript, Python, and cURL.
        </p>
      </header>

      {/* Quick Start */}
      <Alert className="mb-6">
        <Zap className="w-4 h-4" />
        <AlertTitle>Quick Start</AlertTitle>
        <AlertDescription>
          To use the API, you need an API key. Contact your administrator or generate one in Settings.
          All responses include transparency data for audit compliance.
        </AlertDescription>
      </Alert>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="w-4 h-4" />
              Authentication
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Pass your API key in the <code className="text-xs bg-muted px-1 rounded">Authorization</code> header as a Bearer token.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <FileJson className="w-4 h-4" />
              Content Type
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            All requests and responses use <code className="text-xs bg-muted px-1 rounded">application/json</code>.
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              Reason Codes
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            See the <a href="/reason-codes" className="text-primary hover:underline">Reason Codes Wiki</a> for full documentation.
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="curl" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="curl" className="gap-2">
            <Terminal className="w-4 h-4" />
            cURL
          </TabsTrigger>
          <TabsTrigger value="javascript" className="gap-2">
            <Braces className="w-4 h-4" />
            JavaScript
          </TabsTrigger>
          <TabsTrigger value="python" className="gap-2">
            <Code className="w-4 h-4" />
            Python
          </TabsTrigger>
          <TabsTrigger value="response" className="gap-2">
            <FileJson className="w-4 h-4" />
            Response
          </TabsTrigger>
        </TabsList>

        <TabsContent value="curl">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Terminal className="w-5 h-5" />
                    cURL Example
                  </CardTitle>
                  <CardDescription>Command-line example for quick testing</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(curlExample, 'curl')}
                >
                  {copied === 'curl' ? (
                    <CheckCircle className="w-4 h-4 mr-1 text-success" />
                  ) : (
                    <Copy className="w-4 h-4 mr-1" />
                  )}
                  Copy
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">
                  {curlExample}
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
                  <CardDescription>Using fetch API with async/await</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(javascriptExample, 'js')}
                >
                  {copied === 'js' ? (
                    <CheckCircle className="w-4 h-4 mr-1 text-success" />
                  ) : (
                    <Copy className="w-4 h-4 mr-1" />
                  )}
                  Copy
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px]">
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
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(pythonExample, 'python')}
                >
                  {copied === 'python' ? (
                    <CheckCircle className="w-4 h-4 mr-1 text-success" />
                  ) : (
                    <Copy className="w-4 h-4 mr-1" />
                  )}
                  Copy
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[500px]">
                <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">
                  {pythonExample}
                </pre>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="response">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <FileJson className="w-5 h-5" />
                    Extended API Response
                  </CardTitle>
                  <CardDescription>Complete response with transparency data</CardDescription>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopy(responseExample, 'response')}
                >
                  {copied === 'response' ? (
                    <CheckCircle className="w-4 h-4 mr-1 text-success" />
                  ) : (
                    <Copy className="w-4 h-4 mr-1" />
                  )}
                  Copy
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[600px]">
                <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono">
                  {responseExample}
                </pre>
              </ScrollArea>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Request/Response Schema */}
      <div className="mt-8 space-y-6">
        <h2 className="text-xl font-semibold">Request Schema</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">buses[] (required)</CardTitle>
              <CardDescription>Array of bus objects to valuate</CardDescription>
            </CardHeader>
            <CardContent className="text-sm space-y-2">
              <div className="grid grid-cols-2 gap-2 text-xs">
                <code className="bg-muted px-2 py-1 rounded">make</code><span>Required. Manufacturer</span>
                <code className="bg-muted px-2 py-1 rounded">model</code><span>Required. Model name</span>
                <code className="bg-muted px-2 py-1 rounded">year</code><span>Manufacturing year</span>
                <code className="bg-muted px-2 py-1 rounded">mileage</code><span>Odometer in km</span>
                <code className="bg-muted px-2 py-1 rounded">euroNorm</code><span>Euro 0-6</span>
                <code className="bg-muted px-2 py-1 rounded">height</code><span>Height in meters</span>
                <code className="bg-muted px-2 py-1 rounded">scrapFlg</code><span>Boolean scrap status</span>
                <code className="bg-muted px-2 py-1 rounded">vin</code><span>Vehicle ID number</span>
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
                <code className="bg-muted px-2 py-1 rounded">org_name</code><span>Seller organization</span>
                <code className="bg-muted px-2 py-1 rounded">urgency_score</code><span>1-10 urgency level</span>
                <code className="bg-muted px-2 py-1 rounded">target_market</code><span>local-eu, export, etc.</span>
                <code className="bg-muted px-2 py-1 rounded">max_budget</code><span>Buyer's budget cap</span>
              </div>
            </CardContent>
          </Card>
        </div>

        <Separator />

        <h2 className="text-xl font-semibold">Response Fields</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">pricing</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Reserve, starting, and buy-it-now prices with confidence ranges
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
              <CardTitle className="text-sm">transparency</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Model version, comparable sales, and decision path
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
              <CardTitle className="text-sm">assetClassification</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Category (active/scrap) and bundle recommendations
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

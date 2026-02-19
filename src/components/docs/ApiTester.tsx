import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  Play,
  Copy,
  CheckCircle,
  AlertCircle,
  Loader2,
  Clock,
  Send,
  FileJson,
  Code,
  Terminal,
  Zap,
  TrendingUp,
  Truck,
  Users,
  RefreshCw,
  Brain,
  Sparkles,
  Database,
  Search
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

const API_BASE_URL = import.meta.env.VITE_SUPABASE_URL;

// Endpoint definitions
const ENDPOINTS = {
  'valuate-bus': { name: 'Valuation API', description: 'Single, fleet & batch valuations' },
  'ai-market-estimate': { name: 'AI Market Estimate', description: 'AI-powered current market value' },
  'ai-valuation-enhance': { name: 'AI Valuation Enhance', description: 'AI enhancement with missing field estimation' },
  'bulk-valuate': { name: 'Bulk Valuate', description: 'AI input detection, CSV mapping & URL extraction' },
  'lookup-original-price': { name: 'MSRP Lookup', description: 'Original factory price lookup' },
} as const;

type EndpointKey = keyof typeof ENDPOINTS;

// Prepopulated templates
const TEMPLATES = {
  singleBus: {
    name: 'Single Bus Valuation',
    description: 'Value a single coach with full details',
    icon: Truck,
    endpoint: 'valuate-bus' as EndpointKey,
    request: {
      bus: {
        make: 'Mercedes-Benz',
        model: 'Tourismo',
        year: 2019,
        mileage: 285000,
        euroNorm: 'Euro 6',
        height: 3.5,
        conditionRating: 7,
        scrapFlg: false,
        wifi: true,
        toilet: true,
        acPassengers: true,
        vin: 'WDB12345678901234'
      },
      seller: {
        orgName: 'TransCo Fleet',
        urgencyScore: 5,
        storageCostPerDay: 15
      },
      buyer: {
        region: 'local-eu',
        maxBudget: 120000
      },
      options: {
        includeComparables: true,
        includeTransparencyData: true
      }
    }
  },
  fleetValuation: {
    name: 'Fleet Valuation',
    description: 'Value multiple buses with fleet discount',
    icon: Users,
    endpoint: 'valuate-bus' as EndpointKey,
    request: {
      buses: [
        { make: 'Mercedes-Benz', model: 'Intouro', year: 2018, mileage: 320000, euroNorm: 'Euro 6', height: 3.3, conditionRating: 6, vin: 'WDB12345678901001' },
        { make: 'Mercedes-Benz', model: 'Intouro', year: 2018, mileage: 335000, euroNorm: 'Euro 6', height: 3.3, conditionRating: 6, vin: 'WDB12345678901002' },
        { make: 'Mercedes-Benz', model: 'Intouro', year: 2018, mileage: 310000, euroNorm: 'Euro 6', height: 3.3, conditionRating: 7, vin: 'WDB12345678901003' }
      ],
      fleet: { enabled: true, options: { applyFleetDiscount: true } },
      seller: { orgName: 'City Transport Ltd', urgencyScore: 4 },
      options: { includeTransparencyData: true }
    }
  },
  scrapVehicle: {
    name: 'Scrap Vehicle',
    description: 'Value a vehicle marked for scrap',
    icon: RefreshCw,
    endpoint: 'valuate-bus' as EndpointKey,
    request: {
      bus: {
        make: 'Iveco',
        model: 'Crossway',
        year: 2008,
        mileage: 850000,
        euroNorm: 'Euro 4',
        kw: 220,
        scrapFlg: true,
        vin: 'ZCF12345678901234'
      },
      options: { includeTransparencyData: true }
    }
  },
  highValue: {
    name: 'High-Value Coach',
    description: 'Premium luxury coach valuation',
    icon: TrendingUp,
    endpoint: 'valuate-bus' as EndpointKey,
    request: {
      bus: {
        make: 'Setra',
        model: 'S 517 HD',
        year: 2022,
        mileage: 95000,
        euroNorm: 'Euro 6',
        height: 3.85,
        conditionRating: 9,
        wifi: true,
        toilet: true,
        acPassengers: true,
        leatherSeats: true,
        vin: 'WEB12345678901234'
      },
      seller: { orgName: 'Luxury Tours', urgencyScore: 2, storageCostPerDay: 25 },
      buyer: { region: 'export-middle-east', maxBudget: 350000 },
      options: { includeComparables: true, includeTransparencyData: true, includeAuditTrail: true }
    }
  },
  aiMarketEstimate: {
    name: 'AI Market Estimate',
    description: 'Get AI-powered current market value',
    icon: Brain,
    endpoint: 'ai-market-estimate' as EndpointKey,
    request: {
      make: 'Mercedes-Benz',
      model: 'Citaro',
      year: 2013,
      mileage: 930000,
      euroNorm: 'Euro 6',
      conditionRating: 6,
      kw: 220,
      height: 3.1
    }
  },
  aiEnhance: {
    name: 'AI Enhance Valuation',
    description: 'AI fills missing fields & refines price',
    icon: Sparkles,
    endpoint: 'ai-valuation-enhance' as EndpointKey,
    request: {
      busData: {
        make: 'MAN',
        model: "Lion's Coach",
        year: 2017,
        mileage: 420000,
        vin: 'WMAH123456Y000001'
      },
      currentPrice: 65000,
      missingFields: ['euroNorm', 'conditionRating']
    }
  },
  msrpLookup: {
    name: 'MSRP Lookup',
    description: 'Look up original factory price',
    icon: Database,
    endpoint: 'lookup-original-price' as EndpointKey,
    request: {
      make: 'Setra',
      model: 'S 417 GT-HD',
      variant: 'GT-HD',
      year: 2018
    }
  },
  bulkDetect: {
    name: 'Bulk Detect Input',
    description: 'AI detects VINs, URLs or listing data',
    icon: Search,
    endpoint: 'bulk-valuate' as EndpointKey,
    request: {
      mode: 'detect_input',
      payload: {
        text: 'WDB12345678901234\nWDB12345678905678\nhttps://www.truckscout24.de/vehicle/mercedes-benz-tourismo'
      }
    }
  }
};

type TemplateKey = keyof typeof TEMPLATES;

interface ApiResponse {
  success?: boolean;
  timestamp?: string;
  mode?: string;
  pricing?: {
    suggestedReservePrice: number;
    suggestedStartingPrice: number;
    suggestedBuyItNowPrice: number;
  };
  fleetSummary?: {
    totalReservePrice: number;
    fleetDiscountedTotal: number;
    busCount: number;
    fleetDiscountPercent: number;
  };
  estimatedPrice?: number;
  originalPrice?: number;
  refinedPrice?: number;
  error?: string;
  [key: string]: unknown;
}

export function ApiTester() {
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateKey>('singleBus');
  const [activeEndpoint, setActiveEndpoint] = useState<EndpointKey>('valuate-bus');
  const [requestBody, setRequestBody] = useState(JSON.stringify(TEMPLATES.singleBus.request, null, 2));
  const [response, setResponse] = useState<ApiResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [responseTime, setResponseTime] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');

  const handleTemplateChange = (template: TemplateKey) => {
    setSelectedTemplate(template);
    setActiveEndpoint(TEMPLATES[template].endpoint);
    setRequestBody(JSON.stringify(TEMPLATES[template].request, null, 2));
    setResponse(null);
    setResponseTime(null);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(null), 2000);
  };

  const executeRequest = async () => {
    setIsLoading(true);
    setResponse(null);
    const startTime = Date.now();

    try {
      let parsedBody;
      try {
        parsedBody = JSON.parse(requestBody);
      } catch {
        throw new Error('Invalid JSON in request body');
      }

      let authToken = apiKeyInput;
      if (!authToken) {
        const { data: { session } } = await supabase.auth.getSession();
        authToken = session?.access_token || '';
      }

      const res = await fetch(`${API_BASE_URL}/functions/v1/${activeEndpoint}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${authToken}`,
          'Content-Type': 'application/json',
          'apikey': import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '',
        },
        body: JSON.stringify(parsedBody),
      });

      const data = await res.json();
      setResponse(data);
      setResponseTime(Date.now() - startTime);

      if (data.success !== false && !data.error) {
        toast.success('API request successful!');
      } else {
        toast.error(data.error || 'API request failed');
      }
    } catch (error) {
      setResponseTime(Date.now() - startTime);
      setResponse({
        success: false,
        error: error instanceof Error ? error.message : 'Request failed',
      });
      toast.error('Request failed');
    } finally {
      setIsLoading(false);
    }
  };

  const getCurlCommand = () => {
    return `curl -X POST "${API_BASE_URL}/functions/v1/${activeEndpoint}" \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${requestBody.replace(/\n/g, '').replace(/\s+/g, ' ')}'`;
  };

  const getJavaScriptCode = () => {
    return `const response = await fetch(
  "${API_BASE_URL}/functions/v1/${activeEndpoint}",
  {
    method: "POST",
    headers: {
      "Authorization": \`Bearer \${API_KEY}\`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(${requestBody})
  }
);

const result = await response.json();
console.log(result);`;
  };

  const getPythonCode = () => {
    return `import requests

response = requests.post(
    "${API_BASE_URL}/functions/v1/${activeEndpoint}",
    headers={
        "Authorization": f"Bearer {API_KEY}",
        "Content-Type": "application/json"
    },
    json=${requestBody.replace(/"/g, "'").replace(/true/g, 'True').replace(/false/g, 'False').replace(/null/g, 'None')}
)

result = response.json()
print(result)`;
  };

  // Summary renderer for different response types
  const renderSummary = () => {
    if (!response || response.error) return null;
    
    if (response.pricing) {
      return (
        <div className="grid grid-cols-3 gap-2 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Reserve</p>
            <p className="font-bold text-primary">€{response.pricing.suggestedReservePrice?.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Starting</p>
            <p className="font-semibold">€{response.pricing.suggestedStartingPrice?.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Buy It Now</p>
            <p className="font-semibold">€{response.pricing.suggestedBuyItNowPrice?.toLocaleString()}</p>
          </div>
        </div>
      );
    }
    if (response.fleetSummary) {
      return (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Fleet Total</p>
            <p className="font-bold text-primary">€{response.fleetSummary.fleetDiscountedTotal?.toLocaleString()}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Discount</p>
            <p className="font-semibold">{((response.fleetSummary.fleetDiscountPercent || 0) * 100).toFixed(0)}%</p>
          </div>
        </div>
      );
    }
    if (response.estimatedPrice) {
      return (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">AI Estimated Price</p>
            <p className="font-bold text-primary">€{Number(response.estimatedPrice).toLocaleString()}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Confidence</p>
            <p className="font-semibold">{((Number(response.confidence) || 0) * 100).toFixed(0)}%</p>
          </div>
        </div>
      );
    }
    if (response.originalPrice) {
      return (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Original MSRP</p>
            <p className="font-bold text-primary">€{Number(response.originalPrice).toLocaleString()}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Source</p>
            <p className="font-semibold capitalize">{String(response.source || 'unknown')}</p>
          </div>
        </div>
      );
    }
    if (response.refinedPrice) {
      return (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Refined Price</p>
            <p className="font-bold text-primary">€{Number(response.refinedPrice).toLocaleString()}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Confidence</p>
            <p className="font-semibold">{Number(response.priceConfidence || 0)}%</p>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Template Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Quick Templates
          </CardTitle>
          <CardDescription>
            Select a pre-configured template to test different API endpoints and scenarios
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {(Object.entries(TEMPLATES) as [TemplateKey, typeof TEMPLATES[TemplateKey]][]).map(([key, template]) => {
              const Icon = template.icon;
              const isSelected = selectedTemplate === key;
              return (
                <button
                  key={key}
                  onClick={() => handleTemplateChange(key)}
                  className={`p-4 rounded-lg border-2 text-left transition-all ${
                    isSelected
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/50 hover:bg-muted/50'
                  }`}
                >
                  <Icon className={`h-5 w-5 mb-2 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} />
                  <h4 className="font-medium text-sm">{template.name}</h4>
                  <p className="text-xs text-muted-foreground mt-1">{template.description}</p>
                  <Badge variant="outline" className="mt-2 text-[10px]">
                    {ENDPOINTS[template.endpoint].name}
                  </Badge>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Request Panel */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Send className="h-5 w-5" />
                  Request
                </CardTitle>
                <CardDescription className="flex items-center gap-2 mt-1">
                  <Badge variant="secondary" className="text-xs font-mono">POST</Badge>
                  <code className="text-xs text-muted-foreground">/functions/v1/{activeEndpoint}</code>
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={() => handleCopy(requestBody, 'request')}>
                {copied === 'request' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="api-key">API Key (optional — uses session if empty)</Label>
              <Input
                id="api-key"
                type="password"
                placeholder="Bearer token or API key"
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
              />
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Request Body (JSON)</Label>
              <Textarea
                value={requestBody}
                onChange={(e) => setRequestBody(e.target.value)}
                className="font-mono text-xs min-h-[350px]"
                placeholder="Enter JSON request body..."
              />
            </div>

            <Button onClick={executeRequest} disabled={isLoading} className="w-full" size="lg">
              {isLoading ? (
                <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Sending Request...</>
              ) : (
                <><Play className="h-4 w-4 mr-2" />Execute Request</>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Response Panel */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileJson className="h-5 w-5" />
                  Response
                </CardTitle>
                <CardDescription>
                  {responseTime !== null && (
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />{responseTime}ms
                    </span>
                  )}
                </CardDescription>
              </div>
              {response && (
                <div className="flex items-center gap-2">
                  <Badge variant={!response.error ? 'default' : 'destructive'}>
                    {!response.error ? (
                      <><CheckCircle className="h-3 w-3 mr-1" /> Success</>
                    ) : (
                      <><AlertCircle className="h-3 w-3 mr-1" /> Error</>
                    )}
                  </Badge>
                  <Button variant="outline" size="sm" onClick={() => handleCopy(JSON.stringify(response, null, 2), 'response')}>
                    {copied === 'response' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground">
                <Loader2 className="h-8 w-8 animate-spin mb-4" />
                <p>Processing request...</p>
              </div>
            ) : response ? (
              <ScrollArea className="h-[400px]">
                {!response.error && (
                  <div className="mb-4 p-4 rounded-lg bg-primary/5 border border-primary/20">
                    <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                      <TrendingUp className="h-4 w-4 text-primary" />
                      Result Summary
                    </h4>
                    {renderSummary()}
                  </div>
                )}
                <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">
                  {JSON.stringify(response, null, 2)}
                </pre>
              </ScrollArea>
            ) : (
              <div className="flex flex-col items-center justify-center h-[400px] text-muted-foreground">
                <FileJson className="h-12 w-12 mb-4 opacity-30" />
                <p className="text-sm">Select a template and click Execute</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Code Snippets */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code className="h-5 w-5" />
            Code Snippets
          </CardTitle>
          <CardDescription>
            Ready-to-use code for the current request ({ENDPOINTS[activeEndpoint].name})
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="curl" className="space-y-4">
            <TabsList>
              <TabsTrigger value="curl" className="gap-1 text-xs"><Terminal className="w-3 h-3" />cURL</TabsTrigger>
              <TabsTrigger value="javascript" className="gap-1 text-xs"><Code className="w-3 h-3" />JavaScript</TabsTrigger>
              <TabsTrigger value="python" className="gap-1 text-xs"><Code className="w-3 h-3" />Python</TabsTrigger>
            </TabsList>
            <TabsContent value="curl">
              <div className="relative">
                <Button variant="outline" size="sm" className="absolute top-2 right-2 z-10" onClick={() => handleCopy(getCurlCommand(), 'curl')}>
                  {copied === 'curl' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
                <ScrollArea className="h-[200px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">{getCurlCommand()}</pre>
                </ScrollArea>
              </div>
            </TabsContent>
            <TabsContent value="javascript">
              <div className="relative">
                <Button variant="outline" size="sm" className="absolute top-2 right-2 z-10" onClick={() => handleCopy(getJavaScriptCode(), 'js')}>
                  {copied === 'js' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
                <ScrollArea className="h-[250px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">{getJavaScriptCode()}</pre>
                </ScrollArea>
              </div>
            </TabsContent>
            <TabsContent value="python">
              <div className="relative">
                <Button variant="outline" size="sm" className="absolute top-2 right-2 z-10" onClick={() => handleCopy(getPythonCode(), 'python')}>
                  {copied === 'python' ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
                <ScrollArea className="h-[250px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono whitespace-pre-wrap">{getPythonCode()}</pre>
                </ScrollArea>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}

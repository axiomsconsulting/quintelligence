import { useState } from "react";
import { Upload, FileJson, Code, Copy, CheckCircle, ExternalLink } from "lucide-react";
import { toast } from "sonner";

export default function BulkUpload() {
  const [copied, setCopied] = useState<string | null>(null);

  const apiExample = `// POST /api/valuation
{
  "busData": {
    "make": "Mercedes-Benz",
    "model": "Tourismo",
    "year": 2019,
    "mileage": 250000,
    "serviceHistoryType": "full",
    "conditionRating": 8
  },
  "sellerPersona": {
    "orgName": "TransCo Ltd",
    "urgencyScore": 5,
    "storageCostPerDay": 15
  },
  "buyerPersona": {
    "region": "Western Europe",
    "targetEuroStandard": "Euro 6",
    "maxBudget": 120000,
    "shippingSensitivity": "medium"
  }
}`;

  const responseExample = `{
  "recommendedPrice": 85000,
  "priceRange": {
    "low": 76500,
    "high": 93500
  },
  "confidenceScore": 0.85,
  "reasoning": "Based on the 2019 Mercedes-Benz Tourismo...",
  "factors": [...],
  "marketInsights": {
    "demandLevel": "high",
    "competitionLevel": "medium",
    "seasonalAdjustment": 1.0
  }
}`;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="animate-fade-in max-w-4xl">
      <header className="page-header">
        <h1 className="page-title">Bulk Upload / API</h1>
        <p className="page-description">
          Process multiple valuations via CSV upload or integrate with our API
        </p>
      </header>

      <div className="grid gap-6">
        {/* CSV Upload */}
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-primary/10">
              <Upload className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-lg font-semibold">CSV Bulk Upload</h2>
          </div>
          
          <div className="border-2 border-dashed border-border rounded-xl p-12 text-center hover:border-primary/50 transition-colors cursor-pointer">
            <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            <p className="text-lg font-medium mb-2">Drop your CSV file here</p>
            <p className="text-sm text-muted-foreground mb-4">
              or click to browse files
            </p>
            <button className="btn-secondary">
              Select File
            </button>
          </div>

          <div className="mt-4 p-4 rounded-lg bg-muted/50">
            <p className="text-sm text-muted-foreground">
              <strong>Required columns:</strong> make, model, year, mileage, condition_rating, service_history_type, seller_org, urgency_score, storage_cost, buyer_region, max_budget, shipping_sensitivity
            </p>
          </div>
        </div>

        {/* API Integration */}
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-primary/10">
              <Code className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-lg font-semibold">API Integration</h2>
          </div>

          <p className="text-muted-foreground mb-6">
            Integrate the valuation engine directly into your systems via our REST API.
          </p>

          {/* Request Example */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium">Request Example</h3>
              <button 
                onClick={() => handleCopy(apiExample, "request")}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                {copied === "request" ? (
                  <CheckCircle className="w-4 h-4 text-success" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                Copy
              </button>
            </div>
            <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-sm font-mono overflow-x-auto">
              {apiExample}
            </pre>
          </div>

          {/* Response Example */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium">Response Example</h3>
              <button 
                onClick={() => handleCopy(responseExample, "response")}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                {copied === "response" ? (
                  <CheckCircle className="w-4 h-4 text-success" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                Copy
              </button>
            </div>
            <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-sm font-mono overflow-x-auto">
              {responseExample}
            </pre>
          </div>
        </div>

        {/* API Keys */}
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-primary/10">
              <FileJson className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-lg font-semibold">API Credentials</h2>
          </div>

          <div className="p-4 rounded-lg bg-warning/10 border border-warning/20 mb-4">
            <p className="text-sm text-warning">
              API access requires a subscription. Contact us to get your API keys.
            </p>
          </div>

          <button className="btn-primary">
            Request API Access
            <ExternalLink className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

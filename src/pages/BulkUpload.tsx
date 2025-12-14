import { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  Upload, 
  FileJson, 
  Code, 
  Copy, 
  CheckCircle, 
  FileSpreadsheet,
  X,
  FileUp
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function BulkUpload() {
  const [copied, setCopied] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);

  const { data: recentUploads } = useQuery({
    queryKey: ["recent-valuations"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select(`
          *,
          buses (make, model, year, mileage),
          seller_profiles (org_name)
        `)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  const curlExample = `curl -X POST https://api.busvalue.io/v1/valuations \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "bus": {
      "make": "Mercedes-Benz",
      "model": "Tourismo",
      "year": 2019,
      "mileage": 285000,
      "service_history": "full",
      "condition_rating": 8
    },
    "seller": {
      "org_name": "TransCo Fleet",
      "urgency_score": 5,
      "storage_cost_per_day": 15
    },
    "buyer": {
      "target_market": "local-eu",
      "max_budget": 120000
    }
  }'`;

  const responseExample = `{
  "success": true,
  "data": {
    "recommended_price": 85000,
    "price_range": {
      "low": 76500,
      "high": 93500
    },
    "confidence_score": 0.85,
    "valuation_id": "val_1234567890"
  }
}`;

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success("Copied to clipboard");
    setTimeout(() => setCopied(null), 2000);
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === "text/csv" || file.name.endsWith(".csv")) {
        setUploadedFile(file);
        toast.success(`File "${file.name}" ready for upload`);
      } else {
        toast.error("Please upload a CSV file");
      }
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === "text/csv" || file.name.endsWith(".csv")) {
        setUploadedFile(file);
        toast.success(`File "${file.name}" ready for upload`);
      } else {
        toast.error("Please upload a CSV file");
      }
    }
  };

  const handleProcessFile = () => {
    if (uploadedFile) {
      toast.success("Processing CSV... (Mock: would process " + uploadedFile.name + ")");
      setUploadedFile(null);
    }
  };

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Bulk Upload / API</h1>
        <p className="page-description">
          Process multiple valuations via CSV upload or integrate with our API
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* CSV Upload */}
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-primary/10">
              <Upload className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-lg font-semibold">CSV Bulk Upload</h2>
          </div>
          
          <div 
            className={`
              border-2 border-dashed rounded-xl p-8 text-center transition-all duration-200 cursor-pointer
              ${dragActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}
              ${uploadedFile ? 'bg-success/5 border-success' : ''}
            `}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => !uploadedFile && document.getElementById("csv-input")?.click()}
          >
            <input 
              type="file" 
              id="csv-input" 
              accept=".csv" 
              className="hidden" 
              onChange={handleFileSelect}
            />
            
            {uploadedFile ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-3">
                  <FileSpreadsheet className="w-10 h-10 text-success" />
                  <div className="text-left">
                    <p className="font-medium">{uploadedFile.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(uploadedFile.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      setUploadedFile(null);
                    }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <Button onClick={(e) => {
                  e.stopPropagation();
                  handleProcessFile();
                }} className="gap-2">
                  <FileUp className="w-4 h-4" />
                  Process File
                </Button>
              </div>
            ) : (
              <>
                <Upload className={`w-12 h-12 mx-auto mb-4 transition-colors ${
                  dragActive ? 'text-primary' : 'text-muted-foreground'
                }`} />
                <p className="text-lg font-medium mb-2">
                  {dragActive ? "Drop your file here" : "Drop your CSV file here"}
                </p>
                <p className="text-sm text-muted-foreground mb-4">
                  or click to browse files
                </p>
              </>
            )}
          </div>

          <div className="mt-4 p-4 rounded-lg bg-muted/50">
            <p className="text-sm font-medium mb-2">Required CSV columns:</p>
            <code className="text-xs text-muted-foreground block">
              make, model, year, mileage, condition_rating, service_history, seller_org, urgency_score, storage_cost, target_market, max_budget
            </code>
          </div>
        </div>

        {/* API Integration */}
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 rounded-lg bg-primary/10">
              <Code className="w-5 h-5 text-primary" />
            </div>
            <h2 className="text-lg font-semibold">API Integration</h2>
          </div>

          <p className="text-muted-foreground mb-4">
            Integrate the valuation engine directly into your systems.
          </p>

          {/* cURL Request */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium">cURL Request</h3>
              <button 
                onClick={() => handleCopy(curlExample, "curl")}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                {copied === "curl" ? (
                  <CheckCircle className="w-4 h-4 text-success" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                Copy
              </button>
            </div>
            <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono overflow-x-auto max-h-48">
              {curlExample}
            </pre>
          </div>

          {/* Response Example */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-medium">Response</h3>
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
            <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono overflow-x-auto">
              {responseExample}
            </pre>
          </div>
        </div>
      </div>

      {/* Recently Uploaded Table */}
      <div className="stat-card">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 rounded-lg bg-primary/10">
            <FileJson className="w-5 h-5 text-primary" />
          </div>
          <h2 className="text-lg font-semibold">Recent Valuations</h2>
        </div>

        {recentUploads && recentUploads.length > 0 ? (
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Asset</TableHead>
                  <TableHead>Seller</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead className="text-right">Confidence</TableHead>
                  <TableHead className="text-right">Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentUploads.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">
                          {item.buses?.year} {item.buses?.make} {item.buses?.model}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {item.buses?.mileage?.toLocaleString()} km
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>{item.seller_profiles?.org_name || "-"}</TableCell>
                    <TableCell className="text-right font-mono font-medium">
                      €{Number(item.recommended_price).toLocaleString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant={
                        Number(item.confidence_score) >= 0.8 ? "default" :
                        Number(item.confidence_score) >= 0.6 ? "secondary" : "outline"
                      }>
                        {(Number(item.confidence_score) * 100).toFixed(0)}%
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground">
                      {format(new Date(item.created_at), "MMM d, HH:mm")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <FileJson className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No valuations yet</p>
            <p className="text-sm">Upload a CSV or use the API to create valuations</p>
          </div>
        )}
      </div>
    </div>
  );
}

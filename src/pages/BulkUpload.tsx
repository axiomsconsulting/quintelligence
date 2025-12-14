import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import Papa from "papaparse";
import { 
  calculateReservePrice, 
  type BusData, 
  type SellerPersona, 
  type BuyerPersona 
} from "@/lib/valuation-engine";
import { 
  Upload, 
  FileJson, 
  Code, 
  Copy, 
  CheckCircle, 
  FileSpreadsheet,
  X,
  FileUp,
  ArrowRight,
  Loader2,
  AlertCircle,
  Settings2,
  ExternalLink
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";

interface CSVRow {
  [key: string]: string;
}

interface ColumnMapping {
  make: string;
  model: string;
  year: string;
  mileage: string;
  condition_rating: string;
  service_history: string;
  vin: string;
}

const REQUIRED_FIELDS: (keyof ColumnMapping)[] = ['make', 'model', 'year', 'mileage'];
const OPTIONAL_FIELDS: (keyof ColumnMapping)[] = ['condition_rating', 'service_history', 'vin'];

const FIELD_LABELS: Record<keyof ColumnMapping, string> = {
  make: 'Make',
  model: 'Model',
  year: 'Year',
  mileage: 'Mileage',
  condition_rating: 'Condition Rating',
  service_history: 'Service History',
  vin: 'VIN'
};

export default function BulkUpload() {
  const [copied, setCopied] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<CSVRow[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [mappingDialogOpen, setMappingDialogOpen] = useState(false);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({
    make: '',
    model: '',
    year: '',
    mileage: '',
    condition_rating: '',
    service_history: '',
    vin: ''
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const queryClient = useQueryClient();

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

  const curlExample = `curl -X POST ${import.meta.env.VITE_SUPABASE_URL}/functions/v1/valuate-bus \\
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

  const parseCSVFile = (file: File) => {
    Papa.parse<CSVRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0) {
          console.error('CSV parsing errors:', results.errors);
          toast.error("Error parsing CSV file");
          return;
        }

        const headers = results.meta.fields || [];
        setCsvHeaders(headers);
        setParsedData(results.data);
        
        // Auto-detect column mappings
        const autoMapping: ColumnMapping = {
          make: '',
          model: '',
          year: '',
          mileage: '',
          condition_rating: '',
          service_history: '',
          vin: ''
        };
        
        headers.forEach(header => {
          const lowerHeader = header.toLowerCase();
          if (lowerHeader.includes('make') || lowerHeader.includes('brand') || lowerHeader.includes('manufacturer')) {
            autoMapping.make = header;
          } else if (lowerHeader.includes('model') || lowerHeader.includes('type')) {
            autoMapping.model = header;
          } else if (lowerHeader.includes('year') || lowerHeader.includes('baujahr') || lowerHeader.includes('registration')) {
            autoMapping.year = header;
          } else if (lowerHeader.includes('mileage') || lowerHeader.includes('km') || lowerHeader.includes('odometer') || lowerHeader.includes('kilometer')) {
            autoMapping.mileage = header;
          } else if (lowerHeader.includes('condition') || lowerHeader.includes('rating') || lowerHeader.includes('zustand')) {
            autoMapping.condition_rating = header;
          } else if (lowerHeader.includes('service') || lowerHeader.includes('history') || lowerHeader.includes('wartung')) {
            autoMapping.service_history = header;
          } else if (lowerHeader.includes('vin') || lowerHeader.includes('chassis') || lowerHeader.includes('fahrgestell')) {
            autoMapping.vin = header;
          }
        });
        
        setColumnMapping(autoMapping);
        setMappingDialogOpen(true);
      },
      error: (error) => {
        console.error('CSV parsing error:', error);
        toast.error("Failed to parse CSV file");
      }
    });
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === "text/csv" || file.name.endsWith(".csv")) {
        setUploadedFile(file);
        parseCSVFile(file);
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
        parseCSVFile(file);
      } else {
        toast.error("Please upload a CSV file");
      }
    }
  };

  const mappingIsValid = useMemo(() => {
    return REQUIRED_FIELDS.every(field => columnMapping[field]);
  }, [columnMapping]);

  const previewData = useMemo(() => {
    return parsedData.slice(0, 5).map(row => ({
      make: columnMapping.make ? row[columnMapping.make] : '-',
      model: columnMapping.model ? row[columnMapping.model] : '-',
      year: columnMapping.year ? row[columnMapping.year] : '-',
      mileage: columnMapping.mileage ? row[columnMapping.mileage] : '-',
      condition_rating: columnMapping.condition_rating ? row[columnMapping.condition_rating] : '7',
      service_history: columnMapping.service_history ? row[columnMapping.service_history] : 'partial',
      vin: columnMapping.vin ? row[columnMapping.vin] : '-'
    }));
  }, [parsedData, columnMapping]);

  const handleProcessFile = async () => {
    if (!mappingIsValid) {
      toast.error("Please map all required fields");
      return;
    }

    setIsProcessing(true);
    setMappingDialogOpen(false);

    try {
      let successCount = 0;
      let errorCount = 0;

      for (const row of parsedData) {
        try {
          const busData = {
            make: row[columnMapping.make] || '',
            model: row[columnMapping.model] || '',
            year: parseInt(row[columnMapping.year]) || new Date().getFullYear() - 5,
            mileage: parseInt(row[columnMapping.mileage]?.replace(/[^\d]/g, '')) || 0,
            condition_rating: columnMapping.condition_rating 
              ? parseInt(row[columnMapping.condition_rating]) || 7 
              : 7,
            service_history_type: columnMapping.service_history 
              ? row[columnMapping.service_history]?.toLowerCase() || 'partial'
              : 'partial',
            vin: columnMapping.vin ? row[columnMapping.vin] : null,
            status: 'pending'
          };

          // Validate minimum data
          if (!busData.make || !busData.model) {
            errorCount++;
            continue;
          }

          // Insert bus record
          const { data: bus, error: busError } = await supabase
            .from("buses")
            .insert({
              make: busData.make,
              model: busData.model,
              year: busData.year,
              mileage: busData.mileage,
              vin: busData.vin,
              service_history_type: busData.service_history_type === 'full' ? 'full' : 
                                    busData.service_history_type === 'partial' ? 'partial' : 'none',
              condition_rating: busData.condition_rating,
              status: 'valued'
            })
            .select()
            .single();

          if (busError) {
            console.error('Error inserting bus:', busError);
            errorCount++;
            continue;
          }

          // Create default seller and buyer for bulk processing
          const { data: seller } = await supabase
            .from("seller_profiles")
            .insert({ org_name: 'Bulk Upload', urgency_score: 5, storage_cost_per_day: 15 })
            .select()
            .single();

          const { data: buyer } = await supabase
            .from("buyer_personas")
            .insert({ region: 'Local EU', max_budget: 150000, shipping_sensitivity: 'medium' })
            .select()
            .single();

          // Run valuation
          const engineBusData: BusData = {
            id: bus.id,
            make: bus.make,
            model: bus.model,
            year: bus.year,
            mileage: bus.mileage,
            serviceHistoryType: bus.service_history_type === 'full' ? 'full' : 
                               bus.service_history_type === 'partial' ? 'partial' : 'none',
            conditionRating: bus.condition_rating || 7
          };

          const sellerPersona: SellerPersona = {
            id: seller?.id,
            orgName: 'Bulk Upload',
            urgencyScore: 5,
            storageCostPerDay: 15
          };

          const buyerPersona: BuyerPersona = {
            id: buyer?.id,
            region: 'Local EU',
            maxBudget: 150000,
            shippingSensitivity: 'medium'
          };

          const valuation = calculateReservePrice(engineBusData, sellerPersona, buyerPersona);

          // Log valuation
          await supabase.from("valuation_logs").insert({
            bus_id: bus.id,
            seller_profile_id: seller?.id,
            buyer_persona_id: buyer?.id,
            input_data: JSON.parse(JSON.stringify({ busData: engineBusData, sellerPersona, buyerPersona })),
            output_data: JSON.parse(JSON.stringify(valuation)),
            recommended_price: valuation.recommendedPrice,
            confidence_score: valuation.confidenceScore,
            reasoning: valuation.reasoning
          });

          successCount++;
        } catch (err) {
          console.error('Error processing row:', err);
          errorCount++;
        }
      }

      queryClient.invalidateQueries({ queryKey: ["recent-valuations"] });
      queryClient.invalidateQueries({ queryKey: ["buses"] });
      
      if (successCount > 0) {
        toast.success(`Successfully processed ${successCount} buses${errorCount > 0 ? `, ${errorCount} failed` : ''}`);
      } else {
        toast.error(`Failed to process buses. ${errorCount} errors occurred.`);
      }

    } catch (error) {
      console.error('Error processing CSV:', error);
      toast.error("Failed to process CSV file");
    } finally {
      setIsProcessing(false);
      setUploadedFile(null);
      setParsedData([]);
      setCsvHeaders([]);
    }
  };

  const handleCancelMapping = () => {
    setMappingDialogOpen(false);
    setUploadedFile(null);
    setParsedData([]);
    setCsvHeaders([]);
  };

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Bulk Upload / API</h1>
        <p className="page-description">
          Process multiple valuations via CSV upload or integrate with our API
        </p>
      </header>

      {/* Column Mapping Dialog */}
      <Dialog open={mappingDialogOpen} onOpenChange={setMappingDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              Map CSV Columns
            </DialogTitle>
            <DialogDescription>
              Match your CSV columns to the required fields. {parsedData.length} rows detected.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
            {/* Column Mapping */}
            <div className="space-y-4">
              <h3 className="font-medium text-sm text-muted-foreground">Field Mapping</h3>
              
              {REQUIRED_FIELDS.map(field => (
                <div key={field} className="space-y-1.5">
                  <Label className="flex items-center gap-2">
                    {FIELD_LABELS[field]}
                    <Badge variant="destructive" className="text-xs">Required</Badge>
                  </Label>
                  <Select 
                    value={columnMapping[field] || '__none__'} 
                    onValueChange={(value) => setColumnMapping(prev => ({ ...prev, [field]: value === '__none__' ? '' : value }))}
                  >
                    <SelectTrigger className={!columnMapping[field] ? 'border-destructive' : ''}>
                      <SelectValue placeholder="Select column..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">-- None --</SelectItem>
                      {csvHeaders.map(header => (
                        <SelectItem key={header} value={header}>{header}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}

              {OPTIONAL_FIELDS.map(field => (
                <div key={field} className="space-y-1.5">
                  <Label className="flex items-center gap-2">
                    {FIELD_LABELS[field]}
                    <Badge variant="outline" className="text-xs">Optional</Badge>
                  </Label>
                  <Select 
                    value={columnMapping[field] || '__none__'} 
                    onValueChange={(value) => setColumnMapping(prev => ({ ...prev, [field]: value === '__none__' ? '' : value }))}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select column..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">-- None --</SelectItem>
                      {csvHeaders.map(header => (
                        <SelectItem key={header} value={header}>{header}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ))}
            </div>

            {/* Preview */}
            <div className="space-y-4">
              <h3 className="font-medium text-sm text-muted-foreground">Data Preview (first 5 rows)</h3>
              <ScrollArea className="h-[350px] rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="text-xs">Make</TableHead>
                      <TableHead className="text-xs">Model</TableHead>
                      <TableHead className="text-xs">Year</TableHead>
                      <TableHead className="text-xs">Mileage</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewData.map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-sm">{row.make}</TableCell>
                        <TableCell className="text-sm">{row.model}</TableCell>
                        <TableCell className="text-sm">{row.year}</TableCell>
                        <TableCell className="text-sm">{row.mileage}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
              
              {!mappingIsValid && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="w-4 h-4" />
                  Please map all required fields
                </div>
              )}
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={handleCancelMapping}>
              Cancel
            </Button>
            <Button 
              onClick={handleProcessFile} 
              disabled={!mappingIsValid || isProcessing}
              className="gap-2"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  Process {parsedData.length} Rows
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
            onClick={() => !uploadedFile && !isProcessing && document.getElementById("csv-input")?.click()}
          >
            <input 
              type="file" 
              id="csv-input" 
              accept=".csv" 
              className="hidden" 
              onChange={handleFileSelect}
            />
            
            {isProcessing ? (
              <div className="space-y-4">
                <Loader2 className="w-12 h-12 mx-auto animate-spin text-primary" />
                <p className="text-lg font-medium">Processing CSV...</p>
                <p className="text-sm text-muted-foreground">
                  Running valuations for {parsedData.length} buses
                </p>
              </div>
            ) : uploadedFile ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-3">
                  <FileSpreadsheet className="w-10 h-10 text-success" />
                  <div className="text-left">
                    <p className="font-medium">{uploadedFile.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(uploadedFile.size / 1024).toFixed(1)} KB • {parsedData.length} rows
                    </p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCancelMapping();
                    }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <Button onClick={(e) => {
                  e.stopPropagation();
                  setMappingDialogOpen(true);
                }} className="gap-2">
                  <Settings2 className="w-4 h-4" />
                  Configure Mapping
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
            <p className="text-sm font-medium mb-2">Supported CSV columns:</p>
            <code className="text-xs text-muted-foreground block">
              make, model, year, mileage, condition_rating, service_history, vin
            </code>
            <p className="text-xs text-muted-foreground mt-2">
              Column mapping is automatic but can be adjusted manually.
            </p>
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
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentUploads.map((item) => (
                  <TableRow key={item.id} className="group">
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
                    <TableCell className="text-right">
                      <Link 
                        to={`/valuation/${item.id}`}
                        className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                      >
                        View
                        <ExternalLink className="w-3 h-3" />
                      </Link>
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

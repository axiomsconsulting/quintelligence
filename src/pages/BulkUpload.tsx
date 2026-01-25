import { useState, useCallback, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import Papa from "papaparse";
import { 
  calculateReservePrice, 
  cleanMileage,
  categorizeAsset,
  recommendBundleStrategy,
  type BusData, 
  type SellerPersona, 
  type BuyerPersona,
  type AuctionHistoryEntry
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
  // Core identification
  vin: string;
  brand: string;
  model: string;
  // Key pricing factors (DEFINITE)
  euro_norm: string;
  first_registration: string;
  height: string;
  kw: string;
  scrap_flg: string;
  // Perhaps factors
  km: string;
  seats: string;
  gearbox_type: string;
  fuel: string;
  vehicle_type: string;
  // Pricing & Bundle data
  price: string;
  assets_in_sale_event: string;
  purchase_date: string;
  // Optional
  condition_rating: string;
  service_history: string;
}

// Fields grouped by importance based on data analysis
const DEFINITE_FIELDS: (keyof ColumnMapping)[] = ['vin', 'brand', 'model', 'euro_norm', 'first_registration', 'height', 'kw', 'scrap_flg'];
const PERHAPS_FIELDS: (keyof ColumnMapping)[] = ['km', 'seats', 'gearbox_type', 'fuel', 'vehicle_type'];
const PRICING_FIELDS: (keyof ColumnMapping)[] = ['price', 'assets_in_sale_event', 'purchase_date'];
const OPTIONAL_FIELDS: (keyof ColumnMapping)[] = ['condition_rating', 'service_history'];

const FIELD_LABELS: Record<keyof ColumnMapping, string> = {
  vin: 'VIN',
  brand: 'Brand',
  model: 'Model',
  euro_norm: 'Euro Norm',
  first_registration: 'First Registration',
  height: 'Height (m)',
  kw: 'Power (kW)',
  scrap_flg: 'Scrap Flag',
  km: 'Mileage (km)',
  seats: 'Seats',
  gearbox_type: 'Gearbox Type',
  fuel: 'Fuel Type',
  vehicle_type: 'Vehicle Type',
  price: 'Price (Total)',
  assets_in_sale_event: 'Assets in Sale Event',
  purchase_date: 'Purchase Date',
  condition_rating: 'Condition Rating',
  service_history: 'Service History'
};

const FIELD_DESCRIPTIONS: Partial<Record<keyof ColumnMapping, string>> = {
  euro_norm: 'Critical pricing factor (Euro 6 avg ~€96k vs Euro 5 ~€12k)',
  scrap_flg: 'Scrap vehicles use flat-rate pricing (~€1,220 avg)',
  km: 'Note: 9,999,999 = unknown/placeholder',
  price: 'Total price for bundle if assets_in_sale_event > 1',
  assets_in_sale_event: 'Number of buses in bundle sale',
  purchase_date: 'Populated = sold',
  height: 'Taller buses (>3.4m) = luxury coaches',
};

export default function BulkUpload() {
  const [copied, setCopied] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<CSVRow[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [mappingDialogOpen, setMappingDialogOpen] = useState(false);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>({
    vin: '',
    brand: '',
    model: '',
    euro_norm: '',
    first_registration: '',
    height: '',
    kw: '',
    scrap_flg: '',
    km: '',
    seats: '',
    gearbox_type: '',
    fuel: '',
    vehicle_type: '',
    price: '',
    assets_in_sale_event: '',
    purchase_date: '',
    condition_rating: '',
    service_history: ''
  });
  const [isProcessing, setIsProcessing] = useState(false);
  const [bundleAnalysis, setBundleAnalysis] = useState<{ shouldBundle: boolean; groups: any[]; reason: string } | null>(null);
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
        
        // Auto-detect column mappings based on common header names
        const autoMapping: ColumnMapping = {
          vin: '',
          brand: '',
          model: '',
          euro_norm: '',
          first_registration: '',
          height: '',
          kw: '',
          scrap_flg: '',
          km: '',
          seats: '',
          gearbox_type: '',
          fuel: '',
          vehicle_type: '',
          price: '',
          assets_in_sale_event: '',
          purchase_date: '',
          condition_rating: '',
          service_history: ''
        };
        
        headers.forEach(header => {
          const lowerHeader = header.toLowerCase();
          // VIN
          if (lowerHeader.includes('vin') || lowerHeader.includes('chassis') || lowerHeader.includes('fahrgestell')) {
            autoMapping.vin = header;
          }
          // Brand
          else if (lowerHeader.includes('brand') || lowerHeader.includes('make') || lowerHeader.includes('manufacturer') || lowerHeader === 'marke') {
            autoMapping.brand = header;
          }
          // Model
          else if (lowerHeader.includes('model') && !lowerHeader.includes('year')) {
            autoMapping.model = header;
          }
          // Euro Norm
          else if (lowerHeader.includes('euro') && (lowerHeader.includes('norm') || lowerHeader.includes('standard'))) {
            autoMapping.euro_norm = header;
          }
          else if (lowerHeader === 'euronorm') {
            autoMapping.euro_norm = header;
          }
          // First Registration
          else if (lowerHeader.includes('firstregistration') || lowerHeader.includes('first_registration') || 
                   (lowerHeader.includes('registration') && lowerHeader.includes('date'))) {
            autoMapping.first_registration = header;
          }
          // Height
          else if (lowerHeader.includes('height') || lowerHeader === 'höhe') {
            autoMapping.height = header;
          }
          // kW
          else if (lowerHeader === 'kw' || lowerHeader.includes('power') || lowerHeader.includes('leistung')) {
            autoMapping.kw = header;
          }
          // Scrap Flag
          else if (lowerHeader.includes('scrap') || lowerHeader.includes('blocked') || lowerHeader.includes('scrap_flg')) {
            autoMapping.scrap_flg = header;
          }
          // Mileage (km)
          else if (lowerHeader === 'km' || lowerHeader.includes('mileage') || lowerHeader.includes('odometer') || lowerHeader.includes('kilometer')) {
            autoMapping.km = header;
          }
          // Seats
          else if (lowerHeader.includes('seat') || lowerHeader === 'sitze') {
            autoMapping.seats = header;
          }
          // Gearbox
          else if (lowerHeader.includes('gearbox') || lowerHeader.includes('getriebe') || lowerHeader.includes('transmission')) {
            autoMapping.gearbox_type = header;
          }
          // Fuel
          else if (lowerHeader.includes('fuel') || lowerHeader === 'kraftstoff') {
            autoMapping.fuel = header;
          }
          // Vehicle Type
          else if (lowerHeader.includes('type') && !lowerHeader.includes('gearbox') && !lowerHeader.includes('fuel')) {
            autoMapping.vehicle_type = header;
          }
          // Price
          else if (lowerHeader === 'price' || lowerHeader === 'preis' || lowerHeader.includes('gmv')) {
            autoMapping.price = header;
          }
          // Assets in Sale Event
          else if (lowerHeader.includes('assets_in_sale') || lowerHeader.includes('bundle_size') || lowerHeader.includes('assets_in_sale_event')) {
            autoMapping.assets_in_sale_event = header;
          }
          // Purchase Date
          else if (lowerHeader.includes('purchase_date') || lowerHeader.includes('sold_date') || lowerHeader.includes('sale_date')) {
            autoMapping.purchase_date = header;
          }
          // Condition
          else if (lowerHeader.includes('condition') || lowerHeader.includes('rating') || lowerHeader.includes('zustand')) {
            autoMapping.condition_rating = header;
          }
          // Service History
          else if (lowerHeader.includes('service') || lowerHeader.includes('history') || lowerHeader.includes('wartung')) {
            autoMapping.service_history = header;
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
    // At minimum we need brand and model for valuation
    return columnMapping.brand && columnMapping.model;
  }, [columnMapping]);

  const previewData = useMemo(() => {
    return parsedData.slice(0, 5).map(row => ({
      vin: columnMapping.vin ? row[columnMapping.vin] : '-',
      brand: columnMapping.brand ? row[columnMapping.brand] : '-',
      model: columnMapping.model ? row[columnMapping.model] : '-',
      euro_norm: columnMapping.euro_norm ? row[columnMapping.euro_norm] : '-',
      first_registration: columnMapping.first_registration ? row[columnMapping.first_registration] : '-',
      km: columnMapping.km ? row[columnMapping.km] : '-',
      height: columnMapping.height ? row[columnMapping.height] : '-',
      scrap_flg: columnMapping.scrap_flg ? row[columnMapping.scrap_flg] : '-',
      price: columnMapping.price ? row[columnMapping.price] : '-',
      assets_in_sale_event: columnMapping.assets_in_sale_event ? row[columnMapping.assets_in_sale_event] : '1',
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
          // Parse raw values from CSV
          const rawKm = columnMapping.km ? row[columnMapping.km]?.replace(/[^\d]/g, '') : '';
          const rawMileage = parseInt(rawKm) || 0;
          
          // Clean mileage - handle 9,999,999 placeholder
          const { value: cleanedMileage, isUnknown: mileageUnknown } = cleanMileage(rawMileage);
          
          // Parse first registration to get year
          let year = new Date().getFullYear() - 5;
          if (columnMapping.first_registration && row[columnMapping.first_registration]) {
            const regDate = new Date(row[columnMapping.first_registration]);
            if (!isNaN(regDate.getTime())) {
              year = regDate.getFullYear();
            }
          }
          
          // Parse scrap flag
          const scrapValue = columnMapping.scrap_flg ? row[columnMapping.scrap_flg]?.toLowerCase() : '';
          const isScrap = scrapValue === 'true' || scrapValue === '1' || scrapValue === 'yes' || scrapValue === 'scrap';
          
          // Parse height
          const height = columnMapping.height ? parseFloat(row[columnMapping.height]) : undefined;
          
          // Parse kW
          const kw = columnMapping.kw ? parseInt(row[columnMapping.kw]) : undefined;
          
          // Parse price and calculate price per unit
          const totalPrice = columnMapping.price ? parseFloat(row[columnMapping.price]?.replace(/[^\d.]/g, '')) : undefined;
          const assetsInEvent = columnMapping.assets_in_sale_event ? parseInt(row[columnMapping.assets_in_sale_event]) || 1 : 1;
          const pricePerUnit = totalPrice && assetsInEvent > 0 ? totalPrice / assetsInEvent : totalPrice;
          
          // Check if sold
          const purchaseDate = columnMapping.purchase_date ? row[columnMapping.purchase_date] : null;
          const isSold = !!purchaseDate && purchaseDate.trim() !== '';
          
          const busData = {
            brand: row[columnMapping.brand] || '',
            model: row[columnMapping.model] || '',
            year,
            mileage: cleanedMileage,
            mileageUnknown,
            euroNorm: columnMapping.euro_norm ? row[columnMapping.euro_norm] : undefined,
            height,
            kw,
            scrapFlg: isScrap,
            condition_rating: columnMapping.condition_rating 
              ? parseInt(row[columnMapping.condition_rating]) || 7 
              : 7,
            service_history_type: columnMapping.service_history 
              ? row[columnMapping.service_history]?.toLowerCase() || 'partial'
              : 'partial',
            vin: columnMapping.vin ? row[columnMapping.vin] : null,
            pricePerUnit,
            isSold,
            assetsInEvent,
          };

          // Validate minimum data
          if (!busData.brand || !busData.model) {
            errorCount++;
            continue;
          }

          // Insert bus record with new fields
          const { data: bus, error: busError } = await supabase
            .from("buses")
            .insert({
              make: busData.brand, // Use brand as make
              model: busData.model,
              year: busData.year,
              mileage: busData.mileage,
              vin: busData.vin,
              service_history_type: busData.service_history_type === 'full' ? 'full' : 
                                    busData.service_history_type === 'partial' ? 'partial' : 'none',
              condition_rating: busData.condition_rating,
              euro_norm: busData.euroNorm,
              height: busData.height,
              kw: busData.kw,
              scrap_flg: busData.scrapFlg,
              brand: busData.brand,
              status: 'valued'
            })
            .select()
            .single();

          if (busError) {
            console.error('Error inserting bus:', busError);
            errorCount++;
            continue;
          }

          // If we have price data, add to auction history
          if (busData.vin && busData.pricePerUnit) {
            await supabase.from("auction_history").insert({
              vin: busData.vin,
              total_price: totalPrice,
              assets_in_sale_event: busData.assetsInEvent,
              sold: busData.isSold,
              listing_price: busData.pricePerUnit,
              final_price: busData.isSold ? busData.pricePerUnit : null,
              auction_date: purchaseDate ? new Date(purchaseDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
              source: 'CSV Upload'
            });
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

          // Run valuation with enhanced data
          const engineBusData: BusData = {
            id: bus.id,
            make: bus.make,
            model: bus.model,
            year: bus.year,
            mileage: bus.mileage,
            vin: bus.vin || undefined,
            serviceHistoryType: bus.service_history_type === 'full' ? 'full' : 
                               bus.service_history_type === 'partial' ? 'partial' : 'none',
            conditionRating: bus.condition_rating || 7,
            euroNorm: bus.euro_norm || undefined,
            height: bus.height ? Number(bus.height) : undefined,
            kw: bus.kw || undefined,
            scrapFlg: bus.scrap_flg || false,
            brand: bus.brand || bus.make,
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
            <ScrollArea className="h-[400px]">
              <div className="space-y-4 pr-4">
                <h3 className="font-medium text-sm text-muted-foreground">Definite Pricing Factors</h3>
                
                {DEFINITE_FIELDS.map(field => (
                  <div key={field} className="space-y-1.5">
                    <Label className="flex items-center gap-2">
                      {FIELD_LABELS[field]}
                      <Badge variant="default" className="text-xs">Definite</Badge>
                    </Label>
                    {FIELD_DESCRIPTIONS[field] && (
                      <p className="text-xs text-muted-foreground">{FIELD_DESCRIPTIONS[field]}</p>
                    )}
                    <Select 
                      value={columnMapping[field] || '__none__'} 
                      onValueChange={(value) => setColumnMapping(prev => ({ ...prev, [field]: value === '__none__' ? '' : value }))}
                    >
                      <SelectTrigger className={field === 'brand' || field === 'model' ? (!columnMapping[field] ? 'border-destructive' : '') : ''}>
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

                <h3 className="font-medium text-sm text-muted-foreground pt-4">Pricing & Bundle Data</h3>
                {PRICING_FIELDS.map(field => (
                  <div key={field} className="space-y-1.5">
                    <Label className="flex items-center gap-2">
                      {FIELD_LABELS[field]}
                      <Badge variant="secondary" className="text-xs">Pricing</Badge>
                    </Label>
                    {FIELD_DESCRIPTIONS[field] && (
                      <p className="text-xs text-muted-foreground">{FIELD_DESCRIPTIONS[field]}</p>
                    )}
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

                <h3 className="font-medium text-sm text-muted-foreground pt-4">Perhaps Factors</h3>
                {PERHAPS_FIELDS.map(field => (
                  <div key={field} className="space-y-1.5">
                    <Label className="flex items-center gap-2">
                      {FIELD_LABELS[field]}
                      <Badge variant="outline" className="text-xs">Perhaps</Badge>
                    </Label>
                    {FIELD_DESCRIPTIONS[field] && (
                      <p className="text-xs text-muted-foreground">{FIELD_DESCRIPTIONS[field]}</p>
                    )}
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

                <h3 className="font-medium text-sm text-muted-foreground pt-4">Optional</h3>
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
            </ScrollArea>

            {/* Preview */}
            <div className="space-y-4">
              <h3 className="font-medium text-sm text-muted-foreground">Data Preview (first 5 rows)</h3>
              <ScrollArea className="h-[350px] rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="text-xs">VIN</TableHead>
                      <TableHead className="text-xs">Brand</TableHead>
                      <TableHead className="text-xs">Model</TableHead>
                      <TableHead className="text-xs">Euro</TableHead>
                      <TableHead className="text-xs">Reg Date</TableHead>
                      <TableHead className="text-xs">KM</TableHead>
                      <TableHead className="text-xs">Scrap</TableHead>
                      <TableHead className="text-xs">Price</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewData.map((row, i) => (
                      <TableRow key={i}>
                        <TableCell className="text-xs font-mono">{row.vin?.substring(0, 8)}...</TableCell>
                        <TableCell className="text-sm">{row.brand}</TableCell>
                        <TableCell className="text-sm">{row.model}</TableCell>
                        <TableCell className="text-sm">{row.euro_norm}</TableCell>
                        <TableCell className="text-xs">{row.first_registration}</TableCell>
                        <TableCell className="text-sm">{row.km === '9999999' ? '⚠️ Unknown' : row.km}</TableCell>
                        <TableCell className="text-sm">{row.scrap_flg}</TableCell>
                        <TableCell className="text-sm">{row.price}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>
              
              {!mappingIsValid && (
                <div className="flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="w-4 h-4" />
                  Please map Brand and Model at minimum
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

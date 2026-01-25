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
  parseBoolean,
  calculateHP,
  calculateFeatureScore,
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
  ExternalLink,
  Info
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

interface CSVRow {
  [key: string]: string;
}

/**
 * Column Mapping Interface
 * Organized by ML Training Weightage:
 * 1. HIGH WEIGHTAGE (Definite Predictors) - Critical for model accuracy
 * 2. PHYSICAL & TECHNICAL (Secondary) - Bus profile
 * 3. STATE & CONDITION (Contextual) - Why two identical buses differ
 * 4. FEATURES (Tie-Breakers) - Low individual impact, cumulative bonus
 * 5. PRICING & BUNDLE - Sale event data
 * 6. IGNORE FOR ML - Administrative/metadata
 */
interface ColumnMapping {
  // === HIGH WEIGHTAGE (DEFINITE) ===
  price: string;              // Target variable (must be > 0)
  assets_in_sale_event: string; // For price_per_unit calculation
  scrap_flg: string;          // Binary: Vero/Falso
  euro_norm: string;          // Critical categorical (Euro 0-6)
  first_registration: string; // For Age_In_Years
  brand: string;              // Premium brands get higher weight
  km: string;                 // Mileage (9,999,999 = Unknown)
  kw: string;                 // Engine power
  hp: string;                 // Alternative to kw (hp = kw × 1.34)
  height: string;             // >3.4m = Luxury coaches
  
  // === PHYSICAL & TECHNICAL (SECONDARY) ===
  model: string;
  vehicle_type: string;       // Autobus, Minibus, School Bus
  seats: string;
  standing_places: string;
  length: string;
  gearbox_type: string;       // Manual, Auto, Semi-Auto
  fuel: string;               // Diesel, CNG, Hybrid, Electric
  axles: string;              // 3+ = premium coaches
  deck_type: string;          // LowFloor = higher for urban
  
  // === STATE & CONDITION (CONTEXTUAL) ===
  state_of_use_engine: string; // Excellent, Fair, Critical
  vehicle_condition: string;   // Running, Blocked
  to_be_scrapped: string;
  condition_rating: string;
  service_history: string;
  
  // === FEATURES (TIE-BREAKERS) ===
  wifi: string;
  toilet: string;
  refrigerator: string;
  usb_player: string;
  ac_passengers: string;
  cctv: string;
  leather_seats: string;
  coffee_machine: string;
  monitor: string;
  
  // === METADATA (Ignore for ML, useful for UI) ===
  vin: string;
  purchase_date: string;
  sale_event_id: string;
}

// Field groupings by ML weightage
const HIGH_WEIGHTAGE_FIELDS: (keyof ColumnMapping)[] = [
  'price', 'assets_in_sale_event', 'scrap_flg', 'euro_norm', 
  'first_registration', 'brand', 'km', 'kw', 'hp', 'height'
];

const PHYSICAL_TECHNICAL_FIELDS: (keyof ColumnMapping)[] = [
  'model', 'vehicle_type', 'seats', 'standing_places', 'length',
  'gearbox_type', 'fuel', 'axles', 'deck_type'
];

const STATE_CONDITION_FIELDS: (keyof ColumnMapping)[] = [
  'state_of_use_engine', 'vehicle_condition', 'to_be_scrapped',
  'condition_rating', 'service_history'
];

const FEATURE_FIELDS: (keyof ColumnMapping)[] = [
  'wifi', 'toilet', 'refrigerator', 'usb_player', 'ac_passengers',
  'cctv', 'leather_seats', 'coffee_machine', 'monitor'
];

const METADATA_FIELDS: (keyof ColumnMapping)[] = [
  'vin', 'purchase_date', 'sale_event_id'
];

// Human-readable labels
const FIELD_LABELS: Record<keyof ColumnMapping, string> = {
  // High Weightage
  price: 'Price (Total)',
  assets_in_sale_event: 'Assets in Sale Event',
  scrap_flg: 'Scrap Flag',
  euro_norm: 'Euro Norm',
  first_registration: 'First Registration',
  brand: 'Brand/Make',
  km: 'Mileage (km)',
  kw: 'Power (kW)',
  hp: 'Power (HP)',
  height: 'Height (m)',
  // Physical/Technical
  model: 'Model',
  vehicle_type: 'Vehicle Type',
  seats: 'Seats',
  standing_places: 'Standing Places',
  length: 'Length (m)',
  gearbox_type: 'Gearbox Type',
  fuel: 'Fuel Type',
  axles: 'Axles',
  deck_type: 'Deck Type',
  // State/Condition
  state_of_use_engine: 'Engine Condition',
  vehicle_condition: 'Vehicle Condition',
  to_be_scrapped: 'To Be Scrapped',
  condition_rating: 'Condition Rating',
  service_history: 'Service History',
  // Features
  wifi: 'WiFi',
  toilet: 'Toilet',
  refrigerator: 'Refrigerator',
  usb_player: 'USB Player',
  ac_passengers: 'Passenger A/C',
  cctv: 'CCTV',
  leather_seats: 'Leather Seats',
  coffee_machine: 'Coffee Machine',
  monitor: 'Monitors',
  // Metadata
  vin: 'VIN',
  purchase_date: 'Purchase Date',
  sale_event_id: 'Sale Event ID',
};

// Field descriptions with ML training context
const FIELD_DESCRIPTIONS: Partial<Record<keyof ColumnMapping, string>> = {
  // High Weightage - Absolute importance
  price: 'Target variable. Total price for bundle if assets > 1. Must be > 0.',
  assets_in_sale_event: 'Bundle size. Price_Per_Unit = Price / Assets. Default: 1',
  scrap_flg: 'Map "Vero" → True, "Falso" → False. Scrap = flat liquidation value.',
  euro_norm: 'Critical! Euro 6 avg ~€96k vs Euro 5 ~€12k (city zone access)',
  first_registration: 'Calculate Age_In_Years. Fallback: 15 years if missing.',
  brand: 'Premium brands (Van Hool, Neoplan, Irizar) get +20% weight.',
  km: 'IMPORTANT: 9,999,999 = "Unknown/Critical" (treat as category, not number)',
  kw: 'Engine power. If HP missing, derive: hp = kw × 1.34',
  hp: 'Alternative power measure. Ignored if kW is present.',
  height: 'Values > 3.4m indicate Luxury/Coach category (+15%)',
  // Physical/Technical - Secondary
  vehicle_type: 'Autobus, Minibus, School Bus. Default: "Autobus"',
  seats: 'Total passenger seats. Can impute from length if missing.',
  gearbox_type: 'Auto/Semi-Auto usually increases value vs Manual.',
  fuel: 'Electric/Hybrid > CNG > Diesel. Default: "Diesel"',
  axles: '3+ axles = high-capacity/premium coaches.',
  deck_type: '"LowFloor" = higher value for urban transit.',
  // State/Condition - Contextual
  state_of_use_engine: 'Excellent, Fair, Critical. "Critical" = negative multiplier.',
  vehicle_condition: 'Running, Blocked. "Blocked" = near scrap prices.',
  to_be_scrapped: 'Cross-validate with scrap_flg for consistency.',
  // Features - Tie-breakers
  wifi: 'Boolean. Assume False if missing.',
  // Metadata
  vin: 'For tracking only. Ignore for ML training.',
  purchase_date: 'Populated = sold. Used for temporal bias weighting.',
  sale_event_id: 'Ignore for ML training.',
};

// Weightage badges
const FIELD_WEIGHTAGE: Partial<Record<keyof ColumnMapping, { label: string; variant: 'default' | 'secondary' | 'outline' | 'destructive' }>> = {
  price: { label: 'Absolute', variant: 'destructive' },
  assets_in_sale_event: { label: 'Absolute', variant: 'destructive' },
  scrap_flg: { label: 'High', variant: 'default' },
  euro_norm: { label: 'High', variant: 'default' },
  first_registration: { label: 'High', variant: 'default' },
  brand: { label: 'High', variant: 'default' },
  km: { label: 'High', variant: 'default' },
  kw: { label: 'Medium', variant: 'secondary' },
  hp: { label: 'Medium', variant: 'secondary' },
  height: { label: 'Medium', variant: 'secondary' },
};

// Auto-detection patterns for CSV headers
const HEADER_PATTERNS: Record<keyof ColumnMapping, RegExp[]> = {
  // High Weightage
  price: [/^price$/i, /^preis$/i, /gmv/i, /total_?price/i, /sale_?price/i],
  assets_in_sale_event: [/assets.*sale/i, /bundle.*size/i, /lot.*size/i, /^assets$/i],
  scrap_flg: [/scrap/i, /^blocked$/i, /scrap_?flg/i],
  euro_norm: [/euro.*norm/i, /^euronorm$/i, /emission/i, /euro.*standard/i],
  first_registration: [/first.*reg/i, /registration.*date/i, /^erstzulassung$/i],
  brand: [/^brand$/i, /^make$/i, /^marke$/i, /manufacturer/i, /^hersteller$/i],
  km: [/^km$/i, /mileage/i, /odometer/i, /kilometer/i, /^laufleistung$/i],
  kw: [/^kw$/i, /kilowatt/i, /^leistung$/i],
  hp: [/^hp$/i, /^ps$/i, /horsepower/i, /^pferdestärke$/i],
  height: [/^height$/i, /^höhe$/i, /^hoehe$/i],
  // Physical/Technical
  model: [/^model$/i, /^modell$/i],
  vehicle_type: [/^type$/i, /vehicle.*type/i, /bus.*type/i, /^fahrzeugtyp$/i],
  seats: [/^seats?$/i, /^sitze?$/i, /passenger.*seat/i],
  standing_places: [/standing/i, /stehplätze/i],
  length: [/^length$/i, /^länge$/i, /^laenge$/i],
  gearbox_type: [/gearbox/i, /getriebe/i, /transmission/i],
  fuel: [/^fuel$/i, /kraftstoff/i, /^treibstoff$/i],
  axles: [/^axles?$/i, /^achsen?$/i],
  deck_type: [/deck.*type/i, /floor.*type/i, /^niederflur$/i, /lowfloor/i],
  // State/Condition
  state_of_use_engine: [/engine.*state/i, /motor.*zustand/i, /stateofuseengine/i],
  vehicle_condition: [/vehicle.*condition/i, /fahrzeug.*zustand/i, /^running$/i, /^blocked$/i],
  to_be_scrapped: [/to.*scrap/i, /verschrotten/i],
  condition_rating: [/condition.*rating/i, /^rating$/i, /^zustand$/i, /^condition$/i],
  service_history: [/service.*history/i, /wartung/i, /^service$/i],
  // Features
  wifi: [/^wifi$/i, /^wlan$/i],
  toilet: [/^toilet$/i, /^wc$/i, /^toilette$/i],
  refrigerator: [/refrigerator/i, /kühlschrank/i, /^fridge$/i],
  usb_player: [/usb.*player/i, /^usb$/i],
  ac_passengers: [/ac.*passenger/i, /klimaanlage.*fahrgast/i, /passenger.*ac/i, /^acpassenger/i],
  cctv: [/^cctv$/i, /camera/i, /^kamera$/i, /überwachung/i],
  leather_seats: [/leather.*seat/i, /leder.*sitz/i],
  coffee_machine: [/coffee/i, /kaffee/i],
  monitor: [/^monitor$/i, /^bildschirm$/i, /screen/i],
  // Metadata
  vin: [/^vin$/i, /chassis/i, /fahrgestell/i, /^frame$/i],
  purchase_date: [/purchase.*date/i, /sold.*date/i, /sale.*date/i, /^verkaufsdatum$/i],
  sale_event_id: [/sale.*event/i, /event.*id/i, /auction.*id/i, /lot.*id/i],
};

// Create empty mapping
const createEmptyMapping = (): ColumnMapping => ({
  price: '', assets_in_sale_event: '', scrap_flg: '', euro_norm: '',
  first_registration: '', brand: '', km: '', kw: '', hp: '', height: '',
  model: '', vehicle_type: '', seats: '', standing_places: '', length: '',
  gearbox_type: '', fuel: '', axles: '', deck_type: '',
  state_of_use_engine: '', vehicle_condition: '', to_be_scrapped: '',
  condition_rating: '', service_history: '',
  wifi: '', toilet: '', refrigerator: '', usb_player: '', ac_passengers: '',
  cctv: '', leather_seats: '', coffee_machine: '', monitor: '',
  vin: '', purchase_date: '', sale_event_id: '',
});

export default function BulkUpload() {
  const [copied, setCopied] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<CSVRow[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [mappingDialogOpen, setMappingDialogOpen] = useState(false);
  const [columnMapping, setColumnMapping] = useState<ColumnMapping>(createEmptyMapping());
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
      "euroNorm": "Euro 6",
      "height": 3.5,
      "scrapFlg": false,
      "gearboxType": "Automatic",
      "fuel": "Diesel"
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
    "recommended_reserve_price": 85000,
    "recommended_starting_price": 68000,
    "recommended_buy_it_now_price": 93500,
    "price_range": { "low": 76500, "high": 93500 },
    "confidence_score": 0.85,
    "asset_category": "active",
    "factors": [
      { "name": "Euro Standard", "impact": "positive", "weight": 0.30 },
      { "name": "Vehicle Height", "impact": "positive", "weight": 0.10 }
    ]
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

  const autoDetectMapping = (headers: string[]): ColumnMapping => {
    const mapping = createEmptyMapping();
    const usedHeaders = new Set<string>();
    
    // For each field, try to find a matching header
    for (const [field, patterns] of Object.entries(HEADER_PATTERNS)) {
      for (const header of headers) {
        if (usedHeaders.has(header)) continue;
        
        const lowerHeader = header.toLowerCase().replace(/[_\-\s]/g, '');
        for (const pattern of patterns) {
          if (pattern.test(header) || pattern.test(lowerHeader)) {
            mapping[field as keyof ColumnMapping] = header;
            usedHeaders.add(header);
            break;
          }
        }
        if (mapping[field as keyof ColumnMapping]) break;
      }
    }
    
    return mapping;
  };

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
        const autoMapping = autoDetectMapping(headers);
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
    // At minimum we need brand and model for valuation, price for training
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
      let skippedCount = 0;

      for (const row of parsedData) {
        try {
          // === PARSE HIGH WEIGHTAGE FIELDS ===
          
          // Price (Target Variable) - Skip row if missing for training
          const rawPrice = columnMapping.price ? row[columnMapping.price]?.replace(/[^\d.]/g, '') : '';
          const totalPrice = parseFloat(rawPrice) || 0;
          
          // Assets in sale event (for price_per_unit calculation)
          const assetsInEvent = columnMapping.assets_in_sale_event 
            ? parseInt(row[columnMapping.assets_in_sale_event]) || 1 
            : 1;
          
          // Calculate price per unit (ML training must use this, not raw bundle price)
          const pricePerUnit = assetsInEvent > 0 ? totalPrice / assetsInEvent : totalPrice;
          
          // Scrap flag (Italian: Vero/Falso)
          const scrapValue = columnMapping.scrap_flg ? row[columnMapping.scrap_flg] : '';
          const isScrap = parseBoolean(scrapValue);
          
          // Euro Norm (normalize various formats)
          const euroNorm = columnMapping.euro_norm ? row[columnMapping.euro_norm] : undefined;
          
          // First Registration → Year (fallback: 15 years)
          let year = new Date().getFullYear() - 15; // Default fallback
          if (columnMapping.first_registration && row[columnMapping.first_registration]) {
            const regDate = new Date(row[columnMapping.first_registration]);
            if (!isNaN(regDate.getTime())) {
              year = regDate.getFullYear();
            }
          }
          
          // Mileage (clean 9,999,999 placeholder)
          const rawKm = columnMapping.km ? row[columnMapping.km]?.replace(/[^\d]/g, '') : '';
          const rawMileage = parseInt(rawKm) || 0;
          const { value: cleanedMileage, isUnknown: mileageUnknown } = cleanMileage(rawMileage);
          
          // Power (kW/HP with conversion)
          const kw = columnMapping.kw ? parseInt(row[columnMapping.kw]) : undefined;
          const hpRaw = columnMapping.hp ? parseInt(row[columnMapping.hp]) : undefined;
          const hp = calculateHP(kw, hpRaw);
          
          // Height
          const height = columnMapping.height ? parseFloat(row[columnMapping.height]) : undefined;
          
          // === PARSE PHYSICAL/TECHNICAL FIELDS ===
          const brand = columnMapping.brand ? row[columnMapping.brand] : '';
          const model = columnMapping.model ? row[columnMapping.model] : '';
          const vehicleType = columnMapping.vehicle_type ? row[columnMapping.vehicle_type] : 'Autobus';
          const seats = columnMapping.seats ? parseInt(row[columnMapping.seats]) : undefined;
          const standingPlaces = columnMapping.standing_places ? parseInt(row[columnMapping.standing_places]) : undefined;
          const length = columnMapping.length ? parseFloat(row[columnMapping.length]) : undefined;
          const gearboxType = columnMapping.gearbox_type ? row[columnMapping.gearbox_type] : 'Manual';
          const fuel = columnMapping.fuel ? row[columnMapping.fuel] : 'Diesel';
          const axles = columnMapping.axles ? parseInt(row[columnMapping.axles]) : undefined;
          const deckType = columnMapping.deck_type ? row[columnMapping.deck_type] : undefined;
          
          // === PARSE STATE/CONDITION FIELDS ===
          const stateOfUseEngine = columnMapping.state_of_use_engine ? row[columnMapping.state_of_use_engine] : undefined;
          const vehicleCondition = columnMapping.vehicle_condition ? row[columnMapping.vehicle_condition] : undefined;
          const toBeScrapped = columnMapping.to_be_scrapped ? parseBoolean(row[columnMapping.to_be_scrapped]) : undefined;
          const conditionRating = columnMapping.condition_rating ? parseInt(row[columnMapping.condition_rating]) || 7 : 7;
          const serviceHistory = columnMapping.service_history ? row[columnMapping.service_history]?.toLowerCase() : 'partial';
          
          // === PARSE FEATURE FIELDS (Boolean, assume False if missing) ===
          const wifi = columnMapping.wifi ? parseBoolean(row[columnMapping.wifi]) : false;
          const toilet = columnMapping.toilet ? parseBoolean(row[columnMapping.toilet]) : false;
          const refrigerator = columnMapping.refrigerator ? parseBoolean(row[columnMapping.refrigerator]) : false;
          const usbPlayer = columnMapping.usb_player ? parseBoolean(row[columnMapping.usb_player]) : false;
          const acPassengers = columnMapping.ac_passengers ? parseBoolean(row[columnMapping.ac_passengers]) : false;
          const cctv = columnMapping.cctv ? parseBoolean(row[columnMapping.cctv]) : false;
          const leatherSeats = columnMapping.leather_seats ? parseBoolean(row[columnMapping.leather_seats]) : false;
          const coffeeMachine = columnMapping.coffee_machine ? parseBoolean(row[columnMapping.coffee_machine]) : false;
          const monitor = columnMapping.monitor ? parseBoolean(row[columnMapping.monitor]) : false;
          
          // === PARSE METADATA ===
          const vin = columnMapping.vin ? row[columnMapping.vin] : null;
          const purchaseDate = columnMapping.purchase_date ? row[columnMapping.purchase_date] : null;
          const isSold = !!purchaseDate && purchaseDate.trim() !== '';

          // Validate minimum data
          if (!brand || !model) {
            skippedCount++;
            continue;
          }

          // Insert bus record
          const { data: bus, error: busError } = await supabase
            .from("buses")
            .insert({
              make: brand,
              model: model,
              year: year,
              mileage: cleanedMileage,
              vin: vin,
              service_history_type: serviceHistory === 'full' ? 'full' : 
                                   serviceHistory === 'partial' ? 'partial' : 'none',
              condition_rating: conditionRating,
              euro_norm: euroNorm,
              height: height,
              kw: kw,
              scrap_flg: isScrap || toBeScrapped,
              brand: brand,
              vehicle_condition: vehicleCondition,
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
          if (vin && totalPrice > 0) {
            await supabase.from("auction_history").insert({
              vin: vin,
              total_price: totalPrice,
              assets_in_sale_event: assetsInEvent,
              price_per_unit: pricePerUnit,
              sold: isSold,
              listing_price: pricePerUnit,
              final_price: isSold ? pricePerUnit : null,
              auction_date: purchaseDate 
                ? new Date(purchaseDate).toISOString().split('T')[0] 
                : new Date().toISOString().split('T')[0],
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

          // Build comprehensive BusData for valuation engine
          const engineBusData: BusData = {
            id: bus.id,
            make: brand,
            model: model,
            year: year,
            mileage: cleanedMileage,
            vin: vin || undefined,
            serviceHistoryType: serviceHistory === 'full' ? 'full' : 
                               serviceHistory === 'partial' ? 'partial' : 'none',
            conditionRating: conditionRating,
            // High Weightage
            euroNorm: euroNorm,
            height: height,
            kw: kw,
            hp: hp,
            scrapFlg: isScrap || toBeScrapped,
            brand: brand,
            assetsInSaleEvent: assetsInEvent,
            // Physical/Technical
            vehicleType: vehicleType,
            seats: seats,
            standingPlaces: standingPlaces,
            length: length,
            gearboxType: gearboxType,
            fuel: fuel,
            axles: axles,
            deckType: deckType,
            // State/Condition
            stateOfUseEngine: stateOfUseEngine,
            vehicleCondition: vehicleCondition,
            toBeScrapped: toBeScrapped,
            // Features
            wifi, toilet, refrigerator, usbPlayer, acPassengers,
            cctv, leatherSeats, coffeeMachine, monitor,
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
            recommended_price: valuation.recommendedReservePrice,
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
      
      let message = `Processed ${successCount} buses`;
      if (errorCount > 0) message += `, ${errorCount} errors`;
      if (skippedCount > 0) message += `, ${skippedCount} skipped (missing brand/model)`;
      
      if (successCount > 0) {
        toast.success(message);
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

  const renderFieldSelect = (field: keyof ColumnMapping, showWeightage = false) => (
    <div key={field} className="space-y-1.5">
      <Label className="flex items-center gap-2 text-sm">
        {FIELD_LABELS[field]}
        {showWeightage && FIELD_WEIGHTAGE[field] && (
          <Badge variant={FIELD_WEIGHTAGE[field]?.variant} className="text-xs">
            {FIELD_WEIGHTAGE[field]?.label}
          </Badge>
        )}
        {FIELD_DESCRIPTIONS[field] && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Info className="w-3 h-3 text-muted-foreground cursor-help" />
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p className="text-xs">{FIELD_DESCRIPTIONS[field]}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </Label>
      <Select 
        value={columnMapping[field] || '__none__'} 
        onValueChange={(value) => setColumnMapping(prev => ({ ...prev, [field]: value === '__none__' ? '' : value }))}
      >
        <SelectTrigger className={
          (field === 'brand' || field === 'model') && !columnMapping[field] 
            ? 'border-destructive' 
            : ''
        }>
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
  );

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Bulk Upload / API</h1>
        <p className="page-description">
          Process multiple valuations via CSV upload or integrate with our API.
          Column mapping follows ML training weightage guidelines.
        </p>
      </header>

      {/* Column Mapping Dialog */}
      <Dialog open={mappingDialogOpen} onOpenChange={setMappingDialogOpen}>
        <DialogContent className="max-w-5xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Settings2 className="w-5 h-5" />
              Map CSV Columns
            </DialogTitle>
            <DialogDescription>
              Match your CSV columns to fields. {parsedData.length} rows detected.
              Fields are grouped by ML training importance.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 py-4">
            {/* Column Mapping - Accordion by Category */}
            <ScrollArea className="h-[450px]">
              <Accordion type="multiple" defaultValue={["high-weightage", "physical"]} className="pr-4">
                {/* HIGH WEIGHTAGE (DEFINITE) */}
                <AccordionItem value="high-weightage">
                  <AccordionTrigger className="text-sm font-medium">
                    <div className="flex items-center gap-2">
                      High Weightage (Definite Predictors)
                      <Badge variant="destructive" className="text-xs">Critical</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pt-2">
                    {HIGH_WEIGHTAGE_FIELDS.map(field => renderFieldSelect(field, true))}
                  </AccordionContent>
                </AccordionItem>

                {/* PHYSICAL & TECHNICAL */}
                <AccordionItem value="physical">
                  <AccordionTrigger className="text-sm font-medium">
                    <div className="flex items-center gap-2">
                      Physical & Technical Specs
                      <Badge variant="secondary" className="text-xs">Secondary</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pt-2">
                    {PHYSICAL_TECHNICAL_FIELDS.map(field => renderFieldSelect(field))}
                  </AccordionContent>
                </AccordionItem>

                {/* STATE & CONDITION */}
                <AccordionItem value="condition">
                  <AccordionTrigger className="text-sm font-medium">
                    <div className="flex items-center gap-2">
                      State & Condition
                      <Badge variant="outline" className="text-xs">Contextual</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pt-2">
                    {STATE_CONDITION_FIELDS.map(field => renderFieldSelect(field))}
                  </AccordionContent>
                </AccordionItem>

                {/* FEATURES (TIE-BREAKERS) */}
                <AccordionItem value="features">
                  <AccordionTrigger className="text-sm font-medium">
                    <div className="flex items-center gap-2">
                      Features (Tie-Breakers)
                      <Badge variant="outline" className="text-xs">Low Weight</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pt-2">
                    <p className="text-xs text-muted-foreground mb-2">
                      Individual features have low impact, but "fully loaded" buses get cumulative bonus.
                    </p>
                    {FEATURE_FIELDS.map(field => renderFieldSelect(field))}
                  </AccordionContent>
                </AccordionItem>

                {/* METADATA */}
                <AccordionItem value="metadata">
                  <AccordionTrigger className="text-sm font-medium">
                    <div className="flex items-center gap-2">
                      Metadata (Ignore for ML)
                      <Badge variant="outline" className="text-xs">Admin</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3 pt-2">
                    <p className="text-xs text-muted-foreground mb-2">
                      Useful for tracking but excluded from ML training to avoid overfitting.
                    </p>
                    {METADATA_FIELDS.map(field => renderFieldSelect(field))}
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </ScrollArea>

            {/* Preview */}
            <div className="space-y-4">
              <h3 className="font-medium text-sm text-muted-foreground">Data Preview (first 5 rows)</h3>
              <ScrollArea className="h-[300px] rounded-lg border">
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
                        <TableCell className="text-xs font-mono">
                          {row.vin && row.vin !== '-' ? `${row.vin.substring(0, 8)}...` : '-'}
                        </TableCell>
                        <TableCell className="text-sm">{row.brand}</TableCell>
                        <TableCell className="text-sm">{row.model}</TableCell>
                        <TableCell className="text-sm">{row.euro_norm}</TableCell>
                        <TableCell className="text-xs">{row.first_registration}</TableCell>
                        <TableCell className="text-sm">
                          {row.km === '9999999' || row.km === '9,999,999' 
                            ? <span className="text-amber-500">⚠️ Unknown</span> 
                            : row.km}
                        </TableCell>
                        <TableCell className="text-sm">
                          {row.scrap_flg.toLowerCase() === 'vero' || row.scrap_flg === 'true' 
                            ? <Badge variant="destructive" className="text-xs">Scrap</Badge>
                            : row.scrap_flg}
                        </TableCell>
                        <TableCell className="text-sm font-mono">
                          {row.price !== '-' ? `€${parseFloat(row.price).toLocaleString()}` : '-'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </ScrollArea>

              {/* ML Training Tips */}
              <div className="p-3 rounded-lg bg-muted/50 text-xs space-y-1">
                <p className="font-medium">ML Training Guidelines:</p>
                <ul className="list-disc list-inside text-muted-foreground space-y-0.5">
                  <li>Always train on price_per_unit, not raw bundle price</li>
                  <li>Scrap assets use separate flat-rate regime</li>
                  <li>Euro 5→6 jump is larger than Euro 4→5</li>
                  <li>Weight recent sales more heavily (temporal bias)</li>
                </ul>
              </div>
              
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
            <p className="text-sm font-medium mb-2">Supports all standard auction CSV formats:</p>
            <code className="text-xs text-muted-foreground block">
              VIN, Brand, Model, Euro Norm, First Registration, KM, Height, Scrap Flag, Price, Assets in Sale Event, ...
            </code>
            <p className="text-xs text-muted-foreground mt-2">
              Auto-detects columns including German (Marke, Fahrgestell) and Italian (Vero/Falso) formats.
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

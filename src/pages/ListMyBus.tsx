import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import * as z from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter 
} from "@/components/ui/dialog";
import { Bus, Calculator, Info, TrendingUp, TrendingDown, Minus, Loader2, ArrowRight, HelpCircle, Package, Link as LinkIcon, Sparkles, Code, Save, History, Users, ChevronDown } from "lucide-react";
import { ValuationImageUpload } from "@/components/valuation/ValuationImageUpload";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { ValuationExport } from "@/components/valuation/ValuationExport";
import { ValuationHistory } from "@/components/valuation/ValuationHistory";
import { FleetBusSelector } from "@/components/valuation/FleetBusSelector";
import { FleetValuationSummary } from "@/components/valuation/FleetValuationSummary";
import { toast } from "sonner";
import { 
  calculateReservePrice, 
  BusData, 
  SellerPersona, 
  BuyerPersona, 
  ValuationResult,
  categorizeAsset,
  getOriginalSellingPrice
} from "@/lib/valuation-engine";
import { fetchRealComparables } from "@/lib/valuation-engine/comparables";
import { FetchProgressTracker, FetchStage } from "@/components/import/FetchProgressTracker";

const formSchema = z.object({
  vin: z.string().min(1, "VIN is required"),
  brand: z.string().min(1, "Brand is required"),
  model: z.string().min(1, "Model is required"),
  year: z.coerce.number().min(1990).max(new Date().getFullYear() + 1),
  mileage: z.coerce.number().min(0),
  euroNorm: z.string().optional(),
  height: z.coerce.number().optional(),
  kw: z.coerce.number().optional(),
  conditionRating: z.coerce.number().min(1).max(10),
  serviceHistoryType: z.enum(["full", "partial", "none"]),
  scrapFlg: z.boolean().default(false),
  vehicleCondition: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

type ExtractionSource = 'regex' | 'ai' | 'manual';

interface ExtractionSources {
  make?: ExtractionSource;
  model?: ExtractionSource;
  year?: ExtractionSource;
  mileage?: ExtractionSource;
  price?: ExtractionSource;
  vin?: ExtractionSource;
  euro_norm?: ExtractionSource;
  kw?: ExtractionSource;
  height?: ExtractionSource;
  condition_rating?: ExtractionSource;
  service_history_type?: ExtractionSource;
}

const EURO_NORMS = ["Euro 6", "Euro 5", "Euro 4", "Euro 3", "Euro 2", "Euro 1"];
const BRANDS = ["Mercedes-Benz", "MAN", "Volvo", "Scania", "Setra", "Van Hool", "Neoplan", "Irizar", "Iveco", "VDL", "Temsa", "Otokar", "Yutong", "King Long", "BYD", "Solaris"];

// Brand to models mapping for smart suggestions
const BRAND_MODELS: Record<string, string[]> = {
  "Mercedes-Benz": ["Tourismo", "Travego", "Intouro", "Integro", "Citaro", "Sprinter", "Conecto", "O530", "O580"],
  "MAN": ["Lion's Coach", "Lion's City", "Lion's Intercity", "Lion's Regio", "Neoplan Skyliner", "Neoplan Cityliner", "TGE"],
  "Volvo": ["9700", "9900", "B8R", "B11R", "7900", "8900", "9500"],
  "Scania": ["Touring", "Interlink", "Citywide", "Irizar i6", "Irizar i8"],
  "Setra": ["S 515 HD", "S 516 HD", "S 517 HD", "S 531 DT", "ComfortClass", "TopClass", "MultiClass"],
  "Van Hool": ["EX", "TX", "TDX", "Astron", "Acron", "Altano"],
  "Neoplan": ["Skyliner", "Cityliner", "Tourliner", "Jetliner", "Starliner"],
  "Irizar": ["i6", "i6S", "i8", "ie bus", "ie tram"],
  "Iveco": ["Crossway", "Evadys", "Magelys", "Daily"],
  "VDL": ["Futura", "Citea", "Jonckheere"],
  "Temsa": ["HD", "LD", "MD9", "Safari", "Maraton"],
  "Otokar": ["Navigo", "Vectio", "Territo", "Kent"],
  "Yutong": ["ZK6122", "ZK6127", "ZK6129", "E12", "T12E"],
  "King Long": ["XMQ6127", "XMQ6129", "XMQ6900"],
  "BYD": ["K9", "C9", "K12A", "eBus"],
  "Solaris": ["Urbino", "InterUrbino", "Vacanza", "Alpino"],
};

// Smart brand matching - finds the best matching brand from known brands
function smartMatchBrand(input: string): string {
  if (!input) return "";
  const normalizedInput = input.toLowerCase().replace(/[-\s]/g, '');
  
  for (const brand of BRANDS) {
    const normalizedBrand = brand.toLowerCase().replace(/[-\s]/g, '');
    if (normalizedBrand === normalizedInput || normalizedBrand.includes(normalizedInput) || normalizedInput.includes(normalizedBrand)) {
      return brand;
    }
  }
  
  // Check for partial matches (e.g., "NEOPLAN" should match "Neoplan")
  for (const brand of BRANDS) {
    if (brand.toUpperCase() === input.toUpperCase()) {
      return brand;
    }
  }
  
  // No match found, return the original input (user's value)
  return input;
}

// Get matching brands for suggestions
function getBrandSuggestions(input: string): string[] {
  if (!input || input.length < 2) return [];
  const normalizedInput = input.toLowerCase();
  return BRANDS.filter(brand => 
    brand.toLowerCase().includes(normalizedInput) ||
    normalizedInput.includes(brand.toLowerCase().replace(/[-\s]/g, ''))
  );
}

// Smart model matching based on selected brand
function smartMatchModel(input: string, brand: string): string {
  if (!input) return "";
  const brandModels = BRAND_MODELS[brand] || [];
  const normalizedInput = input.toLowerCase().replace(/[-\s]/g, '');
  
  for (const model of brandModels) {
    const normalizedModel = model.toLowerCase().replace(/[-\s]/g, '');
    if (normalizedModel === normalizedInput || normalizedModel.includes(normalizedInput) || normalizedInput.includes(normalizedModel)) {
      return model;
    }
  }
  
  // Check all brands' models as fallback
  for (const models of Object.values(BRAND_MODELS)) {
    for (const model of models) {
      if (model.toUpperCase() === input.toUpperCase()) {
        return model;
      }
    }
  }
  
  // No match found, return original input
  return input;
}

// Get matching models for suggestions based on brand
function getModelSuggestions(input: string, brand: string): string[] {
  const brandModels = BRAND_MODELS[brand] || [];
  
  // If no input, show all models for the brand
  if (!input || input.length < 1) {
    return brandModels.slice(0, 8);
  }
  
  const normalizedInput = input.toLowerCase();
  const matches = brandModels.filter(model => 
    model.toLowerCase().includes(normalizedInput) ||
    normalizedInput.includes(model.toLowerCase().replace(/[-\s]/g, ''))
  );
  
  // Also search other brands' models
  if (matches.length < 5) {
    for (const [b, models] of Object.entries(BRAND_MODELS)) {
      if (b === brand) continue;
      for (const model of models) {
        if (model.toLowerCase().includes(normalizedInput) && !matches.includes(model)) {
          matches.push(model);
          if (matches.length >= 8) break;
        }
      }
      if (matches.length >= 8) break;
    }
  }
  
  return matches.slice(0, 8);
}

// Extraction source indicator component
function ExtractionSourceBadge({ source, fieldName }: { source?: ExtractionSource; fieldName: string }) {
  if (!source) return null;
  
  if (source === 'ai') {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="secondary" className="ml-2 text-xs gap-1 bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300">
            <Sparkles className="h-3 w-3" />
            AI
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p>{fieldName} was extracted using AI</p>
        </TooltipContent>
      </Tooltip>
    );
  }
  
  if (source === 'regex') {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="secondary" className="ml-2 text-xs gap-1 bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300">
            <Code className="h-3 w-3" />
            Pattern
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p>{fieldName} was extracted using pattern matching</p>
        </TooltipContent>
      </Tooltip>
    );
  }
  
  return null;
}

export default function ListMyBus() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [valuation, setValuation] = useState<ValuationResult | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingToHistory, setIsSavingToHistory] = useState(false);
  const [fetchDialogOpen, setFetchDialogOpen] = useState(false);
  const [fetchUrl, setFetchUrl] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const [extractionSources, setExtractionSources] = useState<ExtractionSources>({});
  const [brandSuggestions, setBrandSuggestions] = useState<string[]>([]);
  const [showBrandSuggestions, setShowBrandSuggestions] = useState(false);
  const [modelSuggestions, setModelSuggestions] = useState<string[]>([]);
  const [showModelSuggestions, setShowModelSuggestions] = useState(false);
  const [fetchStage, setFetchStage] = useState<FetchStage>('idle');
  const [fetchStartTime, setFetchStartTime] = useState<Date | undefined>();
  const [fetchError, setFetchError] = useState<string | undefined>();
  const [lastSavedValuationId, setLastSavedValuationId] = useState<string | null>(null);
  const [forceAIParsing, setForceAIParsing] = useState(false);
  const [listingImageUrl, setListingImageUrl] = useState<string | null>(null);
  
  // Fleet valuation mode
  const [isFleetMode, setIsFleetMode] = useState(false);
  const [selectedFleetBusIds, setSelectedFleetBusIds] = useState<string[]>([]);
  const [sellerUrgency, setSellerUrgency] = useState(5);
  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      vin: "",
      brand: "",
      model: "",
      year: new Date().getFullYear() - 5,
      mileage: 0,
      euroNorm: "Euro 5",
      height: undefined,
      kw: undefined,
      conditionRating: 7,
      serviceHistoryType: "partial",
      scrapFlg: false,
      vehicleCondition: "",
    },
  });

  const watchedValues = form.watch();

  // Real-time valuation calculation
  useEffect(() => {
    const timer = setTimeout(() => {
      if (watchedValues.brand && watchedValues.model && watchedValues.year && watchedValues.conditionRating) {
        calculateValuation(watchedValues);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [watchedValues.brand, watchedValues.model, watchedValues.year, watchedValues.mileage, 
      watchedValues.euroNorm, watchedValues.height, watchedValues.conditionRating, 
      watchedValues.serviceHistoryType, watchedValues.scrapFlg]);

  const calculateValuation = async (values: FormValues) => {
    setIsCalculating(true);
    
    try {
      // Fetch comparables and baseline price in parallel
      const [baselineResult, comparableResult] = await Promise.all([
        getOriginalSellingPrice(values.brand, values.model, undefined, values.year),
        fetchRealComparables({
          make: values.brand,
          model: values.model,
          year: values.year,
          mileage: values.mileage || 0,
          euroNorm: values.euroNorm,
        }),
      ]);
      
      const busData: BusData = {
        make: values.brand,
        model: values.model,
        year: values.year,
        mileage: values.mileage || 0,
        vin: values.vin,
        serviceHistoryType: values.serviceHistoryType,
        conditionRating: values.conditionRating,
        euroNorm: values.euroNorm,
        height: values.height,
        kw: values.kw,
        scrapFlg: values.scrapFlg,
        vehicleCondition: values.vehicleCondition,
        brand: values.brand,
        // Inject dynamic baseline price (MSRP as initial propensity)
        _baselinePrice: baselineResult.originalPrice,
        _baselineSource: baselineResult.source,
        _baselineConfidence: baselineResult.confidence,
        // Inject comparable data for comparable-first methodology
        _comparablePrice: comparableResult.weightedAveragePrice,
        _comparableCount: comparableResult.totalFound,
        _comparableThreshold: 10, // Default: use comparables when ≥10 found
      };

      const sellerPersona: SellerPersona = {
        orgName: "Self-Listed",
        urgencyScore: sellerUrgency,
        storageCostPerDay: sellerUrgency >= 8 ? 25 : sellerUrgency >= 5 ? 10 : 5,
      };

      const buyerPersona: BuyerPersona = {
        region: "Local EU",
        maxBudget: 200000,
        shippingSensitivity: "medium",
      };

      // Check for auction history if VIN provided
      let auctionHistory = undefined;
      if (values.vin) {
        const { data: history } = await supabase
          .from("auction_history")
          .select("*")
          .eq("vin", values.vin)
          .order("auction_date", { ascending: false });
        
        if (history && history.length > 0) {
          auctionHistory = history.map(h => ({
            vin: h.vin,
            auctionDate: new Date(h.auction_date || new Date()),
            listingPrice: Number(h.listing_price) || 0,
            finalPrice: h.final_price ? Number(h.final_price) : undefined,
            sold: h.sold || false,
            pricePerUnit: h.price_per_unit ? Number(h.price_per_unit) : undefined,
          }));
        }
      }

      const result = calculateReservePrice(busData, sellerPersona, buyerPersona, undefined, auctionHistory);
      setValuation(result);
    } catch (error) {
      console.error("Valuation error:", error);
    } finally {
      setIsCalculating(false);
    }
  };

  // Save valuation to history only (without creating inventory record)
  const saveToHistoryOnly = useCallback(async (values: FormValues) => {
    if (!user || !valuation) {
      toast.error("Please log in and ensure valuation is calculated");
      return;
    }

    setIsSavingToHistory(true);

    try {
      const { data, error } = await supabase.from("valuation_logs").insert({
        input_data: JSON.parse(JSON.stringify({ busData: values })),
        output_data: JSON.parse(JSON.stringify(valuation)),
        recommended_price: valuation.recommendedReservePrice,
        confidence_score: valuation.confidenceScore,
        reasoning: valuation.reasoning,
        user_id: user.id,
        image_url: listingImageUrl,
      } as any).select().single();

      if (error) throw error;

      setLastSavedValuationId(data.id);
      queryClient.invalidateQueries({ queryKey: ["valuation-history", user.id] });
      toast.success("Valuation saved to history");
    } catch (error) {
      console.error("Error saving valuation:", error);
      toast.error("Failed to save valuation");
    } finally {
      setIsSavingToHistory(false);
    }
  }, [user, valuation, queryClient]);

  // Save to inventory AND history
  const onSubmit = async (values: FormValues) => {
    if (!user) {
      toast.error("Please log in to list a bus");
      return;
    }

    setIsSubmitting(true);

    try {
      // Insert bus record
      const { data: bus, error: busError } = await supabase
        .from("buses")
        .insert({
          make: values.brand,
          model: values.model,
          year: values.year,
          mileage: values.mileage,
          vin: values.vin,
          condition_rating: values.conditionRating,
          service_history_type: values.serviceHistoryType,
          euro_norm: values.euroNorm,
          height: values.height,
          kw: values.kw,
          scrap_flg: values.scrapFlg,
          vehicle_condition: values.vehicleCondition,
          brand: values.brand,
          status: "valued",
          user_id: user.id,
        })
        .select()
        .single();

      if (busError) throw busError;

      // Log valuation with bus_id
      if (valuation) {
        await supabase.from("valuation_logs").insert({
          bus_id: bus.id,
          input_data: JSON.parse(JSON.stringify({ busData: values })),
          output_data: JSON.parse(JSON.stringify(valuation)),
          recommended_price: valuation.recommendedReservePrice,
          confidence_score: valuation.confidenceScore,
          reasoning: valuation.reasoning,
          user_id: user.id,
          image_url: listingImageUrl,
        } as any);
      }

      queryClient.invalidateQueries({ queryKey: ["valuation-history", user.id] });
      toast.success("Bus added to inventory with valuation!");
      navigate(`/valuation/${bus.id}`);
    } catch (error) {
      console.error("Error listing bus:", error);
      toast.error("Failed to list bus");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Load valuation from history
  const handleLoadFromHistory = useCallback((historyItem: any) => {
    const busData = historyItem.input_data?.busData;
    if (!busData) return;

    // Populate form with historical values
    if (busData.vin) form.setValue("vin", busData.vin);
    if (busData.brand) form.setValue("brand", busData.brand);
    if (busData.model) form.setValue("model", busData.model);
    if (busData.year) form.setValue("year", busData.year);
    if (busData.mileage !== undefined) form.setValue("mileage", busData.mileage);
    if (busData.euroNorm) form.setValue("euroNorm", busData.euroNorm);
    if (busData.height) form.setValue("height", busData.height);
    if (busData.kw) form.setValue("kw", busData.kw);
    if (busData.conditionRating) form.setValue("conditionRating", busData.conditionRating);
    if (busData.serviceHistoryType) form.setValue("serviceHistoryType", busData.serviceHistoryType);
    if (busData.scrapFlg !== undefined) form.setValue("scrapFlg", busData.scrapFlg);

    toast.success("Loaded values from history");
  }, [form]);

  const getImpactIcon = (impact: "positive" | "negative" | "neutral") => {
    switch (impact) {
      case "positive":
        return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "negative":
        return <TrendingDown className="h-4 w-4 text-red-500" />;
      default:
        return <Minus className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const assetCategory = watchedValues.brand && watchedValues.model 
    ? categorizeAsset({
        make: watchedValues.brand,
        model: watchedValues.model,
        year: watchedValues.year,
        mileage: watchedValues.mileage || 0,
        serviceHistoryType: watchedValues.serviceHistoryType,
        conditionRating: watchedValues.conditionRating,
        scrapFlg: watchedValues.scrapFlg,
        vehicleCondition: watchedValues.vehicleCondition,
      })
    : null;

  const handleFetchFromUrl = async () => {
    if (!fetchUrl.trim()) {
      toast.error("Please enter a URL");
      return;
    }
    
    setIsFetching(true);
    setFetchStage('connecting');
    setFetchStartTime(new Date());
    setFetchError(undefined);
    
    try {
      // Simulate stage progression for better UX
      setTimeout(() => {
        if (fetchStage !== 'error' && fetchStage !== 'complete') {
          setFetchStage('downloading');
        }
      }, 1500);
      
      const { data: response, error } = await supabase.functions.invoke('fetch-bus-data', {
        body: { url: fetchUrl.trim(), forceAI: forceAIParsing }
      });

      if (error) {
        setFetchStage('error');
        setFetchError(error.message);
        throw new Error(error.message);
      }

      if (!response.success) {
        setFetchStage('error');
        if (response.anti_bot_detected) {
          setFetchError("Anti-bot protection detected");
          toast.error("Anti-bot protection detected. Please enter data manually.");
        } else {
          setFetchError(response.error || "Failed to fetch data");
          toast.error(response.error || "Failed to fetch data from URL");
        }
        setIsFetching(false);
        return;
      }

      // Check if AI was used
      const data = response.data;
      const usedAI = data.extraction_sources && Object.values(data.extraction_sources).includes('ai');
      
      if (usedAI) {
        setFetchStage('ai_enhancing');
        await new Promise(r => setTimeout(r, 800)); // Brief pause to show AI stage
      } else {
        setFetchStage('parsing');
        await new Promise(r => setTimeout(r, 500));
      }
      
      // Store extraction sources from the response
      if (data.extraction_sources) {
        setExtractionSources(data.extraction_sources);
      }
      
      // Smart brand matching - try to match to known brands
      if (data.make) {
        const matchedBrand = smartMatchBrand(data.make);
        form.setValue("brand", matchedBrand);
      }
      if (data.model) {
        // Smart model matching based on the brand
        const currentBrand = form.getValues("brand");
        const matchedModel = smartMatchModel(data.model, currentBrand);
        form.setValue("model", matchedModel);
      }
      if (data.year) form.setValue("year", data.year);
      if (data.mileage) form.setValue("mileage", data.mileage);
      if (data.vin) form.setValue("vin", data.vin);
      if (data.euro_norm) form.setValue("euroNorm", data.euro_norm);
      if (data.height) form.setValue("height", data.height);
      if (data.kw) form.setValue("kw", data.kw);
      
      // Set service history type if scraped
      if (data.service_history_type) {
        const serviceMap: Record<string, "full" | "partial" | "none"> = {
          'full': 'full',
          'partial': 'partial',
          'none': 'none',
        };
        form.setValue("serviceHistoryType", serviceMap[data.service_history_type] || "partial");
      }
      
      // Set condition rating if scraped (1-10 scale)
      if (data.condition_rating && data.condition_rating >= 1 && data.condition_rating <= 10) {
        form.setValue("conditionRating", data.condition_rating);
      }
      
      setFetchStage('complete');
      
      // Close dialog after brief success display
      setTimeout(() => {
        setFetchDialogOpen(false);
        setFetchUrl("");
        setFetchStage('idle');
      }, 1000);
      
      // Count AI vs regex fields
      const sources = data.extraction_sources || {};
      const aiFields = Object.values(sources).filter(s => s === 'ai').length;
      const regexFields = Object.values(sources).filter(s => s === 'regex').length;
      
      const fieldsFound = [data.make, data.model, data.year, data.mileage, data.vin, data.euro_norm, data.height, data.kw].filter(Boolean).length;
      let sourceInfo = '';
      if (aiFields > 0 || regexFields > 0) {
        sourceInfo = ` (${regexFields} pattern, ${aiFields} AI)`;
      }
      toast.success(`Fetched ${fieldsFound} fields from ${data.source || 'listing'}${sourceInfo}. Please review and complete the form.`);
      
    } catch (error) {
      console.error('Error fetching bus data:', error);
      setFetchStage('error');
      setFetchError(error instanceof Error ? error.message : "Failed to fetch data");
      toast.error(error instanceof Error ? error.message : "Failed to fetch data");
    } finally {
      setIsFetching(false);
    }
  };

  const valuationRef = useRef<HTMLDivElement>(null);

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Calculator className="h-8 w-8 text-primary" />
              Valuation
            </h1>
            <p className="text-muted-foreground mt-2">
              {isFleetMode 
                ? "Select multiple buses for combined fleet pricing" 
                : "Enter your bus details to get an instant ML-powered valuation"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {/* Fleet Mode Toggle */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-muted/50">
              <Switch
                id="fleet-mode"
                checked={isFleetMode}
                onCheckedChange={(checked) => {
                  setIsFleetMode(checked);
                  if (!checked) {
                    setSelectedFleetBusIds([]);
                  }
                }}
              />
              <Label htmlFor="fleet-mode" className="flex items-center gap-2 cursor-pointer">
                <Users className="h-4 w-4" />
                Fleet Mode
              </Label>
            </div>
            
            {!isFleetMode && valuation && (
              <ValuationExport 
                targetRef={valuationRef}
                valuation={valuation}
                busDetails={{
                  brand: watchedValues.brand,
                  model: watchedValues.model,
                  year: watchedValues.year,
                  vin: watchedValues.vin,
                }}
              />
            )}
          
            {!isFleetMode && (
              <Dialog open={fetchDialogOpen} onOpenChange={setFetchDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <LinkIcon className="w-4 h-4" />
                  Fetch from URL
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Import from Listing URL</DialogTitle>
                  <DialogDescription>
                    Paste a URL from Fleequid, Mobile.de, AutoScout24, TruckScout24, or similar platforms to auto-fill the form.
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label htmlFor="listing-url">Listing URL</Label>
                    <Input
                      id="listing-url"
                      placeholder="https://fleequid.com/en/buy-now/dp/..."
                      value={fetchUrl}
                      onChange={(e) => setFetchUrl(e.target.value)}
                      disabled={isFetching}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Supported: Fleequid, Mobile.de, AutoScout24, TruckScout24, Autoline, RB Auction
                  </p>
                  
                  {/* AI-Enhanced Extraction Toggle */}
                  <div className="flex items-center space-x-2 p-3 rounded-lg border bg-muted/30">
                    <Checkbox
                      id="force-ai-parsing"
                      checked={forceAIParsing}
                      onCheckedChange={(checked) => setForceAIParsing(checked === true)}
                    />
                    <div className="grid gap-0.5 leading-none">
                      <Label htmlFor="force-ai-parsing" className="flex items-center gap-1.5 text-sm font-medium cursor-pointer">
                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                        Smart Extraction (AI-Powered)
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Enable for unsupported sites or when standard extraction returns incomplete data
                      </p>
                    </div>
                  </div>
                  
                  {/* Progress Tracker */}
                  <FetchProgressTracker 
                    stage={fetchStage} 
                    startTime={fetchStartTime}
                    error={fetchError}
                  />
                </div>
                <DialogFooter>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setFetchDialogOpen(false);
                      setFetchStage('idle');
                      setFetchError(undefined);
                    }}
                    disabled={isFetching && fetchStage !== 'error'}
                  >
                    {fetchStage === 'error' ? 'Close' : 'Cancel'}
                  </Button>
                  <Button 
                    onClick={handleFetchFromUrl} 
                    disabled={isFetching || !fetchUrl.trim() || fetchStage === 'complete'}
                  >
                    {isFetching ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Fetching...
                      </>
                    ) : fetchStage === 'error' ? (
                      "Retry"
                    ) : (
                      "Fetch Data"
                    )}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            )}
          </div>
        </div>
      </div>

      {/* Fleet Mode UI */}
      {isFleetMode ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Select Fleet Buses
              </CardTitle>
              <CardDescription>
                Choose multiple buses from your inventory for combined fleet valuation
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FleetBusSelector
                selectedBusIds={selectedFleetBusIds}
                onSelectionChange={setSelectedFleetBusIds}
              />
            </CardContent>
          </Card>
          
          <div className="space-y-6">
            <FleetValuationSummary selectedBusIds={selectedFleetBusIds} />
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Left: Form */}
        <Card>
          <CardHeader>
            <CardTitle>Bus Details</CardTitle>
            <CardDescription>
              Fill in the details to get an accurate valuation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {/* Required Fields Progress */}
                {(() => {
                  const requiredFields = [watchedValues.vin, watchedValues.brand, watchedValues.model, watchedValues.year, watchedValues.mileage];
                  const filled = requiredFields.filter(v => v && v !== '' && v !== 0).length;
                  return (
                    <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border">
                      <div className="flex-1">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-muted-foreground">{filled} of 5 required fields</span>
                          <span className="text-xs text-muted-foreground">{Math.round((filled / 5) * 100)}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                          <div className="h-full bg-primary rounded-full transition-all duration-300" style={{ width: `${(filled / 5) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Section: Identification */}
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">1</span>
                    Identification
                  </h3>
                <FormField
                  control={form.control}
                  name="vin"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center">
                        VIN (Vehicle Identification Number)
                        <ExtractionSourceBadge source={extractionSources.vin} fieldName="VIN" />
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., WDB9066331S123456" {...field} />
                      </FormControl>
                      <FormDescription>
                        Used to check auction history for this vehicle
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="brand"
                      render={({ field }) => (
                        <FormItem className="relative">
                          <FormLabel className="flex items-center">
                            Brand
                            <ExtractionSourceBadge source={extractionSources.make} fieldName="Brand" />
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input 
                                placeholder="e.g., Mercedes-Benz, Neoplan" 
                                {...field}
                                onChange={(e) => {
                                  field.onChange(e);
                                  const suggestions = getBrandSuggestions(e.target.value);
                                  setBrandSuggestions(suggestions);
                                  setShowBrandSuggestions(suggestions.length > 0 && e.target.value.length >= 2);
                                }}
                                onFocus={() => {
                                  if (field.value) {
                                    const suggestions = getBrandSuggestions(field.value);
                                    setBrandSuggestions(suggestions);
                                    setShowBrandSuggestions(suggestions.length > 0);
                                  }
                                }}
                                onBlur={() => {
                                  // Delay hiding to allow click on suggestion
                                  setTimeout(() => setShowBrandSuggestions(false), 150);
                                }}
                              />
                              {showBrandSuggestions && brandSuggestions.length > 0 && (
                                <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-auto">
                                  {brandSuggestions.map((brand) => (
                                    <div
                                      key={brand}
                                      className="px-3 py-2 cursor-pointer hover:bg-accent hover:text-accent-foreground text-sm"
                                      onClick={() => {
                                        field.onChange(brand);
                                        setShowBrandSuggestions(false);
                                      }}
                                    >
                                      {brand}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </FormControl>
                          <FormDescription className="text-xs">
                            Type to search or enter custom brand
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="model"
                      render={({ field }) => (
                        <FormItem className="relative">
                          <FormLabel className="flex items-center">
                            Model
                            <ExtractionSourceBadge source={extractionSources.model} fieldName="Model" />
                          </FormLabel>
                          <FormControl>
                            <div className="relative">
                              <Input 
                                placeholder="e.g., Tourismo, Skyliner" 
                                {...field}
                                onChange={(e) => {
                                  field.onChange(e);
                                  const currentBrand = form.getValues("brand");
                                  const suggestions = getModelSuggestions(e.target.value, currentBrand);
                                  setModelSuggestions(suggestions);
                                  setShowModelSuggestions(suggestions.length > 0);
                                }}
                                onFocus={() => {
                                  const currentBrand = form.getValues("brand");
                                  const suggestions = getModelSuggestions(field.value, currentBrand);
                                  setModelSuggestions(suggestions);
                                  setShowModelSuggestions(suggestions.length > 0);
                                }}
                                onBlur={() => {
                                  // Delay hiding to allow click on suggestion
                                  setTimeout(() => setShowModelSuggestions(false), 150);
                                }}
                              />
                              {showModelSuggestions && modelSuggestions.length > 0 && (
                                <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-auto">
                                  {modelSuggestions.map((model) => (
                                    <div
                                      key={model}
                                      className="px-3 py-2 cursor-pointer hover:bg-accent hover:text-accent-foreground text-sm"
                                      onClick={() => {
                                        field.onChange(model);
                                        setShowModelSuggestions(false);
                                      }}
                                    >
                                      {model}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </FormControl>
                          <FormDescription className="text-xs">
                            Type to search or enter custom model
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="year"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            Year
                            <ExtractionSourceBadge source={extractionSources.year} fieldName="Year" />
                          </FormLabel>
                          <FormControl>
                            <Input type="number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="mileage"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            Mileage (km)
                            <ExtractionSourceBadge source={extractionSources.mileage} fieldName="Mileage" />
                          </FormLabel>
                          <FormControl>
                            <Input type="number" placeholder="e.g., 350000" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Section: Condition & Specs */}
                <div className="space-y-4">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">2</span>
                    Condition & Specs
                  </h3>

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="euroNorm"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            Euro Standard
                            <ExtractionSourceBadge source={extractionSources.euro_norm} fieldName="Euro Standard" />
                          </FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select standard" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {EURO_NORMS.map((norm) => (
                                <SelectItem key={norm} value={norm}>
                                  {norm}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="height"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            Height (m)
                            <ExtractionSourceBadge source={extractionSources.height} fieldName="Height" />
                          </FormLabel>
                          <FormControl>
                            <Input type="number" step="0.1" placeholder="e.g., 3.5" {...field} />
                          </FormControl>
                          <FormDescription>Luxury coaches &gt; 3.4m</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                {/* Section: Advanced (Collapsible) */}
                <Collapsible>
                  <CollapsibleTrigger asChild>
                    <button type="button" className="flex items-center gap-2 text-sm font-semibold text-foreground w-full group">
                      <span className="w-5 h-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-xs font-bold">3</span>
                      Advanced Options
                      <ChevronDown className="w-4 h-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-4 pt-3">

                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="conditionRating"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            Condition Rating (1-10)
                            <ExtractionSourceBadge source={extractionSources.condition_rating} fieldName="Condition Rating" />
                          </FormLabel>
                          <FormControl>
                            <Input type="number" min={1} max={10} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="serviceHistoryType"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="flex items-center">
                            Service History
                            <ExtractionSourceBadge source={extractionSources.service_history_type} fieldName="Service History" />
                          </FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              <SelectItem value="full">Full</SelectItem>
                              <SelectItem value="partial">Partial</SelectItem>
                              <SelectItem value="none">None</SelectItem>
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="scrapFlg"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Scrap / Blocked Asset</FormLabel>
                          <FormDescription>
                            Mark if this vehicle is for scrap or is blocked
                          </FormDescription>
                        </div>
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                      </FormItem>
                    )}
                   />

                   {/* Seller Urgency */}
                   <div className="rounded-lg border p-4 space-y-3">
                     <div className="flex items-center justify-between">
                       <div className="space-y-0.5">
                         <Label className="text-base font-medium flex items-center gap-2">
                           <Users className="w-4 h-4 text-primary" />
                           Seller Urgency
                         </Label>
                         <p className="text-xs text-muted-foreground">
                           Higher urgency reduces reserve price to accelerate sale
                         </p>
                       </div>
                       <Badge variant={sellerUrgency >= 8 ? 'destructive' : sellerUrgency >= 5 ? 'secondary' : 'outline'} className="font-mono">
                         {sellerUrgency}/10
                       </Badge>
                     </div>
                     <Slider
                       value={[sellerUrgency]}
                       onValueChange={(v) => setSellerUrgency(v[0])}
                       min={1}
                       max={10}
                       step={1}
                       className="w-full"
                     />
                     <div className="flex justify-between text-xs text-muted-foreground">
                       <span>No rush</span>
                       <span>Moderate</span>
                       <span>Liquidate ASAP</span>
                     </div>
                   </div>

                  </CollapsibleContent>
                </Collapsible>

                {/* Section: Listing Photo */}
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-xs font-bold">4</span>
                    Listing Photo
                  </h3>
                  <ValuationImageUpload
                    imageUrl={listingImageUrl}
                    onImageChange={setListingImageUrl}
                    bucket="valuation-images"
                  />
                </div>

                  {/* Action Buttons */}
                  <div className="space-y-3 pt-2">
                    {/* Primary Action: Value Now */}
                    <Button 
                      type="button"
                      variant="default"
                      size="lg"
                      className="w-full bg-primary hover:bg-primary/90"
                      disabled={isCalculating || !watchedValues.brand || !watchedValues.model}
                      onClick={() => calculateValuation(form.getValues())}
                    >
                      {isCalculating ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Calculating...
                        </>
                      ) : (
                        <>
                          <Calculator className="mr-2 h-4 w-4" />
                          Value Now
                        </>
                      )}
                    </Button>
                    
                    <Separator className="my-2" />
                    
                    {/* Secondary Actions */}
                    <div className="grid grid-cols-2 gap-3">
                      <Button 
                        type="button"
                        variant="outline"
                        size="default"
                        disabled={isSavingToHistory || !valuation || isSubmitting}
                        onClick={() => saveToHistoryOnly(form.getValues())}
                      >
                        {isSavingToHistory ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="mr-2 h-4 w-4" />
                            Save Valuation
                          </>
                        )}
                      </Button>
                      
                      <Button 
                        type="submit" 
                        size="default"
                        disabled={isSubmitting || !valuation || isSavingToHistory}
                      >
                        {isSubmitting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Adding...
                          </>
                        ) : (
                          <>
                            <Package className="mr-2 h-4 w-4" />
                            Add to Inventory
                          </>
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground text-center">
                      <span className="font-medium">Value Now</span> updates the valuation card. <span className="font-medium">Save</span> stores to history. <span className="font-medium">Add to Inventory</span> creates a bus record.
                    </p>
                  </div>
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Right: Valuation Card */}
          <div className="space-y-6" ref={valuationRef}>
            <Card className={`border-2 ${valuation ? 'border-primary' : 'border-dashed'}`}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    Valuation Card
                    {isCalculating && <Loader2 className="h-4 w-4 animate-spin" />}
                  </CardTitle>
                  {assetCategory && (
                    <Badge variant={assetCategory === 'scrap' ? 'destructive' : 'default'}>
                      {assetCategory === 'scrap' ? 'Scrap Asset' : 'Active Asset'}
                    </Badge>
                  )}
                </div>
                <CardDescription>
                  Real-time valuation based on your inputs
                </CardDescription>
              </CardHeader>
              <CardContent>
                {valuation ? (
                  <div className="space-y-6">
                    {/* Main Prices */}
                    <div className="grid grid-cols-1 gap-4">
                      {/* ML Model Indicator */}
                      <div className="flex items-center gap-2 p-3 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800">
                        <Sparkles className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-purple-800 dark:text-purple-200">ML-Powered Valuation</p>
                          <p className="text-xs text-purple-600 dark:text-purple-400">
                            Based on statistical weights from historical auction data
                          </p>
                        </div>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger>
                              <HelpCircle className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs">
                              <p className="font-medium mb-1">ML Training Weights Applied:</p>
                              <ul className="text-xs space-y-1">
                                <li>• Age: -6.5% per year (correlation: -0.46)</li>
                                <li>• Euro 6: +40% premium vs Euro 5</li>
                                <li>• Premium brands: +20% (Van Hool, Neoplan, Setra)</li>
                                <li>• Height &gt;3.4m: +15% (luxury coach)</li>
                                <li>• Failed auctions: -10% per repeat</li>
                              </ul>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                      </div>

                      {/* Dynamic MSRP Baseline */}
                      <div className="text-center text-sm mb-3 p-2 rounded-lg bg-blue-50 dark:bg-blue-900/20">
                        <div className="flex items-center justify-center gap-2">
                          <span className="text-muted-foreground">Original MSRP:</span>
                          <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                            €{(valuation.baselineInfo?.originalPrice || 280000).toLocaleString()}
                          </span>
                          <Badge 
                            variant={valuation.baselineInfo?.source === 'database' ? 'default' : valuation.baselineInfo?.source === 'ai' ? 'secondary' : 'outline'}
                            className="text-[10px] h-5"
                          >
                            {valuation.baselineInfo?.source === 'database' ? 'DB' : valuation.baselineInfo?.source === 'ai' ? 'AI' : 'Est'}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            ({((valuation.baselineInfo?.confidence || 0.5) * 100).toFixed(0)}%)
                          </span>
                        </div>
                      </div>

                      <div className="bg-muted/50 rounded-lg p-4 text-center">
                        <p className="text-sm text-muted-foreground">Estimated Market Value</p>
                        <p className="text-3xl font-bold text-primary">
                          €{valuation.recommendedReservePrice.toLocaleString()}
                        </p>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4">
                        <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <p className="text-sm text-muted-foreground">Suggested Reserve</p>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <HelpCircle className="h-3 w-3 text-muted-foreground" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs">
                                  <p>~80% of market value. This is the minimum price you should accept.</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                          <p className="text-xl font-bold text-green-600 dark:text-green-400">
                            €{valuation.recommendedStartingPrice.toLocaleString()}
                          </p>
                        </div>
                        
                        <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <p className="text-sm text-muted-foreground">Buy It Now</p>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger>
                                  <HelpCircle className="h-3 w-3 text-muted-foreground" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs">
                                  <p>~110% of market value. Premium price for immediate purchase.</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                          <p className="text-xl font-bold text-blue-600 dark:text-blue-400">
                            €{valuation.recommendedBuyItNowPrice.toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>

                    <Separator />

                    {/* Why This Price - Factors with Currency Contributions */}
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Info className="h-4 w-4 text-primary" />
                        <h4 className="font-semibold">Why This Price?</h4>
                        <Badge variant="outline" className="text-xs ml-auto">
                          <Sparkles className="h-3 w-3 mr-1" />
                          ML Factors
                        </Badge>
                      </div>
                      <div className="space-y-2">
                        {valuation.factors.map((factor, idx) => {
                          const hasContribution = factor.currencyContribution !== undefined && factor.currencyContribution !== 0;
                          const contributionDisplay = hasContribution 
                            ? (factor.currencyContribution! > 0 ? '+' : '') + '€' + Math.abs(factor.currencyContribution!).toLocaleString(undefined, { maximumFractionDigits: 0 })
                            : null;
                          
                          return (
                            <TooltipProvider key={idx}>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <div className="flex items-center justify-between p-2 rounded-md bg-muted/30 hover:bg-muted/50 transition-colors cursor-help">
                                    <div className="flex items-center gap-2">
                                      {getImpactIcon(factor.impact)}
                                      <span className="text-sm">{factor.name}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      {hasContribution && (
                                        <span className={`text-sm font-mono font-medium ${
                                          factor.currencyContribution! > 0 
                                            ? 'text-green-600 dark:text-green-400' 
                                            : 'text-red-600 dark:text-red-400'
                                        }`}>
                                          {contributionDisplay}
                                        </span>
                                      )}
                                      <Badge variant="outline" className="text-xs min-w-[45px] justify-center">
                                        {(factor.weight * 100).toFixed(0)}%
                                      </Badge>
                                    </div>
                                  </div>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs">
                                  <p className="mb-2">{factor.description}</p>
                                  {hasContribution && factor.priceBeforeFactor && factor.priceAfterFactor && (
                                    <div className="text-xs border-t pt-2 mt-2 space-y-1">
                                      <div className="flex justify-between">
                                        <span>Before:</span>
                                        <span className="font-mono">€{factor.priceBeforeFactor.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                                      </div>
                                      <div className="flex justify-between font-medium">
                                        <span>Impact:</span>
                                        <span className={`font-mono ${factor.currencyContribution! > 0 ? 'text-green-600' : 'text-red-600'}`}>
                                          {contributionDisplay}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>After:</span>
                                        <span className="font-mono">€{factor.priceAfterFactor.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                                      </div>
                                    </div>
                                  )}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          );
                        })}
                      </div>
                    </div>

                    {/* Confidence Score */}
                    <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                      <span className="text-sm">Confidence Score</span>
                      <Badge variant={valuation.confidenceScore >= 0.8 ? 'default' : 'secondary'}>
                        {(valuation.confidenceScore * 100).toFixed(0)}%
                      </Badge>
                    </div>

                    {/* Bundle Recommendation */}
                    {valuation.bundleRecommendation && (
                      <div className="p-4 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                        <div className="flex items-center gap-2 mb-2">
                          <Package className="h-4 w-4 text-amber-600" />
                          <span className="font-medium text-amber-800 dark:text-amber-200">
                            Bundle Recommendation
                          </span>
                        </div>
                        <p className="text-sm text-amber-700 dark:text-amber-300">
                          {valuation.bundleRecommendation.reason}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-12 text-muted-foreground">
                    <Bus className="h-12 w-12 mx-auto mb-4 opacity-30" />
                    <p>Fill in the form to see your valuation</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Valuation History */}
            <ValuationHistory 
              onLoadValuation={handleLoadFromHistory} 
              compact={true}
            />

            {/* Bulk Listing CTA */}
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-lg bg-primary/10">
                    <Package className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold">Have Multiple Buses?</h4>
                    <p className="text-sm text-muted-foreground">
                      Valuate multiple buses via CSV, URLs, or pasted data
                    </p>
                  </div>
                  <Button variant="outline" onClick={() => navigate("/bulk-valuation")}>
                    Bulk Valuation
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useQueryClient } from "@tanstack/react-query";
import { Suspense, lazy } from "react";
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Bus, Calculator, Info, TrendingUp, TrendingDown, Minus, Loader2, ArrowRight, HelpCircle, Package, Link as LinkIcon, Sparkles, Code, Save, Users, ChevronDown, Layers, RotateCcw, PenLine, Trash2, RefreshCw } from "lucide-react";
import { History } from "lucide-react";
import { ValuationImageUpload } from "@/components/valuation/ValuationImageUpload";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { ValuationExport } from "@/components/valuation/ValuationExport";

import { FleetBusSelector } from "@/components/valuation/FleetBusSelector";
import { FleetValuationSummary } from "@/components/valuation/FleetValuationSummary";
import { ValuationResultView } from "@/components/valuation/ValuationResult";
import { toast } from "sonner";
import { 
  calculateReservePrice, 
  BusData, 
  SellerPersona, 
  BuyerPersona, 
  ValuationResult,
  categorizeAsset,
  getOriginalSellingPrice,
  runChampionChallenger,
} from "@/lib/valuation-engine";
import { fetchRealComparables } from "@/lib/valuation-engine/comparables";
import { FetchProgressTracker, FetchStage } from "@/components/import/FetchProgressTracker";
import { BusDetailsSummaryCard } from "@/components/valuation/BusDetailsSummaryCard";
import { BulkRecalculationPanel } from "@/components/admin/BulkRecalculationPanel";
const ValuationReports = lazy(() => import('@/components/reports/ValuationReports').then(m => ({ default: m.ValuationReports })));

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
  // Additional attributes
  seats: z.coerce.number().optional(),
  standingPlaces: z.coerce.number().optional(),
  fuelType: z.string().optional(),
  transmission: z.string().optional(),
  length: z.coerce.number().optional(),
  doorCount: z.coerce.number().optional(),
  previousOwners: z.coerce.number().optional(),
  accidentHistory: z.boolean().default(false),
  wifi: z.boolean().default(false),
  toilet: z.boolean().default(false),
  acPassengers: z.boolean().default(false),
  wheelchairRamp: z.boolean().default(false),
  usbCharging: z.boolean().default(false),
  luggageCompartment: z.boolean().default(false),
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
  seats?: ExtractionSource;
  fuel_type?: ExtractionSource;
  transmission?: ExtractionSource;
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

// Smart brand matching
function smartMatchBrand(input: string): string {
  if (!input) return "";
  const normalizedInput = input.toLowerCase().replace(/[-\s]/g, '');
  for (const brand of BRANDS) {
    const normalizedBrand = brand.toLowerCase().replace(/[-\s]/g, '');
    if (normalizedBrand === normalizedInput || normalizedBrand.includes(normalizedInput) || normalizedInput.includes(normalizedBrand)) {
      return brand;
    }
  }
  for (const brand of BRANDS) {
    if (brand.toUpperCase() === input.toUpperCase()) return brand;
  }
  return input;
}

function getBrandSuggestions(input: string): string[] {
  if (!input || input.length < 2) return [];
  const normalizedInput = input.toLowerCase();
  return BRANDS.filter(brand => 
    brand.toLowerCase().includes(normalizedInput) ||
    normalizedInput.includes(brand.toLowerCase().replace(/[-\s]/g, ''))
  );
}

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
  for (const models of Object.values(BRAND_MODELS)) {
    for (const model of models) {
      if (model.toUpperCase() === input.toUpperCase()) return model;
    }
  }
  return input;
}

function getModelSuggestions(input: string, brand: string): string[] {
  const brandModels = BRAND_MODELS[brand] || [];
  if (!input || input.length < 1) return brandModels.slice(0, 8);
  const normalizedInput = input.toLowerCase();
  const matches = brandModels.filter(model => 
    model.toLowerCase().includes(normalizedInput) ||
    normalizedInput.includes(model.toLowerCase().replace(/[-\s]/g, ''))
  );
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
        <TooltipContent><p>{fieldName} was extracted using AI</p></TooltipContent>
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
        <TooltipContent><p>{fieldName} was extracted using pattern matching</p></TooltipContent>
      </Tooltip>
    );
  }
  return null;
}

export default function ListMyBus() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const { user } = useAuth();
  const { t } = useTranslation();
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
  const [isManualFormOpen, setIsManualFormOpen] = useState(false);
  const [dataSource, setDataSource] = useState<'fetch' | 'manual' | null>(null);
  
  const [isFleetMode, setIsFleetMode] = useState(false);
  const [selectedFleetBusIds, setSelectedFleetBusIds] = useState<string[]>([]);
  const [sellerUrgency, setSellerUrgency] = useState(5);
  const [showOverrides, setShowOverrides] = useState(false);
  const [valuationOverrides, setValuationOverrides] = useState<{
    reservePrice?: number;
    startingPrice?: number;
    buyNowPrice?: number;
    confidence?: number;
    reasoning?: string;
  }>({});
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
      seats: undefined,
      standingPlaces: undefined,
      fuelType: "",
      transmission: "",
      length: undefined,
      doorCount: undefined,
      previousOwners: undefined,
      accidentHistory: false,
      wifi: false,
      toilet: false,
      acPassengers: false,
      wheelchairRamp: false,
      usbCharging: false,
      luggageCompartment: false,
    },
  });

  const watchedValues = form.watch();

  // Auto-trigger UI based on tab param
  useEffect(() => {
    if (tabParam === 'fetch') setFetchDialogOpen(true);
    else if (tabParam === 'fleet') setIsFleetMode(true);
    else if (tabParam === 'manual') setIsManualFormOpen(true);
    else if (tabParam === 'bulk') navigate('/bulk-valuation');
  }, [tabParam]);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (watchedValues.brand && watchedValues.model && watchedValues.year && watchedValues.conditionRating) {
        calculateValuation(watchedValues);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [watchedValues.brand, watchedValues.model, watchedValues.year, watchedValues.mileage, 
      watchedValues.euroNorm, watchedValues.height, watchedValues.conditionRating, 
      watchedValues.serviceHistoryType, watchedValues.scrapFlg, watchedValues.seats,
      watchedValues.wifi, watchedValues.toilet, watchedValues.acPassengers, sellerUrgency]);

  const calculateValuation = async (values: FormValues) => {
    setIsCalculating(true);
    try {
      const baselineResult = await getOriginalSellingPrice(values.brand, values.model, undefined, values.year);
      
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
        seats: values.seats,
        standingPlaces: values.standingPlaces,
        wifi: values.wifi,
        toilet: values.toilet,
        acPassengers: values.acPassengers,
        _baselinePrice: baselineResult.originalPrice,
        _baselineSource: baselineResult.source,
        _baselineConfidence: baselineResult.confidence,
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

      // Run Champion-Challenger: evaluates MSRP, Comparable, and AI strategies
      const ccResult = await runChampionChallenger(busData, sellerPersona, buyerPersona, auctionHistory);
      setValuation(ccResult.winner);
      // Auto-scroll to full valuation report after calculation
      setTimeout(() => {
        valuationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    } catch (error) {
      console.error("Valuation error:", error);
    } finally {
      setIsCalculating(false);
    }
  };

  const saveToHistoryOnly = useCallback(async (values: FormValues) => {
    if (!user || !valuation) {
      toast.error("Please log in and ensure valuation is calculated");
      return;
    }
    setIsSavingToHistory(true);
    try {
      const priceToSave = valuationOverrides.reservePrice ?? valuation.recommendedReservePrice;
      const confidenceToSave = (valuationOverrides.confidence ?? (valuation.confidenceScore * 100)) / 100;
      const reasoningToSave = valuationOverrides.reasoning || valuation.reasoning;
      
      const { data, error } = await supabase.from("valuation_logs").insert({
        input_data: JSON.parse(JSON.stringify({ busData: values })),
        output_data: JSON.parse(JSON.stringify({
          ...valuation,
          recommendedReservePrice: priceToSave,
          recommendedStartingPrice: valuationOverrides.startingPrice ?? valuation.recommendedStartingPrice,
          recommendedBuyItNowPrice: valuationOverrides.buyNowPrice ?? valuation.recommendedBuyItNowPrice,
          confidenceScore: confidenceToSave,
          reasoning: reasoningToSave,
        })),
        recommended_price: priceToSave,
        confidence_score: confidenceToSave,
        reasoning: reasoningToSave,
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
  }, [user, valuation, queryClient, listingImageUrl, valuationOverrides]);

  const onSubmit = async (values: FormValues) => {
    if (!user) {
      toast.error("Please log in to list a bus");
      return;
    }
    setIsSubmitting(true);
    try {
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
          seats: values.seats,
          standing_places: values.standingPlaces,
          status: "valued",
          user_id: user.id,
        })
        .select()
        .single();
      if (busError) throw busError;
      let valuationLogId: string | null = null;
      if (valuation) {
        // Use overridden values if available
        const priceToSave = valuationOverrides.reservePrice ?? valuation.recommendedReservePrice;
        const confidenceToSave = (valuationOverrides.confidence ?? (valuation.confidenceScore * 100)) / 100;
        const reasoningToSave = valuationOverrides.reasoning || valuation.reasoning;
        
        const overriddenValuation = {
          ...JSON.parse(JSON.stringify(valuation)),
          recommendedReservePrice: priceToSave,
          recommendedStartingPrice: valuationOverrides.startingPrice ?? valuation.recommendedStartingPrice,
          recommendedBuyItNowPrice: valuationOverrides.buyNowPrice ?? valuation.recommendedBuyItNowPrice,
          confidenceScore: confidenceToSave,
          reasoning: reasoningToSave,
        };
        
        const { data: valLog, error: valError } = await supabase.from("valuation_logs").insert({
          bus_id: bus.id,
          input_data: JSON.parse(JSON.stringify({ busData: values })),
          output_data: overriddenValuation,
          recommended_price: priceToSave,
          confidence_score: confidenceToSave,
          reasoning: reasoningToSave,
          user_id: user.id,
          image_url: listingImageUrl,
        } as any).select().single();
        if (!valError && valLog) {
          valuationLogId = valLog.id;
        }
      }
      queryClient.invalidateQueries({ queryKey: ["valuation-history", user.id] });
      toast.success("Bus added to inventory with valuation!");
      navigate(`/valuation/${valuationLogId || bus.id}`);
    } catch (error) {
      console.error("Error listing bus:", error);
      toast.error("Failed to list bus");
    } finally {
      setIsSubmitting(false);
    }
  };


  const getImpactIcon = (impact: "positive" | "negative" | "neutral") => {
    switch (impact) {
      case "positive": return <TrendingUp className="h-4 w-4 text-green-500" />;
      case "negative": return <TrendingDown className="h-4 w-4 text-red-500" />;
      default: return <Minus className="h-4 w-4 text-muted-foreground" />;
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
      const data = response.data;
      const usedAI = data.extraction_sources && Object.values(data.extraction_sources).includes('ai');
      if (usedAI) {
        setFetchStage('ai_enhancing');
        await new Promise(r => setTimeout(r, 800));
      } else {
        setFetchStage('parsing');
        await new Promise(r => setTimeout(r, 500));
      }
      if (data.extraction_sources) setExtractionSources(data.extraction_sources);
      
      if (data.make) {
        const matchedBrand = smartMatchBrand(data.make);
        form.setValue("brand", matchedBrand);
      }
      if (data.model) {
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
      // Additional attributes from fetch
      if (data.seats) form.setValue("seats", data.seats);
      if (data.fuel_type) form.setValue("fuelType", data.fuel_type);
      if (data.gearbox_type) form.setValue("transmission", data.gearbox_type);
      if (data.ac !== undefined) form.setValue("acPassengers", data.ac === true);
      if (data.toilet !== undefined) form.setValue("toilet", data.toilet === true);
      if (data.wifi !== undefined) form.setValue("wifi", data.wifi === true);
      // Hero image
      if (data.image_url) setListingImageUrl(data.image_url);
      
      if (data.service_history_type) {
        const serviceMap: Record<string, "full" | "partial" | "none"> = { 'full': 'full', 'partial': 'partial', 'none': 'none' };
        form.setValue("serviceHistoryType", serviceMap[data.service_history_type] || "partial");
      }
      if (data.condition_rating && data.condition_rating >= 1 && data.condition_rating <= 10) {
        form.setValue("conditionRating", data.condition_rating);
      }
      
      setFetchStage('complete');
      setDataSource('fetch');
      setIsManualFormOpen(false);
      setTimeout(() => {
        setFetchDialogOpen(false);
        setFetchUrl("");
        setFetchStage('idle');
      }, 1000);
      
      const sources = data.extraction_sources || {};
      const aiFields = Object.values(sources).filter(s => s === 'ai').length;
      const regexFields = Object.values(sources).filter(s => s === 'regex').length;
      const fieldsFound = [data.make, data.model, data.year, data.mileage, data.vin, data.euro_norm, data.height, data.kw, data.seats, data.fuel_type, data.image_url].filter(Boolean).length;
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

  const hasOverrides = Object.values(valuationOverrides).some(v => v !== undefined);

  // Derived: has enough data to show summary card
  const hasData = !!(watchedValues.brand && watchedValues.model && watchedValues.year);

  const handleEditFromSummary = () => {
    setIsManualFormOpen(true);
  };

  const handleDeleteData = () => {
    form.reset();
    setValuation(null);
    setExtractionSources({});
    setListingImageUrl(null);
    setDataSource(null);
    setIsManualFormOpen(false);
    setValuationOverrides({});
    setLastSavedValuationId(null);
  };

  const handleManualFormSave = () => {
    setIsManualFormOpen(false);
    if (!dataSource) setDataSource('manual');
  };

  // Action buttons (JSX variable, not a component, to preserve Popover state)
  const actionButtons = (
    <div className="flex flex-wrap gap-3 items-center">
      <Popover open={showOverrides} onOpenChange={setShowOverrides}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant={hasOverrides ? "secondary" : "outline"}
            size="default"
            disabled={!valuation}
          >
            <Sparkles className="mr-2 h-4 w-4" />
            Valuer Override
            {hasOverrides && <Badge variant="destructive" className="ml-2 text-[10px] px-1.5 py-0">Active</Badge>}
          </Button>
        </PopoverTrigger>
        {valuation && (
          <PopoverContent className="w-96 p-4" align="start" sideOffset={8}>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Valuer Override
                </h4>
                {hasOverrides && (
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setValuationOverrides({})}>
                    <RotateCcw className="mr-1 h-3 w-3" />
                    Reset
                  </Button>
                )}
              </div>

              {/* Proportional Adjustment Slider */}
              <div className="space-y-2 p-3 rounded-lg border bg-muted/30">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-primary" />
                    Proportional Adjustment
                  </Label>
                  <Badge variant="outline" className="font-mono text-[10px]">
                    {(() => {
                      const reserve = valuationOverrides.reservePrice ?? valuation.recommendedReservePrice;
                      const pct = Math.round((reserve / valuation.recommendedReservePrice) * 100);
                      return `${pct}%`;
                    })()}
                  </Badge>
                </div>
                <Slider
                  value={[Math.round(((valuationOverrides.reservePrice ?? valuation.recommendedReservePrice) / valuation.recommendedReservePrice) * 100)]}
                  onValueChange={(value) => {
                    const ratio = value[0] / 100;
                    setValuationOverrides(prev => ({
                      ...prev,
                      reservePrice: Math.round((valuation.recommendedReservePrice * ratio) / 100) * 100,
                      startingPrice: Math.round((valuation.recommendedStartingPrice * ratio) / 100) * 100,
                      buyNowPrice: Math.round((valuation.recommendedBuyItNowPrice * ratio) / 100) * 100,
                    }));
                  }}
                  min={50}
                  max={150}
                  step={1}
                  className="w-full"
                />
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>−50%</span>
                  <span className="font-medium">Model Output</span>
                  <span>+50%</span>
                </div>
              </div>

              {/* Individual price inputs */}
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Reserve Price (€)</Label>
                  <Input
                    type="number"
                    placeholder={valuation.recommendedReservePrice.toLocaleString()}
                    value={valuationOverrides.reservePrice ?? ''}
                    onChange={(e) => setValuationOverrides(prev => ({
                      ...prev,
                      reservePrice: e.target.value ? Number(e.target.value) : undefined
                    }))}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Starting Price (€)</Label>
                  <Input
                    type="number"
                    placeholder={valuation.recommendedStartingPrice.toLocaleString()}
                    value={valuationOverrides.startingPrice ?? ''}
                    onChange={(e) => setValuationOverrides(prev => ({
                      ...prev,
                      startingPrice: e.target.value ? Number(e.target.value) : undefined
                    }))}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Buy Now / Auction End Price (€)</Label>
                  <Input
                    type="number"
                    placeholder={valuation.recommendedBuyItNowPrice.toLocaleString()}
                    value={valuationOverrides.buyNowPrice ?? ''}
                    onChange={(e) => setValuationOverrides(prev => ({
                      ...prev,
                      buyNowPrice: e.target.value ? Number(e.target.value) : undefined
                    }))}
                    className="h-8 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Confidence (%)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    placeholder={`${(valuation.confidenceScore * 100).toFixed(0)}`}
                    value={valuationOverrides.confidence ?? ''}
                    onChange={(e) => setValuationOverrides(prev => ({
                      ...prev,
                      confidence: e.target.value ? Number(e.target.value) : undefined
                    }))}
                    className="h-8 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Reasoning</Label>
                  <Input
                    placeholder="Notes..."
                    value={valuationOverrides.reasoning ?? ''}
                    onChange={(e) => setValuationOverrides(prev => ({
                      ...prev,
                      reasoning: e.target.value || undefined
                    }))}
                    className="h-8 text-sm"
                  />
                </div>
              </div>

              <p className="text-[10px] text-muted-foreground italic">
                💡 Buy Now = Auction End Price. Overrides reflect immediately in the report.
              </p>
            </div>
          </PopoverContent>
        )}
      </Popover>
      <Button 
        type="button"
        variant="outline"
        size="default"
        disabled={isSavingToHistory || !valuation || isSubmitting}
        onClick={() => saveToHistoryOnly(form.getValues())}
      >
        {isSavingToHistory ? (
          <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>
        ) : (
          <><Save className="mr-2 h-4 w-4" />Save Valuation</>
        )}
      </Button>
      <Button 
        type="button"
        size="default"
        disabled={isSubmitting || !valuation || isSavingToHistory}
        onClick={() => form.handleSubmit(onSubmit)()}
      >
        {isSubmitting ? (
          <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Adding...</>
        ) : (
          <><Package className="mr-2 h-4 w-4" />Add to Inventory</>
        )}
      </Button>
    </div>
  );

  // If tab param requests a special view, render that instead
  if (tabParam === 'revalue') {
    return (
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <RefreshCw className="h-8 w-8 text-primary" />
            Revalue
          </h1>
          <p className="text-muted-foreground mt-2">
            Batch recalculate valuations with updated model logic
          </p>
        </div>
        <Suspense fallback={<div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
          <BulkRecalculationPanel />
        </Suspense>
      </div>
    );
  }

  if (tabParam === 'history') {
    return (
      <div className="container mx-auto py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold flex items-center gap-3">
            <History className="h-8 w-8 text-primary" />
            Valuation History
          </h1>
          <p className="text-muted-foreground mt-2">
            View and export all past valuations
          </p>
        </div>
        <Suspense fallback={<div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
          <ValuationReports />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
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
          <div className="flex items-center gap-3 flex-wrap">
            {/* Fleet Mode Toggle */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border bg-muted/50">
              <Switch
                id="fleet-mode"
                checked={isFleetMode}
                onCheckedChange={(checked) => {
                  setIsFleetMode(checked);
                  if (!checked) setSelectedFleetBusIds([]);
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
              <>
                {/* Fetch from URL */}
                <Dialog open={fetchDialogOpen} onOpenChange={setFetchDialogOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="gap-2" data-testid="open-fetch-dialog">
                      <LinkIcon className="w-4 h-4" />
                      {t('valuation.fetchUrl', 'Fetch from URL')}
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
                      <FetchProgressTracker stage={fetchStage} startTime={fetchStartTime} error={fetchError} />
                    </div>
                    <DialogFooter>
                      <Button 
                        variant="outline" 
                        onClick={() => { setFetchDialogOpen(false); setFetchStage('idle'); setFetchError(undefined); }}
                        disabled={isFetching && fetchStage !== 'error'}
                      >
                        {fetchStage === 'error' ? 'Close' : 'Cancel'}
                      </Button>
                      <Button 
                        onClick={handleFetchFromUrl} 
                        disabled={isFetching || !fetchUrl.trim() || fetchStage === 'complete'}
                        data-testid="fetch-data-btn"
                      >
                        {isFetching ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" />Fetching...</>) : fetchStage === 'error' ? "Retry" : "Fetch Data"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                {/* Bulk Valuation - next to Fetch from URL */}
                <Button variant="outline" className="gap-2" onClick={() => navigate("/bulk-valuation")}>
                  <Layers className="w-4 h-4" />
                  {t('valuation.bulkValuation', 'Bulk Valuation')}
                </Button>
              </>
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
        <div className="space-y-6">
          {/* Summary Card: shown when data exists and form is closed */}
          {hasData && !isManualFormOpen && (
            <div className="max-w-2xl mx-auto space-y-4">
              <BusDetailsSummaryCard
                values={watchedValues}
                imageUrl={listingImageUrl}
                dataSource={dataSource}
                onEdit={handleEditFromSummary}
                onDelete={handleDeleteData}
                extractionSources={extractionSources as Record<string, string>}
              />

              {/* Listing Photo (compact icon) */}
              <ValuationImageUpload
                imageUrl={listingImageUrl}
                onImageChange={setListingImageUrl}
                bucket="valuation-images"
                compact
              />

              {/* Value Now + Actions */}
              <div className="space-y-3">
                <Button 
                  type="button"
                  variant="default"
                  size="lg"
                  className="w-full"
                  disabled={isCalculating}
                  onClick={() => calculateValuation(form.getValues())}
                >
                  {isCalculating ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Calculating...</>
                  ) : (
                    <><Calculator className="mr-2 h-4 w-4" />Value Now</>
                  )}
                </Button>
                <div className="grid grid-cols-2 gap-3">
                  <Button type="button" variant="outline" size="default" disabled={isSavingToHistory || !valuation || isSubmitting}
                    onClick={() => saveToHistoryOnly(form.getValues())}>
                    {isSavingToHistory ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>) : (<><Save className="mr-2 h-4 w-4" />Save Valuation</>)}
                  </Button>
                  <Button type="button" size="default" disabled={isSubmitting || !valuation || isSavingToHistory}
                    onClick={() => form.handleSubmit(onSubmit)()}>
                    {isSubmitting ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Adding...</>) : (<><Package className="mr-2 h-4 w-4" />Add to Inventory</>)}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Entry options: shown when no data and form is closed */}
          {!hasData && !isManualFormOpen && (
            <div className="max-w-2xl mx-auto">
              <Card>
                <CardContent className="p-8 text-center space-y-6">
                  <div>
                    <Bus className="w-12 h-12 mx-auto text-muted-foreground/40 mb-3" />
                    <h3 className="text-lg font-semibold">{t('valuation.howToAdd', 'How would you like to add bus details?')}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {t('valuation.howToAddDesc', 'Fetch from a listing URL for the fastest experience, or enter details manually.')}
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Button
                      variant="outline"
                      className="h-auto py-4 flex flex-col items-center gap-2"
                      onClick={() => setFetchDialogOpen(true)}
                    >
                      <LinkIcon className="w-6 h-6 text-primary" />
                      <span className="font-medium">{t('valuation.fetchUrl', 'Fetch from URL')}</span>
                      <span className="text-[10px] text-muted-foreground">{t('valuation.autoExtract', 'Auto-extract details')}</span>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-auto py-4 flex flex-col items-center gap-2"
                      onClick={() => navigate("/bulk-valuation")}
                    >
                      <Layers className="w-6 h-6 text-primary" />
                      <span className="font-medium">{t('valuation.bulkValuation', 'Bulk Valuation')}</span>
                      <span className="text-[10px] text-muted-foreground">{t('valuation.multipleVehicles', 'Multiple vehicles')}</span>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-auto py-4 flex flex-col items-center gap-2"
                      onClick={() => { setIsManualFormOpen(true); setDataSource('manual'); }}
                    >
                      <PenLine className="w-6 h-6 text-primary" />
                      <span className="font-medium">{t('valuation.manualEntry', 'Manually Enter')}</span>
                      <span className="text-[10px] text-muted-foreground">{t('valuation.typeAllDetails', 'Type all details')}</span>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Manual Form: shown when explicitly opened */}
          {isManualFormOpen && (
            <div className="max-w-2xl mx-auto">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>{hasData ? 'Edit Bus Details' : 'Enter Bus Details'}</CardTitle>
                      <CardDescription>
                        {hasData ? 'Update the details below and save' : 'Fill in the details to get an accurate valuation'}
                      </CardDescription>
                    </div>
                    {hasData && (
                      <Button variant="ghost" size="sm" onClick={handleManualFormSave}>
                        Done
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <TooltipProvider>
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

                      {/* Section 1: Identification */}
                      <div className="space-y-4">
                        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">1</span>
                          Identification
                        </h3>
                        <FormField control={form.control} name="vin" render={({ field }) => (
                          <FormItem>
                            <FormLabel className="flex items-center">
                              VIN (Vehicle Identification Number)
                              <ExtractionSourceBadge source={extractionSources.vin} fieldName="VIN" />
                            </FormLabel>
                            <FormControl><Input placeholder="e.g., WDB9066331S123456" {...field} /></FormControl>
                            <FormDescription>Used to check auction history for this vehicle</FormDescription>
                            <FormMessage />
                          </FormItem>
                        )} />

                        <div className="grid grid-cols-2 gap-4">
                          <FormField control={form.control} name="brand" render={({ field }) => (
                            <FormItem className="relative">
                              <FormLabel className="flex items-center">
                                Brand
                                <ExtractionSourceBadge source={extractionSources.make} fieldName="Brand" />
                              </FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Input 
                                    placeholder="e.g., Mercedes-Benz" 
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
                                    onBlur={() => setTimeout(() => setShowBrandSuggestions(false), 150)}
                                  />
                                  {showBrandSuggestions && brandSuggestions.length > 0 && (
                                    <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-auto">
                                      {brandSuggestions.map((brand) => (
                                        <div key={brand} className="px-3 py-2 cursor-pointer hover:bg-accent hover:text-accent-foreground text-sm"
                                          onClick={() => { field.onChange(brand); setShowBrandSuggestions(false); }}>
                                          {brand}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </FormControl>
                              <FormDescription className="text-xs">Type to search or enter custom brand</FormDescription>
                              <FormMessage />
                            </FormItem>
                          )} />

                          <FormField control={form.control} name="model" render={({ field }) => (
                            <FormItem className="relative">
                              <FormLabel className="flex items-center">
                                Model
                                <ExtractionSourceBadge source={extractionSources.model} fieldName="Model" />
                              </FormLabel>
                              <FormControl>
                                <div className="relative">
                                  <Input 
                                    placeholder="e.g., Tourismo" 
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
                                    onBlur={() => setTimeout(() => setShowModelSuggestions(false), 150)}
                                  />
                                  {showModelSuggestions && modelSuggestions.length > 0 && (
                                    <div className="absolute z-50 w-full mt-1 bg-popover border border-border rounded-md shadow-lg max-h-48 overflow-auto">
                                      {modelSuggestions.map((model) => (
                                        <div key={model} className="px-3 py-2 cursor-pointer hover:bg-accent hover:text-accent-foreground text-sm"
                                          onClick={() => { field.onChange(model); setShowModelSuggestions(false); }}>
                                          {model}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              </FormControl>
                              <FormDescription className="text-xs">Type to search or enter custom model</FormDescription>
                              <FormMessage />
                            </FormItem>
                          )} />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <FormField control={form.control} name="year" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center">Year<ExtractionSourceBadge source={extractionSources.year} fieldName="Year" /></FormLabel>
                              <FormControl><Input type="number" {...field} /></FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="mileage" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center">Mileage (km)<ExtractionSourceBadge source={extractionSources.mileage} fieldName="Mileage" /></FormLabel>
                              <FormControl><Input type="number" placeholder="e.g., 350000" {...field} /></FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                        </div>
                      </div>

                      {/* Section 2: Condition & Specs */}
                      <div className="space-y-4">
                        <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">2</span>
                          Condition & Specs
                        </h3>
                        <div className="grid grid-cols-2 gap-4">
                          <FormField control={form.control} name="euroNorm" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center">Euro Standard<ExtractionSourceBadge source={extractionSources.euro_norm} fieldName="Euro Standard" /></FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl><SelectTrigger><SelectValue placeholder="Select standard" /></SelectTrigger></FormControl>
                                <SelectContent>{EURO_NORMS.map((norm) => (<SelectItem key={norm} value={norm}>{norm}</SelectItem>))}</SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="height" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center">Height (m)<ExtractionSourceBadge source={extractionSources.height} fieldName="Height" /></FormLabel>
                              <FormControl><Input type="number" step="0.1" placeholder="e.g., 3.5" {...field} /></FormControl>
                              <FormDescription>Luxury coaches &gt; 3.4m</FormDescription>
                              <FormMessage />
                            </FormItem>
                          )} />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <FormField control={form.control} name="kw" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center">Power (kW)<ExtractionSourceBadge source={extractionSources.kw} fieldName="Power" /></FormLabel>
                              <FormControl><Input type="number" placeholder="e.g., 300" {...field} /></FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="seats" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center">Seats<ExtractionSourceBadge source={extractionSources.seats} fieldName="Seats" /></FormLabel>
                              <FormControl><Input type="number" placeholder="e.g., 55" {...field} /></FormControl>
                              <FormMessage />
                            </FormItem>
                          )} />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <FormField control={form.control} name="fuelType" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center">Fuel Type<ExtractionSourceBadge source={extractionSources.fuel_type} fieldName="Fuel Type" /></FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl><SelectTrigger><SelectValue placeholder="Select fuel type" /></SelectTrigger></FormControl>
                                <SelectContent>
                                  <SelectItem value="diesel">Diesel</SelectItem>
                                  <SelectItem value="electric">Electric</SelectItem>
                                  <SelectItem value="hybrid">Hybrid</SelectItem>
                                  <SelectItem value="cng">CNG</SelectItem>
                                  <SelectItem value="lng">LNG</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )} />
                          <FormField control={form.control} name="transmission" render={({ field }) => (
                            <FormItem>
                              <FormLabel className="flex items-center">Transmission<ExtractionSourceBadge source={extractionSources.transmission} fieldName="Transmission" /></FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                                <SelectContent>
                                  <SelectItem value="automatic">Automatic</SelectItem>
                                  <SelectItem value="manual">Manual</SelectItem>
                                  <SelectItem value="semi-automatic">Semi-Automatic</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )} />
                        </div>
                      </div>

                      {/* Section 3: Advanced (Collapsible) */}
                      <Collapsible>
                        <CollapsibleTrigger asChild>
                          <button type="button" className="flex items-center gap-2 text-sm font-semibold text-foreground w-full group">
                            <span className="w-5 h-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-xs font-bold">3</span>
                            Advanced Options & Features
                            <ChevronDown className="w-4 h-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
                          </button>
                        </CollapsibleTrigger>
                        <CollapsibleContent className="space-y-4 pt-3">
                          <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="conditionRating" render={({ field }) => (
                              <FormItem>
                                <FormLabel className="flex items-center">Condition Rating (1-10)<ExtractionSourceBadge source={extractionSources.condition_rating} fieldName="Condition Rating" /></FormLabel>
                                <FormControl><Input type="number" min={1} max={10} {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                            <FormField control={form.control} name="serviceHistoryType" render={({ field }) => (
                              <FormItem>
                                <FormLabel className="flex items-center">Service History<ExtractionSourceBadge source={extractionSources.service_history_type} fieldName="Service History" /></FormLabel>
                                <Select onValueChange={field.onChange} defaultValue={field.value}>
                                  <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                                  <SelectContent>
                                    <SelectItem value="full">Full</SelectItem>
                                    <SelectItem value="partial">Partial</SelectItem>
                                    <SelectItem value="none">None</SelectItem>
                                  </SelectContent>
                                </Select>
                                <FormMessage />
                              </FormItem>
                            )} />
                          </div>

                          <div className="grid grid-cols-3 gap-4">
                            <FormField control={form.control} name="standingPlaces" render={({ field }) => (
                              <FormItem>
                                <FormLabel>Standing Places</FormLabel>
                                <FormControl><Input type="number" placeholder="e.g., 30" {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                            <FormField control={form.control} name="length" render={({ field }) => (
                              <FormItem>
                                <FormLabel>Length (m)</FormLabel>
                                <FormControl><Input type="number" step="0.1" placeholder="e.g., 12.0" {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                            <FormField control={form.control} name="doorCount" render={({ field }) => (
                              <FormItem>
                                <FormLabel>Doors</FormLabel>
                                <FormControl><Input type="number" placeholder="e.g., 2" {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <FormField control={form.control} name="previousOwners" render={({ field }) => (
                              <FormItem>
                                <FormLabel>Previous Owners</FormLabel>
                                <FormControl><Input type="number" placeholder="e.g., 2" {...field} /></FormControl>
                                <FormMessage />
                              </FormItem>
                            )} />
                            <FormField control={form.control} name="accidentHistory" render={({ field }) => (
                              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                                <div className="space-y-0.5">
                                  <FormLabel>Accident History</FormLabel>
                                  <FormDescription className="text-xs">Known prior accidents</FormDescription>
                                </div>
                                <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                              </FormItem>
                            )} />
                          </div>

                          {/* Comfort Features */}
                          <div className="space-y-3">
                            <Label className="text-sm font-medium">Comfort & Features</Label>
                            <div className="grid grid-cols-2 gap-3">
                              {[
                                { name: "wifi" as const, label: "WiFi" },
                                { name: "toilet" as const, label: "Toilet" },
                                { name: "acPassengers" as const, label: "Passenger A/C" },
                                { name: "wheelchairRamp" as const, label: "Wheelchair Ramp" },
                                { name: "usbCharging" as const, label: "USB Charging" },
                                { name: "luggageCompartment" as const, label: "Luggage Compartment" },
                              ].map(({ name, label }) => (
                                <FormField key={name} control={form.control} name={name} render={({ field }) => (
                                  <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                                    <FormControl>
                                      <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                                    </FormControl>
                                    <FormLabel className="text-sm font-normal cursor-pointer">{label}</FormLabel>
                                  </FormItem>
                                )} />
                              ))}
                            </div>
                          </div>

                          <FormField control={form.control} name="scrapFlg" render={({ field }) => (
                            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                              <div className="space-y-0.5">
                                <FormLabel className="text-base">Scrap / Blocked Asset</FormLabel>
                                <FormDescription>Mark if this vehicle is for scrap or is blocked</FormDescription>
                              </div>
                              <FormControl><Switch checked={field.value} onCheckedChange={field.onChange} /></FormControl>
                            </FormItem>
                          )} />

                          {/* Seller Urgency */}
                          <div className="rounded-lg border p-4 space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="space-y-0.5">
                                <Label className="text-base font-medium flex items-center gap-2">
                                  <Users className="w-4 h-4 text-primary" />
                                  Seller Urgency
                                </Label>
                                <p className="text-xs text-muted-foreground">Higher urgency reduces reserve price to accelerate sale</p>
                              </div>
                              <Badge variant={sellerUrgency >= 8 ? 'destructive' : sellerUrgency >= 5 ? 'secondary' : 'outline'} className="font-mono">
                                {sellerUrgency}/10
                              </Badge>
                            </div>
                            <Slider value={[sellerUrgency]} onValueChange={(v) => setSellerUrgency(v[0])} min={1} max={10} step={1} className="w-full" />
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
                          compact
                          showPreview
                        />
                      </div>

                      {/* Action Buttons */}
                      <div className="space-y-3 pt-2">
                        {hasData && dataSource && (
                          <Button
                            type="button"
                            variant="secondary"
                            size="lg"
                            className="w-full"
                            onClick={handleManualFormSave}
                          >
                            <Save className="mr-2 h-4 w-4" />
                            Save Changes & Return to Summary
                          </Button>
                        )}
                        <Button 
                          type="button"
                          variant="default"
                          size="lg"
                          className="w-full"
                          disabled={isCalculating || !watchedValues.brand || !watchedValues.model}
                          onClick={() => { calculateValuation(form.getValues()); if (!dataSource) setDataSource('manual'); }}
                        >
                          {isCalculating ? (
                            <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Calculating...</>
                          ) : (
                            <><Calculator className="mr-2 h-4 w-4" />Value Now</>
                          )}
                        </Button>
                        <Separator className="my-2" />
                        <div className="grid grid-cols-2 gap-3">
                          <Button type="button" variant="outline" size="default" disabled={isSavingToHistory || !valuation || isSubmitting}
                            onClick={() => saveToHistoryOnly(form.getValues())}>
                            {isSavingToHistory ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>) : (<><Save className="mr-2 h-4 w-4" />Save Valuation</>)}
                          </Button>
                          <Button type="submit" size="default" disabled={isSubmitting || !valuation || isSavingToHistory}>
                            {isSubmitting ? (<><Loader2 className="mr-2 h-4 w-4 animate-spin" />Adding...</>) : (<><Package className="mr-2 h-4 w-4" />Add to Inventory</>)}
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground text-center">
                          <span className="font-medium">Value Now</span> updates the valuation card. <span className="font-medium">Save</span> stores to history. <span className="font-medium">Add to Inventory</span> creates a bus record.
                        </p>
                      </div>
                    </form>
                  </Form>
                  </TooltipProvider>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Full Valuation Report - Below the form/summary grid */}
          {valuation && (
            <div ref={valuationRef} className="space-y-4">
              {/* Action buttons above */}
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <BarChart3Icon className="w-5 h-5 text-primary" />
                  Full Valuation Report
                </h2>
                {actionButtons}
              </div>

              <ValuationResultView
                result={valuation}
                onReset={() => setValuation(null)}
                busData={{
                  make: watchedValues.brand,
                  model: watchedValues.model,
                  year: watchedValues.year,
                  mileage: watchedValues.mileage || 0,
                  euroNorm: watchedValues.euroNorm,
                  conditionRating: watchedValues.conditionRating,
                  serviceHistoryType: watchedValues.serviceHistoryType,
                  height: watchedValues.height,
                  kw: watchedValues.kw,
                  scrapFlg: watchedValues.scrapFlg,
                  brand: watchedValues.brand,
                }}
                overrides={hasOverrides ? valuationOverrides : undefined}
                onResetOverrides={() => setValuationOverrides({})}
                onSelectStrategy={(strategyId) => {
                  const strategies = (valuation as any)?.strategies as Array<{ id: string; reservePrice: number; startingPrice: number; buyNowPrice: number; confidence: number; reasoning: string }> | undefined;
                  if (!strategies) return;
                  const selected = strategies.find(s => s.id === strategyId);
                  if (!selected || selected.reservePrice <= 0) return;
                  setValuationOverrides({
                    reservePrice: selected.reservePrice,
                    startingPrice: selected.startingPrice,
                    buyNowPrice: selected.buyNowPrice,
                    confidence: Math.round(selected.confidence * 100),
                    reasoning: `Valuer Override: ${selected.reasoning}`,
                  });
                }}
              />

              {/* Action buttons below (without override popover to avoid duplicate) */}
              <div className="flex justify-center gap-3">
                <Button 
                  type="button"
                  variant="outline"
                  size="default"
                  disabled={isSavingToHistory || !valuation || isSubmitting}
                  onClick={() => saveToHistoryOnly(form.getValues())}
                >
                  {isSavingToHistory ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</>
                  ) : (
                    <><Save className="mr-2 h-4 w-4" />Save Valuation</>
                  )}
                </Button>
                <Button 
                  type="button"
                  size="default"
                  disabled={isSubmitting || !valuation || isSavingToHistory}
                  onClick={() => form.handleSubmit(onSubmit)()}
                >
                  {isSubmitting ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Adding...</>
                  ) : (
                    <><Package className="mr-2 h-4 w-4" />Add to Inventory</>
                  )}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Small icon component to avoid adding another import
function BarChart3Icon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 3v18h18" /><path d="M18 17V9" /><path d="M13 17V5" /><path d="M8 17v-3" />
    </svg>
  );
}

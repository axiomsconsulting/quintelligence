import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  calculateReservePrice, 
  type BusData, 
  type SellerPersona, 
  type BuyerPersona,
  type ValuationResult 
} from "@/lib/valuation-engine";
import { toast } from "sonner";
import { 
  ArrowRight, 
  ArrowLeft,
  TrendingUp, 
  TrendingDown, 
  Minus, 
  CheckCircle,
  AlertCircle,
  Loader2,
  Link as LinkIcon,
  Bus,
  Users,
  Target,
  Sparkles
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const valuationSchema = z.object({
  // Bus Data
  make: z.string().min(1, "Make is required"),
  model: z.string().min(1, "Model is required"),
  year: z.coerce.number().min(1990).max(new Date().getFullYear() + 1),
  mileage: z.coerce.number().min(0),
  vin: z.string().optional(),
  serviceHistoryType: z.enum(["full", "partial", "in-house", "missing"]),
  conditionRating: z.coerce.number().min(1).max(10),
  
  // Seller
  sellerOrgName: z.string().min(1, "Organization name is required"),
  urgencyScore: z.coerce.number().min(1).max(10),
  bookValue: z.coerce.number().min(0),
  storageCostPerDay: z.coerce.number().min(0),
  
  // Buyer
  targetMarket: z.enum(["local-eu", "export-africa", "export-asia"]),
  maxBudget: z.coerce.number().min(0),
});

type ValuationFormData = z.infer<typeof valuationSchema>;

const SHIPPING_COSTS: Record<string, number> = {
  "local-eu": 2500,
  "export-africa": 8500,
  "export-asia": 12000,
};

const TARGET_MARKET_LABELS: Record<string, string> = {
  "local-eu": "Local EU",
  "export-africa": "Export Africa",
  "export-asia": "Export Asia",
};

const MOCK_BUS_DATA = {
  make: "Mercedes-Benz",
  model: "Tourismo 16 RHD",
  year: 2019,
  mileage: 285000,
  vin: "WDB63270313012345",
  serviceHistoryType: "full" as const,
  conditionRating: 8,
};

export default function NewValuation() {
  const [currentStep, setCurrentStep] = useState(1);
  const [result, setResult] = useState<ValuationResult | null>(null);
  const [fetchDialogOpen, setFetchDialogOpen] = useState(false);
  const [fetchUrl, setFetchUrl] = useState("");
  const [isFetching, setIsFetching] = useState(false);
  const queryClient = useQueryClient();

  const { register, handleSubmit, formState: { errors }, reset, setValue, watch, trigger } = useForm<ValuationFormData>({
    resolver: zodResolver(valuationSchema),
    defaultValues: {
      year: new Date().getFullYear() - 5,
      mileage: 200000,
      serviceHistoryType: "partial",
      conditionRating: 7,
      urgencyScore: 5,
      bookValue: 75000,
      storageCostPerDay: 15,
      targetMarket: "local-eu",
      maxBudget: 100000,
      sellerOrgName: "",
    },
  });

  const watchedValues = watch();
  const shippingCost = SHIPPING_COSTS[watchedValues.targetMarket] || 0;

  const mutation = useMutation({
    mutationFn: async (data: ValuationFormData) => {
      // Map service history type for database
      const dbServiceHistoryType = data.serviceHistoryType === "in-house" || data.serviceHistoryType === "missing" 
        ? "none" 
        : data.serviceHistoryType === "full" ? "full" : "partial";

      // Create bus record
      const { data: bus, error: busError } = await supabase
        .from("buses")
        .insert({
          make: data.make,
          model: data.model,
          year: data.year,
          mileage: data.mileage,
          vin: data.vin || null,
          service_history_type: dbServiceHistoryType,
          condition_rating: data.conditionRating,
          status: "valued",
        })
        .select()
        .single();

      if (busError) throw busError;

      // Create seller profile
      const { data: seller, error: sellerError } = await supabase
        .from("seller_profiles")
        .insert({
          org_name: data.sellerOrgName,
          urgency_score: data.urgencyScore,
          storage_cost_per_day: data.storageCostPerDay,
        })
        .select()
        .single();

      if (sellerError) throw sellerError;

      // Create buyer persona
      const { data: buyer, error: buyerError } = await supabase
        .from("buyer_personas")
        .insert({
          region: TARGET_MARKET_LABELS[data.targetMarket],
          max_budget: data.maxBudget,
          shipping_sensitivity: data.targetMarket === "local-eu" ? "low" : data.targetMarket === "export-africa" ? "medium" : "high",
        })
        .select()
        .single();

      if (buyerError) throw buyerError;

      // Map to engine types
      const engineServiceHistory = data.serviceHistoryType === "full" ? "full" 
        : data.serviceHistoryType === "partial" ? "partial" : "none";

      // Run valuation through the engine
      const busData: BusData = {
        id: bus.id,
        make: data.make,
        model: data.model,
        year: data.year,
        mileage: data.mileage,
        serviceHistoryType: engineServiceHistory,
        conditionRating: data.conditionRating,
      };

      const sellerPersona: SellerPersona = {
        id: seller.id,
        orgName: data.sellerOrgName,
        urgencyScore: data.urgencyScore,
        storageCostPerDay: data.storageCostPerDay,
      };

      const buyerPersona: BuyerPersona = {
        id: buyer.id,
        region: TARGET_MARKET_LABELS[data.targetMarket],
        maxBudget: data.maxBudget,
        shippingSensitivity: data.targetMarket === "local-eu" ? "low" : data.targetMarket === "export-africa" ? "medium" : "high",
      };

      // Call the valuation engine
      const valuation = calculateReservePrice(busData, sellerPersona, buyerPersona);

      // Log the valuation
      const { error: logError } = await supabase
        .from("valuation_logs")
        .insert([{
          bus_id: bus.id,
          seller_profile_id: seller.id,
          buyer_persona_id: buyer.id,
          input_data: JSON.parse(JSON.stringify({ busData, sellerPersona, buyerPersona, shippingCost })),
          output_data: JSON.parse(JSON.stringify(valuation)),
          recommended_price: valuation.recommendedPrice,
          confidence_score: valuation.confidenceScore,
          reasoning: valuation.reasoning,
        }]);

      if (logError) throw logError;

      return valuation;
    },
    onSuccess: (data) => {
      setResult(data);
      setCurrentStep(4); // Move to results step
      queryClient.invalidateQueries({ queryKey: ["buses"] });
      queryClient.invalidateQueries({ queryKey: ["valuation_logs"] });
      toast.success("Valuation completed successfully");
    },
    onError: (error) => {
      toast.error("Valuation failed: " + error.message);
    },
  });

  const onSubmit = (data: ValuationFormData) => {
    setResult(null);
    mutation.mutate(data);
  };

  const handleReset = () => {
    reset();
    setResult(null);
    setCurrentStep(1);
  };

  const handleFetchFromUrl = async () => {
    if (!fetchUrl.trim()) {
      toast.error("Please enter a URL");
      return;
    }
    
    setIsFetching(true);
    
    // Simulate API fetch with mock data
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    // Auto-fill with mock data
    setValue("make", MOCK_BUS_DATA.make);
    setValue("model", MOCK_BUS_DATA.model);
    setValue("year", MOCK_BUS_DATA.year);
    setValue("mileage", MOCK_BUS_DATA.mileage);
    setValue("vin", MOCK_BUS_DATA.vin);
    setValue("serviceHistoryType", MOCK_BUS_DATA.serviceHistoryType);
    setValue("conditionRating", MOCK_BUS_DATA.conditionRating);
    
    setIsFetching(false);
    setFetchDialogOpen(false);
    setFetchUrl("");
    toast.success("Bus data fetched successfully from listing");
  };

  const nextStep = async () => {
    let fieldsToValidate: (keyof ValuationFormData)[] = [];
    
    if (currentStep === 1) {
      fieldsToValidate = ["make", "model", "year", "mileage", "serviceHistoryType", "conditionRating"];
    } else if (currentStep === 2) {
      fieldsToValidate = ["sellerOrgName", "urgencyScore", "bookValue", "storageCostPerDay", "targetMarket", "maxBudget"];
    }
    
    const isValid = await trigger(fieldsToValidate);
    if (isValid) {
      setCurrentStep(prev => Math.min(prev + 1, 3));
    }
  };

  const prevStep = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const steps = [
    { number: 1, title: "Asset Data", icon: Bus },
    { number: 2, title: "Strategy Context", icon: Target },
    { number: 3, title: "Review & Submit", icon: Sparkles },
  ];

  return (
    <div className="animate-fade-in max-w-5xl">
      <header className="page-header">
        <h1 className="page-title">New Valuation</h1>
        <p className="page-description">
          Complete the workflow to generate a reserve price recommendation
        </p>
      </header>

      {/* Step Indicator */}
      <div className="flex items-center justify-between mb-8 px-4">
        {steps.map((step, index) => (
          <div key={step.number} className="flex items-center">
            <div className={`flex items-center gap-3 ${currentStep >= step.number ? 'text-primary' : 'text-muted-foreground'}`}>
              <div className={`
                w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm
                transition-all duration-300
                ${currentStep > step.number ? 'bg-primary text-primary-foreground' : 
                  currentStep === step.number ? 'bg-primary/10 border-2 border-primary text-primary' : 
                  'bg-muted text-muted-foreground'}
              `}>
                {currentStep > step.number ? (
                  <CheckCircle className="w-5 h-5" />
                ) : (
                  <step.icon className="w-5 h-5" />
                )}
              </div>
              <span className="font-medium hidden sm:inline">{step.title}</span>
            </div>
            {index < steps.length - 1 && (
              <div className={`w-16 md:w-24 h-0.5 mx-4 transition-colors duration-300 ${
                currentStep > step.number ? 'bg-primary' : 'bg-border'
              }`} />
            )}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Step 1: Asset Data */}
        {currentStep === 1 && (
          <div className="stat-card animate-slide-up">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Bus className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Asset Data</h2>
              </div>
              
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
                      Paste a URL from Mobile.de, AutoScout24, or similar platforms to auto-fill the form.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="listing-url">Listing URL</Label>
                      <Input
                        id="listing-url"
                        placeholder="https://www.mobile.de/bus/..."
                        value={fetchUrl}
                        onChange={(e) => setFetchUrl(e.target.value)}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Supported: Mobile.de, AutoScout24, BusStore.com
                    </p>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setFetchDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleFetchFromUrl} disabled={isFetching}>
                      {isFetching ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Fetching...
                        </>
                      ) : (
                        "Fetch Data"
                      )}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label htmlFor="make">Make *</Label>
                <Input {...register("make")} id="make" placeholder="e.g., Mercedes-Benz" />
                {errors.make && <p className="text-destructive text-sm">{errors.make.message}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="model">Model *</Label>
                <Input {...register("model")} id="model" placeholder="e.g., Tourismo" />
                {errors.model && <p className="text-destructive text-sm">{errors.model.message}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="year">Year *</Label>
                <Input {...register("year")} id="year" type="number" />
                {errors.year && <p className="text-destructive text-sm">{errors.year.message}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="mileage">Mileage (km) *</Label>
                <Input {...register("mileage")} id="mileage" type="number" />
                {errors.mileage && <p className="text-destructive text-sm">{errors.mileage.message}</p>}
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="vin">VIN (Optional)</Label>
                <Input {...register("vin")} id="vin" placeholder="Vehicle Identification Number" />
              </div>
              
              <div className="space-y-2">
                <Label>Service History *</Label>
                <Select 
                  value={watchedValues.serviceHistoryType} 
                  onValueChange={(value) => setValue("serviceHistoryType", value as any)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select service history" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="full">Full Dealer History</SelectItem>
                    <SelectItem value="partial">Partial Documentation</SelectItem>
                    <SelectItem value="in-house">In-House Records Only</SelectItem>
                    <SelectItem value="missing">Missing / Unknown</SelectItem>
                  </SelectContent>
                </Select>
                {errors.serviceHistoryType && <p className="text-destructive text-sm">{errors.serviceHistoryType.message}</p>}
              </div>
              
              <div className="md:col-span-2 space-y-4">
                <div className="flex justify-between items-center">
                  <Label>Condition Rating *</Label>
                  <span className="text-sm font-mono font-medium bg-primary/10 text-primary px-2 py-1 rounded">
                    {watchedValues.conditionRating}/10
                  </span>
                </div>
                <Slider
                  value={[watchedValues.conditionRating]}
                  onValueChange={(value) => setValue("conditionRating", value[0])}
                  min={1}
                  max={10}
                  step={1}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Poor</span>
                  <span>Fair</span>
                  <span>Good</span>
                  <span>Excellent</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Strategy Context */}
        {currentStep === 2 && (
          <div className="space-y-6 animate-slide-up">
            {/* Seller Intent Card */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-warning/10">
                  <Users className="w-5 h-5 text-warning" />
                </div>
                <h2 className="text-lg font-semibold">Seller Intent</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label htmlFor="sellerOrgName">Organization Name *</Label>
                  <Input {...register("sellerOrgName")} id="sellerOrgName" placeholder="e.g., TransCo Fleet Ltd" />
                  {errors.sellerOrgName && <p className="text-destructive text-sm">{errors.sellerOrgName.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bookValue">Book Value (€) *</Label>
                  <Input {...register("bookValue")} id="bookValue" type="number" />
                  {errors.bookValue && <p className="text-destructive text-sm">{errors.bookValue.message}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="storageCostPerDay">Storage Cost / Day (€)</Label>
                  <Input {...register("storageCostPerDay")} id="storageCostPerDay" type="number" />
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <Label>Sale Urgency</Label>
                    <span className={`text-sm font-mono font-medium px-2 py-1 rounded ${
                      watchedValues.urgencyScore >= 7 ? 'bg-destructive/10 text-destructive' :
                      watchedValues.urgencyScore >= 4 ? 'bg-warning/10 text-warning' :
                      'bg-success/10 text-success'
                    }`}>
                      {watchedValues.urgencyScore}/10
                    </span>
                  </div>
                  <Slider
                    value={[watchedValues.urgencyScore]}
                    onValueChange={(value) => setValue("urgencyScore", value[0])}
                    min={1}
                    max={10}
                    step={1}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>No Rush</span>
                    <span>Moderate</span>
                    <span>Urgent</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Buyer Target Card */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Target className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Buyer Target</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <Label>Target Market *</Label>
                  <Select 
                    value={watchedValues.targetMarket} 
                    onValueChange={(value) => setValue("targetMarket", value as any)}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select target market" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="local-eu">Local EU Market</SelectItem>
                      <SelectItem value="export-africa">Export - Africa</SelectItem>
                      <SelectItem value="export-asia">Export - Asia</SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Est. shipping cost: <span className="font-mono font-medium">€{shippingCost.toLocaleString()}</span>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maxBudget">Max Buyer Budget (€) *</Label>
                  <Input {...register("maxBudget")} id="maxBudget" type="number" />
                  {errors.maxBudget && <p className="text-destructive text-sm">{errors.maxBudget.message}</p>}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Review */}
        {currentStep === 3 && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-slide-up">
            <div className="stat-card">
              <h3 className="text-lg font-semibold mb-4">Review Summary</h3>
              
              <div className="space-y-4">
                <div className="p-4 rounded-lg bg-muted/50">
                  <h4 className="text-sm font-medium text-muted-foreground mb-2">Asset</h4>
                  <p className="font-semibold">{watchedValues.year} {watchedValues.make} {watchedValues.model}</p>
                  <p className="text-sm text-muted-foreground">{watchedValues.mileage?.toLocaleString()} km • Condition: {watchedValues.conditionRating}/10</p>
                  {watchedValues.vin && <p className="text-xs font-mono text-muted-foreground mt-1">VIN: {watchedValues.vin}</p>}
                </div>

                <div className="p-4 rounded-lg bg-muted/50">
                  <h4 className="text-sm font-medium text-muted-foreground mb-2">Seller</h4>
                  <p className="font-semibold">{watchedValues.sellerOrgName || "Not specified"}</p>
                  <div className="flex gap-4 text-sm text-muted-foreground mt-1">
                    <span>Urgency: {watchedValues.urgencyScore}/10</span>
                    <span>Book Value: €{watchedValues.bookValue?.toLocaleString()}</span>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-muted/50">
                  <h4 className="text-sm font-medium text-muted-foreground mb-2">Target Buyer</h4>
                  <p className="font-semibold">{TARGET_MARKET_LABELS[watchedValues.targetMarket]}</p>
                  <div className="flex gap-4 text-sm text-muted-foreground mt-1">
                    <span>Budget: €{watchedValues.maxBudget?.toLocaleString()}</span>
                    <span>Shipping: €{shippingCost.toLocaleString()}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="stat-card flex flex-col items-center justify-center text-center p-8">
              <Sparkles className="w-12 h-12 text-primary mb-4" />
              <h3 className="text-lg font-semibold mb-2">Ready to Generate</h3>
              <p className="text-muted-foreground mb-6 max-w-xs">
                Click the button below to run the valuation engine and get your reserve price recommendation.
              </p>
              <Button type="submit" size="lg" disabled={mutation.isPending} className="gap-2">
                {mutation.isPending ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Calculating...
                  </>
                ) : (
                  <>
                    Generate Valuation
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </Button>
            </div>
          </div>
        )}

        {/* Step 4: Results */}
        {currentStep === 4 && result && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-scale-in">
            {/* Price Result */}
            <div className="stat-card">
              <div className="text-center p-6 rounded-xl bg-primary/5 border border-primary/20 mb-6">
                <p className="stat-label mb-2">Recommended Reserve Price</p>
                <p className="text-5xl font-bold font-mono text-primary">
                  €{result.recommendedPrice.toLocaleString()}
                </p>
                <p className="text-sm text-muted-foreground mt-3">
                  Range: €{result.priceRange.low.toLocaleString()} - €{result.priceRange.high.toLocaleString()}
                </p>
              </div>

              {/* Confidence */}
              <div className="mb-6">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-muted-foreground">Confidence Score</span>
                  <span className="font-medium font-mono">{(result.confidenceScore * 100).toFixed(0)}%</span>
                </div>
                <div className="h-3 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-700"
                    style={{ width: `${result.confidenceScore * 100}%` }}
                  />
                </div>
              </div>

              {/* Market Insights */}
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Demand</p>
                  <p className="font-medium capitalize">{result.marketInsights.demandLevel}</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Competition</p>
                  <p className="font-medium capitalize">{result.marketInsights.competitionLevel}</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground">Seasonal</p>
                  <p className="font-medium">{result.marketInsights.seasonalAdjustment}x</p>
                </div>
              </div>
            </div>

            {/* Factors */}
            <div className="stat-card">
              <h3 className="text-lg font-semibold mb-4">Valuation Factors</h3>
              <div className="space-y-3 mb-6">
                {result.factors.map((factor) => (
                  <div key={factor.name} className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                    <div className="flex items-center gap-3">
                      {factor.impact === 'positive' ? (
                        <TrendingUp className="w-4 h-4 text-success" />
                      ) : factor.impact === 'negative' ? (
                        <TrendingDown className="w-4 h-4 text-destructive" />
                      ) : (
                        <Minus className="w-4 h-4 text-muted-foreground" />
                      )}
                      <div>
                        <p className="font-medium text-sm">{factor.name}</p>
                        <p className="text-xs text-muted-foreground">{factor.description}</p>
                      </div>
                    </div>
                    <span className={`text-sm font-mono font-medium ${
                      factor.impact === 'positive' ? 'text-success' :
                      factor.impact === 'negative' ? 'text-destructive' : 'text-muted-foreground'
                    }`}>
                      {(factor.weight * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>

              {/* Reasoning */}
              <div className="p-4 rounded-lg bg-accent/50 border border-accent">
                <p className="text-sm text-accent-foreground">{result.reasoning}</p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        {currentStep < 4 && (
          <div className="flex justify-between mt-8">
            <Button 
              type="button" 
              variant="outline" 
              onClick={currentStep === 1 ? handleReset : prevStep}
              className="gap-2"
            >
              {currentStep === 1 ? "Reset" : (
                <>
                  <ArrowLeft className="w-4 h-4" />
                  Back
                </>
              )}
            </Button>
            
            {currentStep < 3 && (
              <Button type="button" onClick={nextStep} className="gap-2">
                Continue
                <ArrowRight className="w-4 h-4" />
              </Button>
            )}
          </div>
        )}

        {/* Results Actions */}
        {currentStep === 4 && (
          <div className="flex justify-center gap-4 mt-8">
            <Button type="button" variant="outline" onClick={handleReset}>
              Start New Valuation
            </Button>
            <Button type="button" onClick={() => toast.success("Report exported")}>
              Export Report
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}

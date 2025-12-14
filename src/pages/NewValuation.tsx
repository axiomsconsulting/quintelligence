import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  TrendingUp, 
  TrendingDown, 
  Minus, 
  CheckCircle,
  AlertCircle,
  Loader2
} from "lucide-react";

const valuationSchema = z.object({
  // Bus Data
  make: z.string().min(1, "Make is required"),
  model: z.string().min(1, "Model is required"),
  year: z.coerce.number().min(1990).max(new Date().getFullYear() + 1),
  mileage: z.coerce.number().min(0),
  vin: z.string().optional(),
  serviceHistoryType: z.enum(["full", "partial", "none"]),
  conditionRating: z.coerce.number().min(1).max(10),
  
  // Seller
  sellerOrgName: z.string().min(1, "Organization name is required"),
  urgencyScore: z.coerce.number().min(1).max(10),
  storageCostPerDay: z.coerce.number().min(0),
  
  // Buyer
  buyerRegion: z.string().min(1, "Region is required"),
  targetEuroStandard: z.string().optional(),
  maxBudget: z.coerce.number().min(0),
  shippingSensitivity: z.enum(["low", "medium", "high"]),
});

type ValuationFormData = z.infer<typeof valuationSchema>;

export default function NewValuation() {
  const [result, setResult] = useState<ValuationResult | null>(null);
  const queryClient = useQueryClient();

  const { register, handleSubmit, formState: { errors }, reset } = useForm<ValuationFormData>({
    resolver: zodResolver(valuationSchema),
    defaultValues: {
      year: new Date().getFullYear() - 5,
      mileage: 200000,
      serviceHistoryType: "partial",
      conditionRating: 7,
      urgencyScore: 5,
      storageCostPerDay: 15,
      maxBudget: 100000,
      shippingSensitivity: "medium",
    },
  });

  const mutation = useMutation({
    mutationFn: async (data: ValuationFormData) => {
      // Create bus record
      const { data: bus, error: busError } = await supabase
        .from("buses")
        .insert({
          make: data.make,
          model: data.model,
          year: data.year,
          mileage: data.mileage,
          vin: data.vin || null,
          service_history_type: data.serviceHistoryType,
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
          region: data.buyerRegion,
          target_euro_standard: data.targetEuroStandard || null,
          max_budget: data.maxBudget,
          shipping_sensitivity: data.shippingSensitivity,
        })
        .select()
        .single();

      if (buyerError) throw buyerError;

      // Run valuation through the engine
      const busData: BusData = {
        id: bus.id,
        make: data.make,
        model: data.model,
        year: data.year,
        mileage: data.mileage,
        serviceHistoryType: data.serviceHistoryType,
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
        region: data.buyerRegion,
        targetEuroStandard: data.targetEuroStandard,
        maxBudget: data.maxBudget,
        shippingSensitivity: data.shippingSensitivity,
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
          input_data: JSON.parse(JSON.stringify({ busData, sellerPersona, buyerPersona })),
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
  };

  return (
    <div className="animate-fade-in max-w-6xl">
      <header className="page-header">
        <h1 className="page-title">New Valuation</h1>
        <p className="page-description">
          Enter bus details, seller profile, and buyer persona to get a reserve price recommendation
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-2">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Bus Details */}
            <div className="stat-card">
              <h2 className="text-lg font-semibold mb-4">Bus Details</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Make *</label>
                  <input {...register("make")} className="input-field" placeholder="e.g., Mercedes-Benz" />
                  {errors.make && <p className="text-destructive text-sm mt-1">{errors.make.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Model *</label>
                  <input {...register("model")} className="input-field" placeholder="e.g., Tourismo" />
                  {errors.model && <p className="text-destructive text-sm mt-1">{errors.model.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Year *</label>
                  <input {...register("year")} type="number" className="input-field" />
                  {errors.year && <p className="text-destructive text-sm mt-1">{errors.year.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Mileage (km) *</label>
                  <input {...register("mileage")} type="number" className="input-field" />
                  {errors.mileage && <p className="text-destructive text-sm mt-1">{errors.mileage.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">VIN</label>
                  <input {...register("vin")} className="input-field" placeholder="Optional" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Service History *</label>
                  <select {...register("serviceHistoryType")} className="input-field">
                    <option value="full">Full Documentation</option>
                    <option value="partial">Partial Documentation</option>
                    <option value="none">No Documentation</option>
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-2">Condition Rating (1-10) *</label>
                  <input {...register("conditionRating")} type="range" min="1" max="10" className="w-full accent-primary" />
                  {errors.conditionRating && <p className="text-destructive text-sm mt-1">{errors.conditionRating.message}</p>}
                </div>
              </div>
            </div>

            {/* Seller Profile */}
            <div className="stat-card">
              <h2 className="text-lg font-semibold mb-4">Seller Profile</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Organization Name *</label>
                  <input {...register("sellerOrgName")} className="input-field" placeholder="e.g., TransCo Ltd" />
                  {errors.sellerOrgName && <p className="text-destructive text-sm mt-1">{errors.sellerOrgName.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Storage Cost / Day (€)</label>
                  <input {...register("storageCostPerDay")} type="number" className="input-field" />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium mb-2">Urgency Score (1-10) *</label>
                  <input {...register("urgencyScore")} type="range" min="1" max="10" className="w-full accent-primary" />
                </div>
              </div>
            </div>

            {/* Buyer Persona */}
            <div className="stat-card">
              <h2 className="text-lg font-semibold mb-4">Target Buyer Persona</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Region *</label>
                  <input {...register("buyerRegion")} className="input-field" placeholder="e.g., Western Europe" />
                  {errors.buyerRegion && <p className="text-destructive text-sm mt-1">{errors.buyerRegion.message}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Target Euro Standard</label>
                  <input {...register("targetEuroStandard")} className="input-field" placeholder="e.g., Euro 6" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Max Budget (€) *</label>
                  <input {...register("maxBudget")} type="number" className="input-field" />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Shipping Sensitivity *</label>
                  <select {...register("shippingSensitivity")} className="input-field">
                    <option value="low">Low - Will ship anywhere</option>
                    <option value="medium">Medium - Prefer regional</option>
                    <option value="high">High - Local only</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex gap-4">
              <button type="submit" disabled={mutation.isPending} className="btn-primary flex-1">
                {mutation.isPending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    Calculate Valuation
                    <ArrowRight className="w-5 h-5" />
                  </>
                )}
              </button>
              <button type="button" onClick={handleReset} className="btn-secondary">
                Reset
              </button>
            </div>
          </form>
        </div>

        {/* Results Panel */}
        <div className="lg:col-span-1">
          <div className="stat-card sticky top-8">
            <h2 className="text-lg font-semibold mb-4">Valuation Result</h2>
            
            {result ? (
              <div className="space-y-6 animate-scale-in">
                {/* Price */}
                <div className="text-center p-6 rounded-xl bg-primary/10">
                  <p className="stat-label mb-2">Recommended Price</p>
                  <p className="text-4xl font-bold font-mono text-primary">
                    €{result.recommendedPrice.toLocaleString()}
                  </p>
                  <p className="text-sm text-muted-foreground mt-2">
                    Range: €{result.priceRange.low.toLocaleString()} - €{result.priceRange.high.toLocaleString()}
                  </p>
                </div>

                {/* Confidence */}
                <div>
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-muted-foreground">Confidence Score</span>
                    <span className="font-medium">{(result.confidenceScore * 100).toFixed(0)}%</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-primary rounded-full transition-all duration-500"
                      style={{ width: `${result.confidenceScore * 100}%` }}
                    />
                  </div>
                </div>

                {/* Factors */}
                <div>
                  <h3 className="text-sm font-medium mb-3">Valuation Factors</h3>
                  <div className="space-y-2">
                    {result.factors.map((factor) => (
                      <div key={factor.name} className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          {factor.impact === 'positive' ? (
                            <TrendingUp className="w-4 h-4 text-success" />
                          ) : factor.impact === 'negative' ? (
                            <TrendingDown className="w-4 h-4 text-destructive" />
                          ) : (
                            <Minus className="w-4 h-4 text-muted-foreground" />
                          )}
                          <span>{factor.name}</span>
                        </div>
                        <span className={`font-medium ${
                          factor.impact === 'positive' ? 'factor-positive' :
                          factor.impact === 'negative' ? 'factor-negative' : 'factor-neutral'
                        }`}>
                          {(factor.weight * 100).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Reasoning */}
                <div className="p-4 rounded-lg bg-muted/50">
                  <p className="text-sm text-muted-foreground">{result.reasoning}</p>
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>Fill in the form and submit</p>
                <p className="text-sm">to see valuation results</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Batch re-valuation utility
 * Re-runs all historical valuations with the latest calculator formulas
 * and saves the updated prices back to valuation_logs.
 */

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { calculateReservePrice, getOriginalSellingPriceSync, getMakeFallbackPrice } from "./index";
import { runChampionChallengerSync, type ValuationStrategy } from "./champion-challenger";
import { fetchRealComparables } from "./comparables";
import type { BusData, SellerPersona, BuyerPersona, ValuationResult } from "./calculator";

interface RevaluationProgress {
  processed: number;
  total: number;
  errors: number;
  updated: number;
  skipped: number;
}

interface RevaluationResult {
  success: number;
  errors: number;
  skipped: number;
  total: number;
  details: { id: string; oldPrice: number; newPrice: number; change: number }[];
}

/**
 * Convert stored input_data.busData back into a BusData object for the calculator
 */
function reconstructBusData(inputData: Record<string, unknown>): BusData | null {
  const bus = inputData.busData as Record<string, unknown> | undefined;
  if (!bus) return null;

  const make = (bus.make || bus.brand || '') as string;
  const model = (bus.model || '') as string;
  const year = Number(bus.year) || 0;
  const mileage = Number(bus.mileage) || 0;

  if (!make || !model || !year) return null;

  // Look up baseline price
  const cachedPrice = getOriginalSellingPriceSync(make, model, undefined, year);
  const baselinePrice = cachedPrice?.originalPrice || getMakeFallbackPrice(make);

  return {
    make,
    model,
    year,
    mileage,
    vin: (bus.vin as string) || undefined,
    serviceHistoryType: (bus.serviceHistoryType as 'full' | 'partial' | 'none') || 'partial',
    conditionRating: Number(bus.conditionRating) || 7,
    euroNorm: (bus.euroNorm as string) || undefined,
    kw: bus.kw ? Number(bus.kw) : undefined,
    height: bus.height ? Number(bus.height) : undefined,
    scrapFlg: Boolean(bus.scrapFlg),
    toBeScrapped: Boolean(bus.toBeScrapped),
    brand: (bus.brand as string) || undefined,
    seats: bus.seats ? Number(bus.seats) : undefined,
    vehicleCondition: (bus.vehicleCondition as string) || undefined,
    wifi: Boolean(bus.wifi),
    toilet: Boolean(bus.toilet),
    acPassengers: Boolean(bus.acPassengers),
    _baselinePrice: baselinePrice,
    _baselineSource: cachedPrice ? 'database' : 'make-fallback',
    _baselineConfidence: cachedPrice?.confidence || 0.6,
  };
}

/**
 * Batch re-valuate all historical valuation_logs with the current calculator.
 * Updates recommended_price, output_data, confidence_score, and reasoning.
 */
export async function batchRevaluate(
  onProgress?: (progress: RevaluationProgress) => void
): Promise<RevaluationResult> {
  // Fetch ALL valuation logs using recursive batch fetching to bypass 1000-row limit
  const allRecords: { id: string; input_data: any; output_data: any; recommended_price: number }[] = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data: batch, error: fetchError } = await supabase
      .from('valuation_logs')
      .select('id, input_data, output_data, recommended_price')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);

    if (fetchError) throw new Error(`Failed to fetch records: ${fetchError.message}`);
    if (!batch || batch.length === 0) break;
    allRecords.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  if (allRecords.length === 0) {
    return { success: 0, errors: 0, skipped: 0, total: 0, details: [] };
  }

  const records = allRecords;

  const total = records.length;
  let success = 0;
  let errors = 0;
  let skipped = 0;
  const details: RevaluationResult['details'] = [];

  const defaultSeller: SellerPersona = { urgencyScore: 5, orgName: 'Default', storageCostPerDay: 0 };
  const defaultBuyer: BuyerPersona = { region: 'Western Europe', maxBudget: 999999, shippingSensitivity: 'medium' };

  const batchSize = 10;

  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);

    const updates = batch.map(async (record) => {
      try {
        const inputData = record.input_data as Record<string, unknown>;
        const busData = reconstructBusData(inputData);

        if (!busData) {
          skipped++;
          return;
        }

        // Extract seller/buyer from stored input if available
        const seller: SellerPersona = inputData.sellerPersona
          ? { ...(inputData.sellerPersona as Record<string, unknown>), urgencyScore: Number((inputData.sellerPersona as any).urgencyScore) || 5, orgName: ((inputData.sellerPersona as any).orgName) || 'Default', storageCostPerDay: Number((inputData.sellerPersona as any).storageCostPerDay) || 0 }
          : defaultSeller;
        const buyer: BuyerPersona = inputData.buyerPersona
          ? { region: ((inputData.buyerPersona as any).region) || 'Western Europe', maxBudget: Number((inputData.buyerPersona as any).maxBudget) || 999999, shippingSensitivity: ((inputData.buyerPersona as any).shippingSensitivity) || 'medium' }
          : defaultBuyer;

        // Fetch comparables for champion-challenger
        const { weightedAveragePrice, totalFound } = await fetchRealComparables({
          make: busData.make,
          model: busData.model,
          year: busData.year,
          mileage: busData.mileage,
          euroNorm: busData.euroNorm,
          limit: 15,
        });

        // Run Champion-Challenger (sync version, no AI for batch performance)
        const ccResult = runChampionChallengerSync(
          busData, seller, buyer,
          weightedAveragePrice, totalFound
        );

        const result = ccResult.winner;
        const oldPrice = Number(record.recommended_price);
        const newPrice = result.recommendedReservePrice;
        const change = oldPrice > 0 ? ((newPrice - oldPrice) / oldPrice) * 100 : 0;

        // Build updated output_data
        const existingOutput = record.output_data as Record<string, unknown>;
        const updatedOutput = {
          ...existingOutput,
          factors: result.factors.map(f => ({
            name: f.name,
            weight: f.weight,
            impact: f.impact,
            description: f.description,
            currencyContribution: f.currencyContribution,
            priceBeforeFactor: f.priceBeforeFactor,
            priceAfterFactor: f.priceAfterFactor,
          })),
          priceRange: result.priceRange,
          startingPrice: result.recommendedStartingPrice,
          buyItNowPrice: result.recommendedBuyItNowPrice,
          startingPricePercent: result.startingPricePercent,
          strategies: ccResult.strategies,
          winnerStrategy: ccResult.winnerStrategy,
          selectionReasoning: ccResult.selectionReasoning,
          revaluatedAt: new Date().toISOString(),
          revaluationEngine: 'v4.0-champion-challenger',
        } as unknown as Json;

        const { error: updateError } = await supabase
          .from('valuation_logs')
          .update({
            recommended_price: newPrice,
            confidence_score: result.confidenceScore,
            reasoning: result.reasoning,
            output_data: updatedOutput,
          })
          .eq('id', record.id);

        if (updateError) {
          console.error(`Failed to update ${record.id}:`, updateError);
          errors++;
        } else {
          success++;
          details.push({ id: record.id, oldPrice, newPrice, change: Math.round(change * 10) / 10 });
        }
      } catch (err) {
        console.error(`Error processing ${record.id}:`, err);
        errors++;
      }
    });

    await Promise.all(updates);

    if (onProgress) {
      onProgress({ processed: success + errors + skipped, total, errors, updated: success, skipped });
    }
  }

  return { success, errors, skipped, total, details };
}

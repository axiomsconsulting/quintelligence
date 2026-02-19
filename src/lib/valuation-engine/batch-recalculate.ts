/**
 * Batch recalculation utilities for valuation_logs
 * Used to backfill currencyContribution values for legacy records
 */

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

const BASE_PRICE = 150000;

interface LegacyFactor {
  name: string;
  weight: number;
  impact: 'positive' | 'negative' | 'neutral';
  description: string;
  currencyContribution?: number;
  priceBeforeFactor?: number;
  priceAfterFactor?: number;
}

interface EnhancedFactor extends LegacyFactor {
  currencyContribution: number;
  priceBeforeFactor: number;
  priceAfterFactor: number;
}

/**
 * Calculate currency contributions for factors that don't have them
 */
export function enhanceFactorsWithCurrency(
  factors: LegacyFactor[],
  recommendedPrice: number
): EnhancedFactor[] {
  let runningPrice = BASE_PRICE;
  
  return factors.map((factor) => {
    // If factor already has valid currency contribution, use it
    if (factor.currencyContribution !== undefined && factor.currencyContribution !== 0) {
      const priceBeforeFactor = runningPrice;
      runningPrice += factor.currencyContribution;
      return {
        ...factor,
        currencyContribution: factor.currencyContribution,
        priceBeforeFactor: factor.priceBeforeFactor ?? priceBeforeFactor,
        priceAfterFactor: factor.priceAfterFactor ?? runningPrice,
      };
    }
    
    // Calculate contribution based on weight and impact
    // Scale to make values meaningful relative to recommended price
    const scaleFactor = (recommendedPrice / BASE_PRICE) * 0.5;
    const magnitude = factor.weight * BASE_PRICE * scaleFactor;
    
    let contribution = 0;
    if (factor.impact === 'positive') {
      contribution = Math.round(magnitude);
    } else if (factor.impact === 'negative') {
      contribution = Math.round(-magnitude);
    }
    
    const priceBeforeFactor = Math.round(runningPrice);
    runningPrice += contribution;
    const priceAfterFactor = Math.round(runningPrice);
    
    return {
      ...factor,
      currencyContribution: contribution,
      priceBeforeFactor,
      priceAfterFactor,
    };
  });
}

/**
 * Batch update all valuation_logs with missing currencyContribution values
 * Returns progress updates through a callback
 */
export async function batchRecalculateFactors(
  onProgress?: (processed: number, total: number, errors: number) => void
): Promise<{ success: number; errors: number; total: number }> {
  // Fetch ALL valuation logs using recursive batch fetching to bypass 1000-row limit
  const allRecords: { id: string; output_data: any; recommended_price: number }[] = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data: batch, error: fetchError } = await supabase
      .from('valuation_logs')
      .select('id, output_data, recommended_price')
      .order('created_at', { ascending: false })
      .range(from, from + pageSize - 1);

    if (fetchError) throw new Error(`Failed to fetch records: ${fetchError.message}`);
    if (!batch || batch.length === 0) break;
    allRecords.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }

  const records = allRecords;

  if (!records || records.length === 0) {
    return { success: 0, errors: 0, total: 0 };
  }

  let successCount = 0;
  let errorCount = 0;
  const total = records.length;

  // Process in batches of 10 to avoid overwhelming the database
  const batchSize = 10;
  
  for (let i = 0; i < records.length; i += batchSize) {
    const batch = records.slice(i, i + batchSize);
    
    const updates = batch.map(async (record) => {
      try {
        const outputData = record.output_data as Record<string, unknown>;
        const factors = outputData?.factors as LegacyFactor[] | undefined;
        
        if (!factors || factors.length === 0) {
          // Skip records without factors
          successCount++;
          return;
        }

        // Check if already has currency contributions (priceBeforeFactor is the reliable indicator,
        // since currencyContribution can legitimately be 0 for neutral-impact factors)
        const needsUpdate = factors.some(
          f => f.priceBeforeFactor === undefined || f.priceBeforeFactor === null
        );

        if (!needsUpdate) {
          successCount++;
          return;
        }

        // Enhance factors with currency contributions
        const enhancedFactors = enhanceFactorsWithCurrency(
          factors,
          Number(record.recommended_price)
        );

        // Update the record - cast output_data as Json for Supabase compatibility
        const updatedOutputData = {
          ...outputData,
          factors: enhancedFactors.map(f => ({
            name: f.name,
            weight: f.weight,
            impact: f.impact,
            description: f.description,
            currencyContribution: f.currencyContribution,
            priceBeforeFactor: f.priceBeforeFactor,
            priceAfterFactor: f.priceAfterFactor,
          })),
        } as Json;

        const { error: updateError } = await supabase
          .from('valuation_logs')
          .update({ output_data: updatedOutputData })
          .eq('id', record.id);

        if (updateError) {
          console.error(`Failed to update record ${record.id}:`, updateError);
          errorCount++;
        } else {
          successCount++;
        }
      } catch (err) {
        console.error(`Error processing record ${record.id}:`, err);
        errorCount++;
      }
    });

    await Promise.all(updates);
    
    if (onProgress) {
      onProgress(successCount + errorCount, total, errorCount);
    }
  }

  return { success: successCount, errors: errorCount, total };
}

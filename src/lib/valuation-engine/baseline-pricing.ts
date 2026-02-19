/**
 * Dynamic Baseline Pricing Module
 * 
 * Replaces the fixed €150,000 baseline with make/model-specific original selling prices.
 * Uses a database-first approach with AI fallback for unknown vehicles.
 */

import { supabase } from "@/integrations/supabase/client";

export interface BaselinePriceResult {
  originalPrice: number;
  confidence: number;
  source: 'database' | 'ai' | 'fallback' | 'cache';
  details: {
    make: string;
    model: string;
    variant?: string;
    yearRange?: string;
    sourceDetails?: string;
  };
  aiReasoning?: string;
}

// In-memory cache for session
const priceCache = new Map<string, BaselinePriceResult>();

/**
 * Generate cache key for a make/model/variant combination
 */
function getCacheKey(make: string, model: string, variant?: string, year?: number): string {
  return `${make.toLowerCase()}|${model.toLowerCase()}|${variant?.toLowerCase() || ''}|${year || 0}`;
}

/**
 * Absolute minimum MSRP floor for any bus.
 * No new bus in Europe costs less than this.
 */
export const MINIMUM_BUS_MSRP = 80000;

/**
 * Default baseline price for unknown vehicles (European coach average)
 */
export const DEFAULT_BASELINE_PRICE = 280000;

/**
 * Fallback prices by vehicle type/make
 */
const MAKE_FALLBACK_PRICES: Record<string, number> = {
  'mercedes-benz': 320000,
  'mercedes': 320000,
  'setra': 400000,
  'man': 290000,
  'volvo': 320000,
  'scania': 300000,
  'iveco': 250000,
  'irisbus': 240000,
  'vdl': 300000,
  'solaris': 280000,
  'neoplan': 380000,
  'van hool': 400000,
  'irizar': 380000,
  'temsa': 250000,
  'yutong': 200000,
  'byd': 380000,
};

/**
 * Get fallback price based on make
 */
export function getMakeFallbackPrice(make: string): number {
  const normalizedMake = make.toLowerCase().trim();
  return MAKE_FALLBACK_PRICES[normalizedMake] || DEFAULT_BASELINE_PRICE;
}

/**
 * Look up the original selling price for a bus
 * 
 * Priority:
 * 1. In-memory cache (fastest)
 * 2. Database lookup with high confidence (≥70%)
 * 3. AI estimation (stored for future use)
 * 4. Make-based fallback
 * 5. Default baseline
 */
export async function getOriginalSellingPrice(
  make: string,
  model: string,
  variant?: string,
  year?: number
): Promise<BaselinePriceResult> {
  const cacheKey = getCacheKey(make, model, variant, year);
  
  // Check cache first
  if (priceCache.has(cacheKey)) {
    const cached = priceCache.get(cacheKey)!;
    return { ...cached, source: 'cache' };
  }
  
  try {
    // Try database lookup first (fast, no API call needed)
    const dbResult = await lookupFromDatabase(make, model, variant, year);
    
    if (dbResult && dbResult.confidence >= 0.70) {
      // Enforce MSRP floor
      dbResult.originalPrice = Math.max(dbResult.originalPrice, MINIMUM_BUS_MSRP);
      priceCache.set(cacheKey, dbResult);
      return dbResult;
    }
    
    // For lower confidence matches, try AI enhancement
    if (dbResult && dbResult.confidence >= 0.50) {
      // Enforce MSRP floor
      dbResult.originalPrice = Math.max(dbResult.originalPrice, MINIMUM_BUS_MSRP);
      priceCache.set(cacheKey, dbResult);
      return dbResult;
    }
    
    // Call edge function for AI lookup
    const aiResult = await callPriceLookupFunction(make, model, variant, year);
    
    if (aiResult) {
      // SANITY CHECK: If AI-returned "MSRP" is less than 40% of the make fallback,
      // it's likely a current used market value, not the original new price.
      // In that case, prefer the make fallback which better represents new prices.
      const makeFallback = getMakeFallbackPrice(make);
      if (aiResult.originalPrice < makeFallback * 0.40) {
        console.warn(
          `AI MSRP sanity check failed: €${aiResult.originalPrice} < 40% of make fallback €${makeFallback}. ` +
          `AI likely returned current market value instead of original MSRP. Using make fallback.`
        );
        const correctedResult: BaselinePriceResult = {
          originalPrice: makeFallback,
          confidence: 0.55,
          source: 'fallback',
          details: {
            make,
            model,
            sourceDetails: `Make-based MSRP (AI returned €${aiResult.originalPrice} which appears to be current market value, not original MSRP)`,
          },
          aiReasoning: aiResult.aiReasoning,
        };
        priceCache.set(cacheKey, correctedResult);
        return correctedResult;
      }
      
      // Enforce MSRP floor on AI result
      aiResult.originalPrice = Math.max(aiResult.originalPrice, MINIMUM_BUS_MSRP);
      priceCache.set(cacheKey, aiResult);
      return aiResult;
    }
    
    // Ultimate fallback
    const fallbackResult: BaselinePriceResult = {
      originalPrice: getMakeFallbackPrice(make),
      confidence: 0.40,
      source: 'fallback',
      details: {
        make,
        model,
        sourceDetails: `Make-based fallback for ${make}`,
      }
    };
    
    priceCache.set(cacheKey, fallbackResult);
    return fallbackResult;
    
  } catch (error) {
    console.error("Error getting original selling price:", error);
    
    // Return fallback on error
    return {
      originalPrice: getMakeFallbackPrice(make),
      confidence: 0.35,
      source: 'fallback',
      details: {
        make,
        model,
        sourceDetails: 'Error occurred - using fallback',
      }
    };
  }
}

/**
 * Synchronous version for immediate use (checks cache only)
 * Returns null if not in cache
 */
export function getOriginalSellingPriceSync(
  make: string,
  model: string,
  variant?: string,
  year?: number
): BaselinePriceResult | null {
  const cacheKey = getCacheKey(make, model, variant, year);
  return priceCache.get(cacheKey) || null;
}

/**
 * Look up price from database only
 */
async function lookupFromDatabase(
  make: string,
  model: string,
  variant?: string,
  year?: number
): Promise<BaselinePriceResult | null> {
  try {
    let query = supabase
      .from('original_selling_prices')
      .select('*')
      .ilike('make', make);
    
    // Model matching - try exact first, then partial
    const { data: exactMatches } = await query
      .ilike('model', model)
      .order('confidence_score', { ascending: false })
      .limit(5);
    
    let matches = exactMatches;
    
    // If no exact match, try partial
    if (!matches || matches.length === 0) {
      const { data: partialMatches } = await supabase
        .from('original_selling_prices')
        .select('*')
        .ilike('make', make)
        .ilike('model', `%${model}%`)
        .order('confidence_score', { ascending: false })
        .limit(5);
      
      matches = partialMatches;
    }
    
    if (!matches || matches.length === 0) {
      return null;
    }
    
    // Filter by year if provided
    let bestMatch = matches[0];
    if (year) {
      const yearMatches = matches.filter(m => 
        (!m.year_from || m.year_from <= year) && 
        (!m.year_to || m.year_to >= year)
      );
      if (yearMatches.length > 0) {
        bestMatch = yearMatches[0];
      }
    }
    
    // Filter by variant if provided
    if (variant && matches.length > 1) {
      const variantMatches = matches.filter(m => 
        m.variant && m.variant.toLowerCase().includes(variant.toLowerCase())
      );
      if (variantMatches.length > 0) {
        bestMatch = variantMatches[0];
      }
    }
    
    return {
      originalPrice: Number(bestMatch.original_price_eur),
      confidence: Number(bestMatch.confidence_score),
      source: 'database',
      details: {
        make: bestMatch.make,
        model: bestMatch.model,
        variant: bestMatch.variant || undefined,
        yearRange: bestMatch.year_from && bestMatch.year_to 
          ? `${bestMatch.year_from}-${bestMatch.year_to}` 
          : undefined,
        sourceDetails: bestMatch.source_details || bestMatch.source,
      }
    };
  } catch (error) {
    console.error("Database lookup error:", error);
    return null;
  }
}

/**
 * Call edge function for AI price lookup
 */
async function callPriceLookupFunction(
  make: string,
  model: string,
  variant?: string,
  year?: number
): Promise<BaselinePriceResult | null> {
  try {
    const { data, error } = await supabase.functions.invoke('lookup-original-price', {
      body: { make, model, variant, year }
    });
    
    if (error) {
      console.error("Edge function error:", error);
      return null;
    }
    
    if (data?.success) {
      return {
        originalPrice: data.originalPrice,
        confidence: data.confidence,
        source: data.source,
        details: data.details,
        aiReasoning: data.aiReasoning,
      };
    }
    
    return null;
  } catch (error) {
    console.error("Error calling price lookup function:", error);
    return null;
  }
}

/**
 * Preload prices for a list of vehicles (batch optimization)
 */
export async function preloadPrices(
  vehicles: Array<{ make: string; model: string; variant?: string; year?: number }>
): Promise<void> {
  // Deduplicate
  const unique = new Map<string, typeof vehicles[0]>();
  vehicles.forEach(v => {
    const key = getCacheKey(v.make, v.model, v.variant, v.year);
    if (!priceCache.has(key)) {
      unique.set(key, v);
    }
  });
  
  // Batch lookup from database
  if (unique.size === 0) return;
  
  const makes = [...new Set([...unique.values()].map(v => v.make))];
  
  try {
    const { data } = await supabase
      .from('original_selling_prices')
      .select('*')
      .in('make', makes)
      .order('confidence_score', { ascending: false });
    
    if (data) {
      // Index by make/model for quick lookup
      const priceIndex = new Map<string, typeof data[0]>();
      data.forEach(row => {
        const key = `${row.make.toLowerCase()}|${row.model.toLowerCase()}`;
        if (!priceIndex.has(key) || priceIndex.get(key)!.confidence_score < row.confidence_score) {
          priceIndex.set(key, row);
        }
      });
      
      // Populate cache
      unique.forEach((vehicle, cacheKey) => {
        const lookupKey = `${vehicle.make.toLowerCase()}|${vehicle.model.toLowerCase()}`;
        const match = priceIndex.get(lookupKey);
        
        if (match && Number(match.confidence_score) >= 0.50) {
          priceCache.set(cacheKey, {
            originalPrice: Number(match.original_price_eur),
            confidence: Number(match.confidence_score),
            source: 'database',
            details: {
              make: match.make,
              model: match.model,
              variant: match.variant || undefined,
              sourceDetails: match.source_details || match.source,
            }
          });
        }
      });
    }
  } catch (error) {
    console.error("Error preloading prices:", error);
  }
}

/**
 * Clear the price cache (useful for testing or forcing refresh)
 */
export function clearPriceCache(): void {
  priceCache.clear();
}

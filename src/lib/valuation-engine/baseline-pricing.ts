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
 * Get fallback price based on make.
 * Now returns DEFAULT_BASELINE_PRICE since hardcoded maps have been removed.
 * The system relies on the curated original_selling_prices database table.
 */
export function getMakeFallbackPrice(make: string): number {
  console.warn(`No MSRP database entry for "${make}" — using default baseline €${DEFAULT_BASELINE_PRICE}. Consider populating the MSRP database.`);
  return DEFAULT_BASELINE_PRICE;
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
/**
 * Calculate string similarity (Levenshtein-based) for fuzzy matching
 */
function stringSimilarity(a: string, b: string): number {
  const al = a.toLowerCase().trim();
  const bl = b.toLowerCase().trim();
  if (al === bl) return 1;
  if (al.length === 0 || bl.length === 0) return 0;
  
  // Check containment
  if (al.includes(bl) || bl.includes(al)) return 0.85;
  
  // Simple token overlap
  const aTokens = al.split(/[\s\-_/]+/);
  const bTokens = bl.split(/[\s\-_/]+/);
  let matchCount = 0;
  for (const at of aTokens) {
    if (bTokens.some(bt => bt === at || bt.includes(at) || at.includes(bt))) matchCount++;
  }
  const totalTokens = Math.max(aTokens.length, bTokens.length);
  return totalTokens > 0 ? matchCount / totalTokens : 0;
}

/**
 * Look up price from database with fuzzy matching.
 * Tries exact make+model first, then partial model match,
 * then falls back to closest model within the same make.
 */
async function lookupFromDatabase(
  make: string,
  model: string,
  variant?: string,
  year?: number
): Promise<BaselinePriceResult | null> {
  try {
    // Step 1: Exact make + exact model
    const { data: exactMatches } = await supabase
      .from('original_selling_prices')
      .select('*')
      .ilike('make', make)
      .ilike('model', model)
      .order('confidence_score', { ascending: false })
      .limit(5);

    let matches = exactMatches && exactMatches.length > 0 ? exactMatches : null;

    // Step 2: Exact make + partial model (contains)
    if (!matches) {
      const { data: partialMatches } = await supabase
        .from('original_selling_prices')
        .select('*')
        .ilike('make', make)
        .ilike('model', `%${model}%`)
        .order('confidence_score', { ascending: false })
        .limit(10);
      
      matches = partialMatches && partialMatches.length > 0 ? partialMatches : null;
    }

    // Step 3: Fuzzy — get ALL records for this make and find closest model match
    if (!matches) {
      const { data: allMakeRecords } = await supabase
        .from('original_selling_prices')
        .select('*')
        .ilike('make', make)
        .order('confidence_score', { ascending: false });

      if (allMakeRecords && allMakeRecords.length > 0) {
        // Score each record by model similarity
        const scored = allMakeRecords.map(r => ({
          record: r,
          similarity: stringSimilarity(model, r.model),
        })).filter(s => s.similarity > 0.3) // minimum 30% similarity
          .sort((a, b) => b.similarity - a.similarity);

        if (scored.length > 0) {
          matches = scored.slice(0, 5).map(s => s.record);
          // Reduce confidence slightly since it's a fuzzy match
          const fuzzyPenalty = scored[0].similarity < 0.7 ? 0.15 : 0.05;
          const best = matches[0];
          return {
            originalPrice: Number(best.original_price_eur),
            confidence: Math.max(0.35, Number(best.confidence_score) - fuzzyPenalty),
            source: 'database',
            details: {
              make: best.make,
              model: best.model,
              variant: best.variant || undefined,
              yearRange: best.year_from && best.year_to ? `${best.year_from}-${best.year_to}` : undefined,
              sourceDetails: `Closest model match for "${model}" → "${best.model}" (${(scored[0].similarity * 100).toFixed(0)}% match). ${best.source_details || best.source}`,
            }
          };
        }
      }
    }

    // Step 4: Try fuzzy make match (e.g. "Mercedes" → "Mercedes-Benz")
    if (!matches) {
      const { data: allRecords } = await supabase
        .from('original_selling_prices')
        .select('*')
        .order('confidence_score', { ascending: false })
        .limit(500);

      if (allRecords && allRecords.length > 0) {
        const scored = allRecords.map(r => ({
          record: r,
          makeSim: stringSimilarity(make, r.make),
          modelSim: stringSimilarity(model, r.model),
        })).filter(s => s.makeSim > 0.5 && s.modelSim > 0.3)
          .sort((a, b) => (b.makeSim + b.modelSim) - (a.makeSim + a.modelSim));

        if (scored.length > 0) {
          const best = scored[0].record;
          const combinedSim = (scored[0].makeSim + scored[0].modelSim) / 2;
          return {
            originalPrice: Number(best.original_price_eur),
            confidence: Math.max(0.30, combinedSim * Number(best.confidence_score)),
            source: 'database',
            details: {
              make: best.make,
              model: best.model,
              variant: best.variant || undefined,
              yearRange: best.year_from && best.year_to ? `${best.year_from}-${best.year_to}` : undefined,
              sourceDetails: `Fuzzy match: "${make} ${model}" → "${best.make} ${best.model}" (${(combinedSim * 100).toFixed(0)}% similarity). ${best.source_details || best.source}`,
            }
          };
        }
      }

      return null;
    }

    // Best match selection from exact/partial matches
    let bestMatch = matches[0];

    // Prefer variant match if available
    if (variant && matches.length > 1) {
      const variantMatches = matches.filter(m =>
        m.variant && m.variant.toLowerCase().includes(variant.toLowerCase())
      );
      if (variantMatches.length > 0) {
        bestMatch = variantMatches[0];
      }
    }

    // Prefer year match if available
    if (year && matches.length > 1) {
      const yearMatches = matches.filter(m =>
        (!m.year_from || m.year_from <= year) &&
        (!m.year_to || m.year_to >= year)
      );
      if (yearMatches.length > 0) {
        bestMatch = yearMatches[0];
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

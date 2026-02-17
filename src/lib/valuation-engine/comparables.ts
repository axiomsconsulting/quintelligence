/**
 * Real Comparable Sales Finder
 * 
 * Fetches actual comparable sales from the database instead of mocked data.
 * Uses auction_history, buses, and scraped_comparables tables to find similar vehicles.
 */

import { supabase } from "@/integrations/supabase/client";
import { type ComparableSale, type BusData, calculateTemporalWeight } from "./calculator";

interface ComparableSearchParams {
  make: string;
  model?: string;
  year: number;
  mileage: number;
  euroNorm?: string;
  limit?: number;
}

interface AuctionHistoryRecord {
  id: string;
  vin: string;
  auction_date: string | null;
  final_price: number | null;
  price_per_unit: number | null;
  sold: boolean | null;
  source: string | null;
  assets_in_sale_event: number | null;
}

interface BusRecord {
  make: string;
  model: string;
  year: number;
  mileage: number;
  euro_norm: string | null;
}

interface ScrapedComparable {
  id: string;
  make: string | null;
  model: string | null;
  year: number | null;
  mileage: number | null;
  price_eur: number | null;
  asking_price: number | null;
  euro_norm: string | null;
  source_site: string;
  scraped_at: string;
  is_auction: boolean | null;
  country: string | null;
}

interface ScoredComparable {
  vehicle: string;
  year: number;
  mileage: number;
  price: number;
  date: string;
  source: ComparableSale['source'];
  similarityScore: number;
  matchDetails: {
    makeMatch: boolean;
    modelMatch: boolean;
    yearDiff: number;
    mileageDiffPercent: number;
    euroNormMatch?: boolean;
  };
  temporalWeight: number;
}

/**
 * Calculate similarity score between target vehicle and comparable
 */
function calculateSimilarityScore(
  targetMake: string,
  targetModel: string | undefined,
  targetYear: number,
  targetMileage: number,
  targetEuroNorm: string | undefined,
  compMake: string | null,
  compModel: string | null,
  compYear: number | null,
  compMileage: number | null,
  compEuroNorm: string | null
): { score: number; details: ScoredComparable['matchDetails'] } {
  let score = 0;
  
  // Make match (40 points max)
  const makeMatch = compMake?.toLowerCase() === targetMake.toLowerCase();
  if (makeMatch) {
    score += 40;
  } else {
    // Similar segment scoring
    const premiumBrands = ['van hool', 'neoplan', 'irizar', 'setra', 'mercedes-benz'];
    const budgetBrands = ['iveco', 'temsa', 'otokar', 'yutong', 'king long'];
    
    const targetIsPremium = premiumBrands.some(b => targetMake.toLowerCase().includes(b));
    const compIsPremium = premiumBrands.some(b => compMake?.toLowerCase().includes(b));
    const targetIsBudget = budgetBrands.some(b => targetMake.toLowerCase().includes(b));
    const compIsBudget = budgetBrands.some(b => compMake?.toLowerCase().includes(b));
    
    if ((targetIsPremium && compIsPremium) || (targetIsBudget && compIsBudget)) {
      score += 20; // Same segment
    } else if (!targetIsPremium && !targetIsBudget && !compIsPremium && !compIsBudget) {
      score += 15; // Both mid-range
    }
  }

  // Model match (20 points max)
  const modelMatch = !!(targetModel && compModel && 
    (compModel.toLowerCase().includes(targetModel.toLowerCase()) || 
     targetModel.toLowerCase().includes(compModel.toLowerCase())));
  if (modelMatch) {
    score += 20;
  } else if (compModel && targetModel) {
    // Partial model match (same type e.g., "Tourismo" vs "Tourismo RHD")
    const targetModelWords = targetModel.toLowerCase().split(/[\s-]+/);
    const compModelWords = compModel.toLowerCase().split(/[\s-]+/);
    const sharedWords = targetModelWords.filter(w => compModelWords.includes(w) && w.length > 2);
    if (sharedWords.length > 0) {
      score += 10;
    }
  }

  // Year proximity (20 points max)
  const yearDiff = Math.abs((compYear || targetYear) - targetYear);
  if (yearDiff === 0) score += 20;
  else if (yearDiff <= 1) score += 17;
  else if (yearDiff <= 2) score += 14;
  else if (yearDiff <= 3) score += 10;
  else if (yearDiff <= 5) score += 6;
  else if (yearDiff <= 8) score += 3;

  // Mileage proximity (15 points max)
  const effectiveMileage = Math.max(compMileage || targetMileage, 1);
  const mileageDiffPercent = Math.abs(effectiveMileage - targetMileage) / Math.max(targetMileage, 1);
  if (mileageDiffPercent <= 0.1) score += 15;
  else if (mileageDiffPercent <= 0.2) score += 12;
  else if (mileageDiffPercent <= 0.3) score += 8;
  else if (mileageDiffPercent <= 0.5) score += 4;
  else if (mileageDiffPercent <= 0.75) score += 2;

  // Euro norm match (5 points)
  const euroNormMatch = !!(targetEuroNorm && compEuroNorm && 
    compEuroNorm.toLowerCase().includes(targetEuroNorm.toLowerCase().replace('euro ', '')));
  if (euroNormMatch) {
    score += 5;
  }

  return {
    score,
    details: {
      makeMatch,
      modelMatch,
      yearDiff,
      mileageDiffPercent: Math.round(mileageDiffPercent * 100),
      euroNormMatch,
    },
  };
}

/**
 * Map source strings to allowed source types
 */
function mapSource(source: string | null): ComparableSale['source'] {
  if (!source) return 'Historical Auction';
  
  const lower = source.toLowerCase();
  if (lower.includes('truckscout')) return 'Truckscout24 Listing';
  if (lower.includes('agorastore')) return 'Agorastore';
  if (lower.includes('mobile')) return 'Mobile.de';
  if (lower.includes('autoscout')) return 'AutoScout24';
  if (lower.includes('fleequid')) return 'Fleequid';
  if (lower.includes('autoline') || lower.includes('scraped')) return 'Scraped Listing';
  if (lower.includes('rbauction') || lower.includes('ritchie')) return 'Historical Auction';
  return 'Historical Auction';
}

/**
 * Fetch real comparable sales from the database
 */
export async function fetchRealComparables(
  params: ComparableSearchParams
): Promise<{ comparables: ComparableSale[]; totalFound: number; isAIEnhanced: boolean; weightedAveragePrice: number }> {
  const { make, model, year, mileage, euroNorm, limit = 10 } = params;
  
  const scoredComparables: ScoredComparable[] = [];
  
  try {
    // === SOURCE 1: Auction History + Buses ===
    const { data: auctionData, error: auctionError } = await supabase
      .from('auction_history')
      .select(`
        id,
        vin,
        auction_date,
        final_price,
        price_per_unit,
        sold,
        source,
        assets_in_sale_event
      `)
      .eq('sold', true)
      .not('final_price', 'is', null)
      .order('auction_date', { ascending: false })
      .limit(200);

    if (!auctionError && auctionData && auctionData.length > 0) {
      // Get unique VINs to fetch bus details
      const vins = [...new Set(auctionData.map(a => a.vin))];
      
      const { data: busData } = await supabase
        .from('buses')
        .select('vin, make, model, year, mileage, euro_norm')
        .in('vin', vins);

      // Create VIN to bus lookup
      const busLookup = new Map<string, BusRecord>();
      busData?.forEach(bus => {
        if (bus.vin) {
          busLookup.set(bus.vin, bus as BusRecord);
        }
      });

      // Score auction comparables
      auctionData.forEach(auction => {
        const bus = busLookup.get(auction.vin);
        if (!bus) return;

        const { score, details } = calculateSimilarityScore(
          make, model, year, mileage, euroNorm,
          bus.make, bus.model, bus.year, bus.mileage, bus.euro_norm
        );

        const temporalWeight = auction.auction_date 
          ? calculateTemporalWeight(new Date(auction.auction_date))
          : 0.5;

        // Minimum score threshold
        if (score >= 15) {
          const price = auction.assets_in_sale_event && auction.assets_in_sale_event > 1
            ? auction.price_per_unit || (auction.final_price! / auction.assets_in_sale_event)
            : auction.final_price!;

          scoredComparables.push({
            vehicle: `${bus.make} ${bus.model}`,
            year: bus.year,
            mileage: bus.mileage,
            price: Math.round(price),
            date: auction.auction_date || new Date().toISOString().split('T')[0],
            source: mapSource(auction.source),
            similarityScore: score,
            matchDetails: details,
            temporalWeight,
          });
        }
      });
    }

    // === SOURCE 2: Scraped Comparables ===
    const { data: scrapedData, error: scrapedError } = await supabase
      .from('scraped_comparables')
      .select(`
        id,
        make,
        model,
        year,
        mileage,
        price_eur,
        asking_price,
        euro_norm,
        source_site,
        scraped_at,
        is_auction,
        country
      `)
      .not('price_eur', 'is', null)
      .order('scraped_at', { ascending: false })
      .limit(300);

    if (!scrapedError && scrapedData && scrapedData.length > 0) {
      scrapedData.forEach((scraped: ScrapedComparable) => {
        // Skip if missing critical data
        if (!scraped.make || !scraped.year) return;

        const { score, details } = calculateSimilarityScore(
          make, model, year, mileage, euroNorm,
          scraped.make, scraped.model, scraped.year, scraped.mileage, scraped.euro_norm
        );

        const temporalWeight = scraped.scraped_at 
          ? calculateTemporalWeight(new Date(scraped.scraped_at))
          : 0.5;

        // Minimum score threshold (lower for scraped since it's listing price not sold)
        if (score >= 20) {
          const price = scraped.price_eur || scraped.asking_price || 0;
          if (price <= 0) return;

          // Apply a small discount for asking price vs sold price (typically 5-15% negotiation)
          const estimatedSoldPrice = scraped.is_auction 
            ? price 
            : Math.round(price * 0.92); // 8% average negotiation

          scoredComparables.push({
            vehicle: `${scraped.make} ${scraped.model || ''}`.trim(),
            year: scraped.year,
            mileage: scraped.mileage || 0,
            price: estimatedSoldPrice,
            date: scraped.scraped_at.split('T')[0],
            source: mapSource(scraped.source_site),
            similarityScore: score,
            matchDetails: details,
            temporalWeight,
          });
        }
      });
    }

    // Sort by combined score (similarity + recency)
    scoredComparables.sort((a, b) => {
      const scoreA = a.similarityScore * 0.7 + a.temporalWeight * 30;
      const scoreB = b.similarityScore * 0.7 + b.temporalWeight * 30;
      return scoreB - scoreA;
    });

    // Deduplicate by vehicle + year (keep highest scoring)
    const seen = new Set<string>();
    const dedupedComparables = scoredComparables.filter(c => {
      const key = `${c.vehicle.toLowerCase()}-${c.year}-${Math.round(c.price / 1000)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Take top results
    const topComparables = dedupedComparables.slice(0, limit);

    // Convert to ComparableSale format
    const comparables: ComparableSale[] = topComparables.map(comp => ({
      vehicle: comp.vehicle,
      year: comp.year,
      mileage: comp.mileage,
      soldPrice: comp.price,
      date: comp.date,
      source: comp.source,
      similarityScore: comp.similarityScore,
      matchDetails: comp.matchDetails,
    }));

    // Calculate weighted average price from comparables (for comparable-first valuation)
    let weightedAveragePrice = 0;
    if (topComparables.length > 0) {
      const totalWeight = topComparables.reduce((sum, c) => {
        const combinedWeight = (c.similarityScore / 100) * c.temporalWeight;
        return sum + combinedWeight;
      }, 0);
      const weightedSum = topComparables.reduce((sum, c) => {
        const combinedWeight = (c.similarityScore / 100) * c.temporalWeight;
        return sum + c.price * combinedWeight;
      }, 0);
      weightedAveragePrice = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
    }

    return {
      comparables,
      totalFound: dedupedComparables.length,
      isAIEnhanced: false,
      weightedAveragePrice,
    };
  } catch (error) {
    console.error('Error fetching comparables:', error);
    return { comparables: [], totalFound: 0, isAIEnhanced: false, weightedAveragePrice: 0 };
  }
}

/**
 * Get count of available training data points
 */
export async function getTrainingDataCount(): Promise<number> {
  try {
    const [auctionResult, scrapedResult] = await Promise.all([
      supabase
        .from('auction_history')
        .select('id', { count: 'exact', head: true })
        .eq('sold', true)
        .not('final_price', 'is', null),
      supabase
        .from('scraped_comparables')
        .select('id', { count: 'exact', head: true })
        .not('price_eur', 'is', null),
    ]);

    const auctionCount = auctionResult.count || 0;
    const scrapedCount = scrapedResult.count || 0;
    
    return auctionCount + scrapedCount;
  } catch (error) {
    console.error('Error fetching training data count:', error);
    return 0;
  }
}

/**
 * Calculate confidence score based on available data
 */
export function calculateDataConfidence(
  comparablesFound: number,
  totalDataPoints: number
): number {
  // Base confidence from number of comparables
  let confidence = 0.5;
  
  if (comparablesFound >= 10) confidence += 0.3;
  else if (comparablesFound >= 5) confidence += 0.2;
  else if (comparablesFound >= 3) confidence += 0.1;
  
  // Bonus for total data points
  if (totalDataPoints >= 1000) confidence += 0.15;
  else if (totalDataPoints >= 500) confidence += 0.1;
  else if (totalDataPoints >= 100) confidence += 0.05;
  
  return Math.min(0.95, confidence);
}

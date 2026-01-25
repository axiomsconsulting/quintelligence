/**
 * Real Comparable Sales Finder
 * 
 * Fetches actual comparable sales from the database instead of mocked data.
 * Uses auction_history and buses tables to find similar vehicles.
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

/**
 * Fetch real comparable sales from the database
 */
export async function fetchRealComparables(
  params: ComparableSearchParams
): Promise<{ comparables: ComparableSale[]; totalFound: number; isAIEnhanced: boolean }> {
  const { make, model, year, mileage, limit = 10 } = params;
  
  try {
    // First, fetch auction history with bus data
    const { data: auctionData, error } = await supabase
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
      .limit(200); // Fetch more to filter

    if (error) throw error;

    if (!auctionData || auctionData.length === 0) {
      return { comparables: [], totalFound: 0, isAIEnhanced: false };
    }

    // Get unique VINs to fetch bus details
    const vins = [...new Set(auctionData.map(a => a.vin))];
    
    const { data: busData, error: busError } = await supabase
      .from('buses')
      .select('vin, make, model, year, mileage, euro_norm')
      .in('vin', vins);

    if (busError) throw busError;

    // Create VIN to bus lookup
    const busLookup = new Map<string, BusRecord>();
    busData?.forEach(bus => {
      if (bus.vin) {
        busLookup.set(bus.vin, bus as BusRecord);
      }
    });

    // Filter and score comparables
    const scoredComparables: Array<{
      auction: AuctionHistoryRecord;
      bus: BusRecord | undefined;
      similarityScore: number;
      temporalWeight: number;
    }> = [];

    auctionData.forEach(auction => {
      const bus = busLookup.get(auction.vin);
      if (!bus) return;

      // Calculate similarity score
      let score = 0;

      // Same make (highest weight)
      if (bus.make?.toLowerCase() === make.toLowerCase()) {
        score += 40;
      } else {
        // Similar segment (e.g., both premium brands)
        const premiumBrands = ['van hool', 'neoplan', 'irizar', 'setra'];
        const isPremium = premiumBrands.some(b => bus.make?.toLowerCase().includes(b));
        const searchPremium = premiumBrands.some(b => make.toLowerCase().includes(b));
        if (isPremium === searchPremium) score += 15;
      }

      // Same model
      if (model && bus.model?.toLowerCase().includes(model.toLowerCase())) {
        score += 20;
      }

      // Year proximity (within 5 years = good)
      const yearDiff = Math.abs(bus.year - year);
      if (yearDiff === 0) score += 20;
      else if (yearDiff <= 2) score += 15;
      else if (yearDiff <= 5) score += 10;
      else if (yearDiff <= 8) score += 5;

      // Mileage proximity (within 20% = good)
      const mileageDiff = Math.abs(bus.mileage - mileage) / Math.max(mileage, 1);
      if (mileageDiff <= 0.1) score += 20;
      else if (mileageDiff <= 0.2) score += 15;
      else if (mileageDiff <= 0.3) score += 10;
      else if (mileageDiff <= 0.5) score += 5;

      // Temporal weight
      const temporalWeight = auction.auction_date 
        ? calculateTemporalWeight(new Date(auction.auction_date))
        : 0.5;

      // Minimum score threshold
      if (score >= 20) {
        scoredComparables.push({
          auction,
          bus,
          similarityScore: score,
          temporalWeight,
        });
      }
    });

    // Sort by combined score (similarity + recency)
    scoredComparables.sort((a, b) => {
      const scoreA = a.similarityScore * 0.6 + a.temporalWeight * 40;
      const scoreB = b.similarityScore * 0.6 + b.temporalWeight * 40;
      return scoreB - scoreA;
    });

    // Take top results
    const topComparables = scoredComparables.slice(0, limit);

    // Convert to ComparableSale format
    const comparables: ComparableSale[] = topComparables.map(({ auction, bus }) => {
      const price = auction.assets_in_sale_event && auction.assets_in_sale_event > 1
        ? auction.price_per_unit || (auction.final_price! / auction.assets_in_sale_event)
        : auction.final_price!;

      return {
        vehicle: `${bus?.make || 'Unknown'} ${bus?.model || 'Bus'}`,
        year: bus?.year || year,
        mileage: bus?.mileage || 0,
        soldPrice: Math.round(price),
        date: auction.auction_date || new Date().toISOString().split('T')[0],
        source: mapSource(auction.source),
      };
    });

    return {
      comparables,
      totalFound: scoredComparables.length,
      isAIEnhanced: false,
    };
  } catch (error) {
    console.error('Error fetching comparables:', error);
    return { comparables: [], totalFound: 0, isAIEnhanced: false };
  }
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
  return 'Historical Auction';
}

/**
 * Get count of available training data points
 */
export async function getTrainingDataCount(): Promise<number> {
  try {
    const { count, error } = await supabase
      .from('auction_history')
      .select('id', { count: 'exact', head: true })
      .eq('sold', true)
      .not('final_price', 'is', null);

    if (error) throw error;
    return count || 0;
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

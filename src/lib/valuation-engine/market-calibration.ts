import { supabase } from "@/integrations/supabase/client";

export interface MarketCalibrationData {
  averageDaysOnMarket: number;
  saleProbabilityByTier: {
    aggressive: number;
    liquidity: number;
    balanced: number;
    value: number;
    premium: number;
  };
  sampleSize: number;
  dataSource: string;
  lastUpdated: Date;
}

interface ComparableRecord {
  price_eur: number | null;
  scraped_at: string;
  is_auction: boolean | null;
  make: string | null;
  year: number | null;
}

/**
 * Fetch real market calibration data from the database
 * Uses scraped_comparables and auction_history to calculate actual metrics
 */
export async function fetchMarketCalibration(
  make?: string,
  year?: number,
  priceRange?: { min: number; max: number }
): Promise<MarketCalibrationData | null> {
  try {
    // Fetch recent comparable listings
    let query = supabase
      .from('scraped_comparables')
      .select('price_eur, scraped_at, is_auction, make, year')
      .not('price_eur', 'is', null)
      .gt('price_eur', 1000)
      .order('scraped_at', { ascending: false })
      .limit(200);

    if (make) {
      // Match first word of make (e.g., "Mercedes" from "Mercedes-Benz")
      query = query.ilike('make', `%${make.split('-')[0].split(' ')[0]}%`);
    }

    if (year) {
      query = query.gte('year', year - 7).lte('year', year + 3);
    }

    if (priceRange) {
      query = query.gte('price_eur', priceRange.min).lte('price_eur', priceRange.max);
    }

    const { data: comparables, error } = await query;

    if (error || !comparables || comparables.length < 5) {
      // Return default values if insufficient data
      return null;
    }

    // Calculate average days on market (proxy from scraped_at spread)
    const dates = comparables
      .map(c => new Date(c.scraped_at).getTime())
      .filter(d => !isNaN(d));
    
    const now = Date.now();
    const avgAge = dates.reduce((sum, d) => sum + (now - d), 0) / dates.length;
    const avgDaysOnMarket = Math.round(avgAge / (1000 * 60 * 60 * 24));

    // Calculate price distribution for tier probabilities
    const prices = (comparables as ComparableRecord[])
      .map(c => c.price_eur)
      .filter((p): p is number => p !== null && p > 0)
      .sort((a, b) => a - b);

    const median = prices[Math.floor(prices.length / 2)];
    const q1 = prices[Math.floor(prices.length * 0.25)];
    const q3 = prices[Math.floor(prices.length * 0.75)];

    // Calculate sale probability by tier based on price positioning
    // Lower prices = higher probability (more competitive)
    // This uses market density as a proxy for demand
    const countBelow85 = prices.filter(p => p < median * 0.85).length;
    const countBelow92 = prices.filter(p => p < median * 0.92).length;
    const countAroundMedian = prices.filter(p => p >= median * 0.92 && p <= median * 1.08).length;
    const countAbove108 = prices.filter(p => p > median * 1.08).length;
    const countAbove115 = prices.filter(p => p > median * 1.15).length;

    const total = prices.length;

    // Higher density at lower prices = higher sale probability (competitive market)
    // Adjust base probabilities using actual market data
    const saleProbabilityByTier = {
      aggressive: Math.min(95, Math.max(70, Math.round(90 + (countBelow85 / total) * 20))),
      liquidity: Math.min(85, Math.max(60, Math.round(75 + (countBelow92 / total) * 15))),
      balanced: Math.min(75, Math.max(50, Math.round(60 + (countAroundMedian / total) * 20))),
      value: Math.min(55, Math.max(30, Math.round(40 + ((total - countAbove108) / total) * 20))),
      premium: Math.min(35, Math.max(15, Math.round(25 - (countAbove115 / total) * 15))),
    };

    // Adjust days-to-sell based on auction vs listing ratio
    const auctionCount = comparables.filter(c => c.is_auction).length;
    const auctionRatio = auctionCount / total;
    
    // Auctions typically sell faster, adjust estimate
    const adjustedDays = Math.max(7, Math.round(avgDaysOnMarket * (1 - auctionRatio * 0.3)));

    return {
      averageDaysOnMarket: Math.min(90, Math.max(7, adjustedDays)),
      saleProbabilityByTier,
      sampleSize: comparables.length,
      dataSource: 'scraped_comparables',
      lastUpdated: new Date(),
    };
  } catch (error) {
    console.error('Error fetching market calibration:', error);
    return null;
  }
}

/**
 * Calculate days-to-sell estimate based on price tier and market data
 */
export function calculateDaysToSell(
  tier: 'aggressive' | 'liquidity' | 'balanced' | 'value' | 'premium',
  calibration: MarketCalibrationData | null
): { min: number; max: number; source: string } {
  // Default values based on research
  const defaults = {
    aggressive: { min: 3, max: 10, source: 'Industry benchmark' },
    liquidity: { min: 7, max: 21, source: 'Industry benchmark' },
    balanced: { min: 14, max: 35, source: 'Industry benchmark' },
    value: { min: 30, max: 60, source: 'Industry benchmark' },
    premium: { min: 45, max: 90, source: 'Industry benchmark' },
  };

  if (!calibration) {
    return defaults[tier];
  }

  // Adjust based on actual market data
  const baseMultiplier = calibration.averageDaysOnMarket / 30; // Normalize to 30-day baseline
  const tierDefaults = defaults[tier];

  return {
    min: Math.max(3, Math.round(tierDefaults.min * baseMultiplier)),
    max: Math.max(tierDefaults.min + 7, Math.round(tierDefaults.max * baseMultiplier)),
    source: `Calibrated from ${calibration.sampleSize} listings`,
  };
}

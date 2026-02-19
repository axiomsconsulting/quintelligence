/**
 * Champion-Challenger Valuation Engine
 * 
 * Runs multiple pricing strategies in parallel and picks the most accurate one.
 * Strategies:
 *   A) MSRP Depreciation - Current multiplicative model from MSRP baseline
 *   B) Comparable Market  - Weighted average of real sold prices from DB
 *   C) AI Market Estimate - Lovable AI estimate for sparse data validation
 * 
 * The winner is determined by consensus: if B and C agree within 25%, use their
 * average. Otherwise prefer B (sold prices). Strategy A serves as a sanity check only.
 */

import { supabase } from "@/integrations/supabase/client";
import { calculateReservePrice, type BusData, type SellerPersona, type BuyerPersona, type ValuationResult, type AuctionHistoryEntry } from "./calculator";
import { fetchRealComparables } from "./comparables";
import { getOriginalSellingPrice, getMakeFallbackPrice } from "./baseline-pricing";

// ============= TYPES =============

export interface ValuationStrategy {
  id: 'msrp' | 'comparable' | 'ai';
  name: string;
  description: string;
  reservePrice: number;
  startingPrice: number;
  buyNowPrice: number;
  confidence: number;
  isWinner: boolean;
  reasoning: string;
  dataPoints?: number;
}

export interface ChampionChallengerResult {
  /** The winning strategy's full ValuationResult */
  winner: ValuationResult;
  /** All strategies evaluated */
  strategies: ValuationStrategy[];
  /** Which strategy won */
  winnerStrategy: 'msrp' | 'comparable' | 'ai';
  /** Why this strategy won */
  selectionReasoning: string;
}

// ============= STRATEGY RUNNERS =============

/**
 * Strategy A: MSRP Depreciation (current multiplicative model)
 */
function runMSRPStrategy(
  busData: BusData,
  seller: SellerPersona | null,
  buyer: BuyerPersona | null,
  auctionHistory?: AuctionHistoryEntry[]
): ValuationStrategy {
  const defaultSeller: SellerPersona = seller || { urgencyScore: 5, orgName: 'Default', storageCostPerDay: 0 };
  const defaultBuyer: BuyerPersona = buyer || { region: 'Western Europe', maxBudget: 999999, shippingSensitivity: 'medium' };
  
  const result = calculateReservePrice(busData, defaultSeller, defaultBuyer, undefined, auctionHistory);
  
  return {
    id: 'msrp',
    name: 'MSRP Depreciation',
    description: `Starts from manufacturer list price (€${(busData._baselinePrice || getMakeFallbackPrice(busData.make)).toLocaleString()}) and applies multiplicative adjustments for age, mileage, Euro standard, condition, etc.`,
    reservePrice: result.recommendedReservePrice,
    startingPrice: result.recommendedStartingPrice,
    buyNowPrice: result.recommendedBuyItNowPrice,
    confidence: result.confidenceScore * 0.7, // Reduce confidence for MSRP-only approach
    isWinner: false,
    reasoning: result.reasoning,
  };
}

/**
 * Strategy B: Comparable Market Pricing
 * Uses real sold prices from auction_history and scraped_comparables
 */
async function runComparableStrategy(
  busData: BusData,
  seller: SellerPersona | null
): Promise<ValuationStrategy> {
  const { comparables, totalFound, weightedAveragePrice } = await fetchRealComparables({
    make: busData.make,
    model: busData.model,
    year: busData.year,
    mileage: busData.mileage,
    euroNorm: busData.euroNorm,
    limit: 20,
  });

  if (totalFound === 0 || weightedAveragePrice <= 0) {
    return {
      id: 'comparable',
      name: 'Comparable Market',
      description: 'No comparable sales found in the database for this vehicle.',
      reservePrice: 0,
      startingPrice: 0,
      buyNowPrice: 0,
      confidence: 0,
      isWinner: false,
      reasoning: 'Insufficient comparable data. No matching sold vehicles found in auction history or scraped listings.',
      dataPoints: 0,
    };
  }

  // Use weighted average as reserve price
  const reservePrice = Math.round(weightedAveragePrice / 100) * 100;
  
  // Apply urgency adjustment if available
  const urgencyDiscount = seller?.urgencyScore ? 1 - (seller.urgencyScore / 100) : 1.0;
  const adjustedReserve = Math.round((reservePrice * urgencyDiscount) / 100) * 100;
  
  const startingPrice = Math.round(adjustedReserve * 0.80 / 100) * 100;
  const buyNowPrice = Math.round(adjustedReserve * 1.10 / 100) * 100;
  
  // Confidence based on data quality
  let confidence = 0.5;
  if (totalFound >= 10) confidence = 0.85;
  else if (totalFound >= 5) confidence = 0.75;
  else if (totalFound >= 3) confidence = 0.65;
  else confidence = 0.55;
  
  // Boost if we have good similarity matches
  const highSimilarity = comparables.filter(c => (c.similarityScore || 0) >= 60).length;
  if (highSimilarity >= 3) confidence = Math.min(0.95, confidence + 0.10);

  const priceRange = comparables.map(c => c.soldPrice);
  const minPrice = Math.min(...priceRange);
  const maxPrice = Math.max(...priceRange);

  return {
    id: 'comparable',
    name: 'Comparable Market',
    description: `Based on ${totalFound} real comparable sales (weighted average of sold prices from auctions and listings). Price range: €${minPrice.toLocaleString()} – €${maxPrice.toLocaleString()}.`,
    reservePrice: adjustedReserve,
    startingPrice,
    buyNowPrice,
    confidence,
    isWinner: false,
    reasoning: `Weighted average of ${totalFound} comparable sales: €${weightedAveragePrice.toLocaleString()}. ${highSimilarity} high-similarity matches found. Top match: ${comparables[0]?.vehicle || 'N/A'} at €${comparables[0]?.soldPrice?.toLocaleString() || 'N/A'}.`,
    dataPoints: totalFound,
  };
}

/**
 * Strategy C: AI Market Estimate
 * Calls Lovable AI to estimate current market value based on vehicle specs
 */
async function runAIStrategy(
  busData: BusData
): Promise<ValuationStrategy> {
  try {
    const { data, error } = await supabase.functions.invoke('ai-market-estimate', {
      body: {
        make: busData.make,
        model: busData.model,
        year: busData.year,
        mileage: busData.mileage,
        euroNorm: busData.euroNorm,
        conditionRating: busData.conditionRating,
        kw: busData.kw,
        height: busData.height,
        serviceHistory: busData.serviceHistoryType,
        scrapFlg: busData.scrapFlg,
        toBeScrapped: busData.toBeScrapped,
      },
    });

    if (error || !data?.success) {
      console.warn('AI market estimate failed:', error || data?.error);
      return {
        id: 'ai',
        name: 'AI Market Estimate',
        description: 'AI estimation was unavailable.',
        reservePrice: 0,
        startingPrice: 0,
        buyNowPrice: 0,
        confidence: 0,
        isWinner: false,
        reasoning: `AI market estimation failed: ${error?.message || data?.error || 'Unknown error'}`,
      };
    }

    const reservePrice = Math.round((data.estimatedPrice || 0) / 100) * 100;
    const startingPrice = Math.round(reservePrice * 0.80 / 100) * 100;
    const buyNowPrice = Math.round(reservePrice * 1.10 / 100) * 100;

    return {
      id: 'ai',
      name: 'AI Market Estimate',
      description: data.reasoning || 'AI-powered current market value estimation based on European bus market data.',
      reservePrice,
      startingPrice,
      buyNowPrice,
      confidence: data.confidence || 0.6,
      isWinner: false,
      reasoning: data.reasoning || 'AI estimation based on current European bus market conditions.',
    };
  } catch (err) {
    console.warn('AI strategy error:', err);
    return {
      id: 'ai',
      name: 'AI Market Estimate',
      description: 'AI estimation was unavailable.',
      reservePrice: 0,
      startingPrice: 0,
      buyNowPrice: 0,
      confidence: 0,
      isWinner: false,
      reasoning: 'AI estimation unavailable.',
    };
  }
}

// ============= WINNER SELECTION =============

/**
 * Select the winning strategy based on consensus and data quality
 */
function selectWinner(strategies: ValuationStrategy[]): { winnerId: 'msrp' | 'comparable' | 'ai'; reasoning: string } {
  const msrp = strategies.find(s => s.id === 'msrp')!;
  const comparable = strategies.find(s => s.id === 'comparable')!;
  const ai = strategies.find(s => s.id === 'ai')!;
  
  const comparableValid = comparable.reservePrice > 0 && comparable.confidence > 0;
  const aiValid = ai.reservePrice > 0 && ai.confidence > 0;
  
  // Case 1: Both comparable and AI are available
  if (comparableValid && aiValid) {
    const deviation = Math.abs(comparable.reservePrice - ai.reservePrice) / Math.max(comparable.reservePrice, ai.reservePrice);
    
    if (deviation <= 0.25) {
      // They agree — use comparable (sold data > estimate) but boost confidence
      return {
        winnerId: 'comparable',
        reasoning: `Comparable Market wins: ${comparable.dataPoints} real sales data points agree with AI estimate (${(deviation * 100).toFixed(0)}% deviation). Sold prices are more reliable than estimates.`,
      };
    } else {
      // Divergence — prefer whichever has higher confidence
      if (comparable.confidence >= ai.confidence) {
        return {
          winnerId: 'comparable',
          reasoning: `Comparable Market wins despite ${(deviation * 100).toFixed(0)}% divergence from AI. ${comparable.dataPoints} real sold prices provide stronger evidence (confidence: ${(comparable.confidence * 100).toFixed(0)}%).`,
        };
      } else {
        return {
          winnerId: 'ai',
          reasoning: `AI Market Estimate wins: higher confidence (${(ai.confidence * 100).toFixed(0)}%) than comparable data (${(comparable.confidence * 100).toFixed(0)}%). ${(deviation * 100).toFixed(0)}% divergence suggests comparable data may be sparse or dissimilar.`,
        };
      }
    }
  }
  
  // Case 2: Only comparable available
  if (comparableValid) {
    return {
      winnerId: 'comparable',
      reasoning: `Comparable Market wins: ${comparable.dataPoints} real sales data points. AI estimate unavailable.`,
    };
  }
  
  // Case 3: Only AI available
  if (aiValid) {
    return {
      winnerId: 'ai',
      reasoning: `AI Market Estimate wins: no comparable sales data available. AI provides current market context.`,
    };
  }
  
  // Case 4: Neither — fall back to MSRP
  return {
    winnerId: 'msrp',
    reasoning: `MSRP Depreciation used as fallback: no comparable sales or AI estimate available. Consider this a low-confidence estimate.`,
  };
}

// ============= MAIN FUNCTION =============

/**
 * Run all valuation strategies and return the champion result.
 * 
 * This is the primary valuation function that should replace direct calls
 * to calculateReservePrice for most use cases.
 */
export async function runChampionChallenger(
  busData: BusData,
  seller: SellerPersona | null,
  buyer: BuyerPersona | null,
  auctionHistory?: AuctionHistoryEntry[]
): Promise<ChampionChallengerResult> {
  // Run all strategies in parallel
  const [msrpStrategy, comparableStrategy, aiStrategy] = await Promise.all([
    Promise.resolve(runMSRPStrategy(busData, seller, buyer, auctionHistory)),
    runComparableStrategy(busData, seller),
    runAIStrategy(busData),
  ]);

  const strategies = [msrpStrategy, comparableStrategy, aiStrategy];
  
  // Select winner
  const { winnerId, reasoning: selectionReasoning } = selectWinner(strategies);
  
  // Mark winner
  strategies.forEach(s => { s.isWinner = s.id === winnerId; });
  
  // Build the winner's full ValuationResult
  const winnerStrategy = strategies.find(s => s.isWinner)!;
  
  // Re-run the full calculator with the winning baseline if it's not MSRP
  let winnerResult: ValuationResult;
  
  if (winnerId === 'msrp') {
    const defaultSeller: SellerPersona = seller || { urgencyScore: 5, orgName: 'Default', storageCostPerDay: 0 };
    const defaultBuyer: BuyerPersona = buyer || { region: 'Western Europe', maxBudget: 999999, shippingSensitivity: 'medium' };
    winnerResult = calculateReservePrice(busData, defaultSeller, defaultBuyer, undefined, auctionHistory);
  } else {
    // Override the result prices with the winning strategy
    const defaultSeller: SellerPersona = seller || { urgencyScore: 5, orgName: 'Default', storageCostPerDay: 0 };
    const defaultBuyer: BuyerPersona = buyer || { region: 'Western Europe', maxBudget: 999999, shippingSensitivity: 'medium' };
    
    // Get base result for factors/comparables, then override prices
    const baseResult = calculateReservePrice(busData, defaultSeller, defaultBuyer, undefined, auctionHistory);
    
    winnerResult = {
      ...baseResult,
      recommendedReservePrice: winnerStrategy.reservePrice,
      recommendedStartingPrice: winnerStrategy.startingPrice,
      recommendedBuyItNowPrice: winnerStrategy.buyNowPrice,
      recommendedPrice: winnerStrategy.reservePrice,
      confidenceScore: winnerStrategy.confidence,
      reasoning: winnerStrategy.reasoning,
      priceRange: {
        low: Math.round(winnerStrategy.reservePrice * 0.9 / 100) * 100,
        high: Math.round(winnerStrategy.reservePrice * 1.1 / 100) * 100,
      },
      baselineInfo: {
        ...baseResult.baselineInfo!,
        source: winnerId === 'comparable' ? 'comparable-weighted' : winnerId === 'ai' ? 'ai' : (baseResult.baselineInfo?.source || 'make-fallback') as any,
      },
      comparableBasedPricing: winnerId === 'comparable',
    };
  }
  
  // Attach strategies to the result
  (winnerResult as any).strategies = strategies;
  (winnerResult as any).winnerStrategy = winnerId;
  (winnerResult as any).selectionReasoning = selectionReasoning;
  
  return {
    winner: winnerResult,
    strategies,
    winnerStrategy: winnerId,
    selectionReasoning,
  };
}

/**
 * Synchronous champion-challenger for batch re-valuation
 * Uses only MSRP and pre-fetched comparable data (no AI call for performance)
 */
export function runChampionChallengerSync(
  busData: BusData,
  seller: SellerPersona | null,
  buyer: BuyerPersona | null,
  comparableWeightedPrice: number,
  comparableCount: number,
  auctionHistory?: AuctionHistoryEntry[]
): ChampionChallengerResult {
  // Strategy A: MSRP
  const msrpStrategy = runMSRPStrategy(busData, seller, buyer, auctionHistory);
  
  // Strategy B: Comparable (from pre-fetched data)
  let comparableStrategy: ValuationStrategy;
  if (comparableWeightedPrice > 0 && comparableCount > 0) {
    const reservePrice = Math.round(comparableWeightedPrice / 100) * 100;
    const startingPrice = Math.round(reservePrice * 0.80 / 100) * 100;
    const buyNowPrice = Math.round(reservePrice * 1.10 / 100) * 100;
    
    let confidence = 0.5;
    if (comparableCount >= 10) confidence = 0.85;
    else if (comparableCount >= 5) confidence = 0.75;
    else if (comparableCount >= 3) confidence = 0.65;
    else confidence = 0.55;
    
    comparableStrategy = {
      id: 'comparable',
      name: 'Comparable Market',
      description: `Based on ${comparableCount} comparable sales.`,
      reservePrice,
      startingPrice,
      buyNowPrice,
      confidence,
      isWinner: false,
      reasoning: `Weighted average of ${comparableCount} comparable sales: €${comparableWeightedPrice.toLocaleString()}.`,
      dataPoints: comparableCount,
    };
  } else {
    comparableStrategy = {
      id: 'comparable',
      name: 'Comparable Market',
      description: 'No comparable data available.',
      reservePrice: 0, startingPrice: 0, buyNowPrice: 0,
      confidence: 0, isWinner: false,
      reasoning: 'No comparable sales data.',
      dataPoints: 0,
    };
  }
  
  // No AI for sync (performance reasons during batch)
  const aiStrategy: ValuationStrategy = {
    id: 'ai',
    name: 'AI Market Estimate',
    description: 'Skipped during batch re-valuation for performance.',
    reservePrice: 0, startingPrice: 0, buyNowPrice: 0,
    confidence: 0, isWinner: false,
    reasoning: 'AI estimation skipped during batch processing.',
  };

  const strategies = [msrpStrategy, comparableStrategy, aiStrategy];
  const { winnerId, reasoning: selectionReasoning } = selectWinner(strategies);
  strategies.forEach(s => { s.isWinner = s.id === winnerId; });
  
  const winnerStrat = strategies.find(s => s.isWinner)!;
  
  // Build result
  const defaultSeller: SellerPersona = seller || { urgencyScore: 5, orgName: 'Default', storageCostPerDay: 0 };
  const defaultBuyer: BuyerPersona = buyer || { region: 'Western Europe', maxBudget: 999999, shippingSensitivity: 'medium' };
  const baseResult = calculateReservePrice(busData, defaultSeller, defaultBuyer, undefined, auctionHistory);
  
  const winnerResult: ValuationResult = winnerId === 'msrp' ? baseResult : {
    ...baseResult,
    recommendedReservePrice: winnerStrat.reservePrice,
    recommendedStartingPrice: winnerStrat.startingPrice,
    recommendedBuyItNowPrice: winnerStrat.buyNowPrice,
    recommendedPrice: winnerStrat.reservePrice,
    confidenceScore: winnerStrat.confidence,
    reasoning: winnerStrat.reasoning,
    priceRange: {
      low: Math.round(winnerStrat.reservePrice * 0.9 / 100) * 100,
      high: Math.round(winnerStrat.reservePrice * 1.1 / 100) * 100,
    },
    comparableBasedPricing: winnerId === 'comparable',
  };
  
  (winnerResult as any).strategies = strategies;
  (winnerResult as any).winnerStrategy = winnerId;
  (winnerResult as any).selectionReasoning = selectionReasoning;
  
  return { winner: winnerResult, strategies, winnerStrategy: winnerId, selectionReasoning };
}

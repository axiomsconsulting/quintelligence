/**
 * Fleet Valuation Calculator
 * 
 * Handles multi-bus valuations with fleet discounts for bulk sales.
 * 
 * @module valuation-engine/fleet-calculator
 */

import {
  calculateReservePrice,
  BusData,
  SellerPersona,
  BuyerPersona,
  ValuationResult,
  AuctionHistoryEntry,
} from './calculator';

// Fleet discount tiers based on quantity
const FLEET_DISCOUNT_TIERS = [
  { minCount: 10, discount: 0.08 },  // 8% discount for 10+ buses
  { minCount: 6, discount: 0.05 },   // 5% discount for 6-9 buses
  { minCount: 3, discount: 0.03 },   // 3% discount for 3-5 buses
  { minCount: 2, discount: 0.02 },   // 2% discount for 2 buses
] as const;

export interface FleetBusEntry {
  busId: string;
  busData: BusData;
  auctionHistory?: AuctionHistoryEntry[];
}

export interface FleetValuationResult {
  buses: Array<{
    busId: string;
    busData: BusData;
    individualValuation: ValuationResult;
  }>;
  fleetSummary: {
    totalReservePrice: number;
    totalStartingPrice: number;
    totalBuyItNowPrice: number;
    averagePricePerUnit: number;
    busCount: number;
    fleetDiscountPercent: number;
    fleetDiscountAmount: number;
    fleetDiscountedTotal: number;
    fleetDiscountedPerUnit: number;
    confidenceScore: number;
    reasoning: string;
    priceRange: {
      low: number;
      high: number;
    };
  };
  timestamp: Date;
}

/**
 * Get the fleet discount percentage based on bus count
 */
export function getFleetDiscountPercent(busCount: number): number {
  for (const tier of FLEET_DISCOUNT_TIERS) {
    if (busCount >= tier.minCount) {
      return tier.discount;
    }
  }
  return 0;
}

/**
 * Calculate fleet valuation for multiple buses
 * 
 * This function:
 * 1. Calculates individual valuations for each bus
 * 2. Sums the totals
 * 3. Applies fleet discount based on quantity
 * 4. Generates combined reasoning
 */
export function calculateFleetValuation(
  buses: FleetBusEntry[],
  sellerPersona?: SellerPersona,
  buyerPersona?: BuyerPersona,
): FleetValuationResult {
  if (buses.length === 0) {
    return {
      buses: [],
      fleetSummary: {
        totalReservePrice: 0,
        totalStartingPrice: 0,
        totalBuyItNowPrice: 0,
        averagePricePerUnit: 0,
        busCount: 0,
        fleetDiscountPercent: 0,
        fleetDiscountAmount: 0,
        fleetDiscountedTotal: 0,
        fleetDiscountedPerUnit: 0,
        confidenceScore: 0,
        reasoning: 'No buses selected for fleet valuation.',
        priceRange: { low: 0, high: 0 },
      },
      timestamp: new Date(),
    };
  }

  // Default personas if not provided
  const defaultSellerPersona: SellerPersona = {
    orgName: 'Fleet Seller',
    urgencyScore: 5,
    storageCostPerDay: 15,
  };
  
  const defaultBuyerPersona: BuyerPersona = {
    region: 'Local EU',
    maxBudget: 500000,
    shippingSensitivity: 'medium',
  };
  
  const seller = sellerPersona || defaultSellerPersona;
  const buyer = buyerPersona || defaultBuyerPersona;

  // Calculate individual valuations
  const busValuations = buses.map((entry) => {
    const valuation = calculateReservePrice(
      entry.busData,
      seller,
      buyer,
      undefined,
      entry.auctionHistory
    );
    
    return {
      busId: entry.busId,
      busData: entry.busData,
      individualValuation: valuation,
    };
  });

  // Sum totals
  const totalReservePrice = busValuations.reduce(
    (sum, v) => sum + v.individualValuation.recommendedReservePrice,
    0
  );
  const totalStartingPrice = busValuations.reduce(
    (sum, v) => sum + v.individualValuation.recommendedStartingPrice,
    0
  );
  const totalBuyItNowPrice = busValuations.reduce(
    (sum, v) => sum + v.individualValuation.recommendedBuyItNowPrice,
    0
  );

  const busCount = buses.length;
  const averagePricePerUnit = Math.round(totalReservePrice / busCount);

  // Calculate fleet discount
  const fleetDiscountPercent = getFleetDiscountPercent(busCount);
  const fleetDiscountAmount = Math.round(totalReservePrice * fleetDiscountPercent);
  const fleetDiscountedTotal = totalReservePrice - fleetDiscountAmount;
  const fleetDiscountedPerUnit = Math.round(fleetDiscountedTotal / busCount);

  // Calculate combined confidence (weighted average)
  const totalConfidenceWeight = busValuations.reduce(
    (sum, v) => sum + v.individualValuation.confidenceScore * v.individualValuation.recommendedReservePrice,
    0
  );
  const confidenceScore = totalReservePrice > 0 
    ? totalConfidenceWeight / totalReservePrice 
    : 0;

  // Calculate price range
  const lowTotal = busValuations.reduce(
    (sum, v) => sum + v.individualValuation.priceRange.low,
    0
  );
  const highTotal = busValuations.reduce(
    (sum, v) => sum + v.individualValuation.priceRange.high,
    0
  );

  // Generate combined reasoning
  const uniqueMakes = [...new Set(buses.map(b => b.busData.make))];
  const uniqueModels = [...new Set(buses.map(b => b.busData.model))];
  const years = buses.map(b => b.busData.year).sort();
  const yearRange = years.length > 1 
    ? `${years[0]}-${years[years.length - 1]}` 
    : `${years[0]}`;
  
  const scrapCount = busValuations.filter(
    v => v.individualValuation.assetCategory === 'scrap'
  ).length;

  let reasoning = `Fleet valuation for ${busCount} ${uniqueMakes.join('/')} ${uniqueModels.join('/')} buses (${yearRange}). `;
  reasoning += `Combined reserve: €${totalReservePrice.toLocaleString()} (avg €${averagePricePerUnit.toLocaleString()}/unit). `;
  
  if (fleetDiscountPercent > 0) {
    reasoning += `Bulk sale discount of ${(fleetDiscountPercent * 100).toFixed(0)}% applied, saving €${fleetDiscountAmount.toLocaleString()}. `;
    reasoning += `Recommended fleet price: €${fleetDiscountedTotal.toLocaleString()} (€${fleetDiscountedPerUnit.toLocaleString()}/unit). `;
  }
  
  if (scrapCount > 0) {
    reasoning += `Note: ${scrapCount} bus(es) categorized as scrap assets. `;
  }

  return {
    buses: busValuations,
    fleetSummary: {
      totalReservePrice,
      totalStartingPrice,
      totalBuyItNowPrice,
      averagePricePerUnit,
      busCount,
      fleetDiscountPercent,
      fleetDiscountAmount,
      fleetDiscountedTotal,
      fleetDiscountedPerUnit,
      confidenceScore,
      reasoning,
      priceRange: {
        low: lowTotal - Math.round(lowTotal * fleetDiscountPercent),
        high: highTotal - Math.round(highTotal * fleetDiscountPercent),
      },
    },
    timestamp: new Date(),
  };
}

/**
 * Group buses by make/model/year for fleet suggestions
 */
export function groupBusesForFleet(
  buses: Array<{ id: string; make: string; model: string; year: number }>
): Map<string, typeof buses> {
  const groups = new Map<string, typeof buses>();
  
  for (const bus of buses) {
    const key = `${bus.make}|${bus.model}|${bus.year}`;
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(bus);
  }
  
  return groups;
}

/**
 * Get fleet grouping suggestions based on inventory
 */
export function getFleetSuggestions(
  buses: Array<{ id: string; make: string; model: string; year: number }>
): Array<{
  key: string;
  make: string;
  model: string;
  year: number;
  count: number;
  busIds: string[];
}> {
  const groups = groupBusesForFleet(buses);
  const suggestions: ReturnType<typeof getFleetSuggestions> = [];
  
  for (const [key, groupBuses] of groups.entries()) {
    if (groupBuses.length >= 2) {
      const [make, model, year] = key.split('|');
      suggestions.push({
        key,
        make,
        model,
        year: parseInt(year),
        count: groupBuses.length,
        busIds: groupBuses.map(b => b.id),
      });
    }
  }
  
  // Sort by count descending
  suggestions.sort((a, b) => b.count - a.count);
  
  return suggestions;
}

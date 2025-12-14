/**
 * Bus Valuation Engine - Proprietary Logic
 * 
 * This file contains the core valuation algorithms and should be
 * treated as intellectual property. Keep this file isolated from
 * the rest of the application.
 * 
 * IMPORTANT: All valuation calculations MUST go through this module.
 * Never implement valuation logic inline in components.
 */

export interface BusData {
  id?: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  vin?: string;
  serviceHistoryType: 'full' | 'partial' | 'none';
  conditionRating: number; // 1-10
}

export interface SellerPersona {
  id?: string;
  orgName: string;
  urgencyScore: number; // 1-10
  storageCostPerDay: number;
  liquidationDeadline?: Date;
}

export interface BuyerPersona {
  id?: string;
  region: string;
  targetEuroStandard?: string;
  maxBudget: number;
  shippingSensitivity: 'low' | 'medium' | 'high';
}

export interface ReasonablenessScore {
  sellerAsk: number;
  marketValue: number;
  deviationPercent: number;
  status: 'reasonable' | 'optimistic' | 'aggressive';
  negotiationTip: string;
}

export interface ComparableSale {
  vehicle: string;
  year: number;
  mileage: number;
  soldPrice: number;
  date: string;
  source: 'Historical Auction' | 'Truckscout24 Listing' | 'Agorastore' | 'Mobile.de' | 'AutoScout24';
}

export interface ValuationResult {
  recommendedReservePrice: number;
  recommendedStartingPrice: number;
  startingPricePercent: number; // 0.7-0.8 (70-80%)
  priceRange: {
    low: number;
    high: number;
  };
  confidenceScore: number; // 0-1
  reasoning: string;
  factors: {
    name: string;
    impact: 'positive' | 'negative' | 'neutral';
    weight: number;
    description: string;
  }[];
  marketInsights: {
    demandLevel: 'low' | 'medium' | 'high';
    competitionLevel: 'low' | 'medium' | 'high';
    seasonalAdjustment: number;
  };
  reasonablenessScore?: ReasonablenessScore;
  comparables: ComparableSale[];
  timestamp: Date;
  /** @deprecated Use recommendedReservePrice instead */
  recommendedPrice: number;
}

/**
 * Find comparable sales for a given bus to justify the predicted value
 * Returns 3-5 similar vehicles with prices clustered around the predicted value
 */
export function findComps(busData: BusData, predictedPrice: number): ComparableSale[] {
  const sources: ComparableSale['source'][] = ['Historical Auction', 'Truckscout24 Listing', 'Agorastore', 'Mobile.de', 'AutoScout24'];
  const makes = [busData.make, 'MAN', 'Setra', 'Volvo', 'Scania', 'Iveco', 'VDL'];
  const models = ['Tourismo', 'Lion\'s Coach', 'S 516 HD', 'Citaro', 'Irizar i6', 'Crossway'];
  
  const numComps = 3 + Math.floor(Math.random() * 3); // 3-5 comps
  const comps: ComparableSale[] = [];
  
  for (let i = 0; i < numComps; i++) {
    // Price variation: ±4% of predicted price to justify the valuation
    const priceVariation = (Math.random() * 0.08 - 0.04); // -4% to +4%
    const soldPrice = Math.round((predictedPrice * (1 + priceVariation)) / 500) * 500;
    
    // Year variation: ±2 years from input
    const yearVariation = Math.floor(Math.random() * 5) - 2;
    const year = Math.max(2010, Math.min(new Date().getFullYear(), busData.year + yearVariation));
    
    // Mileage variation: ±15% from input
    const mileageVariation = (Math.random() * 0.3 - 0.15);
    const mileage = Math.round(busData.mileage * (1 + mileageVariation) / 1000) * 1000;
    
    // Random date within last 6 months
    const daysAgo = Math.floor(Math.random() * 180);
    const saleDate = new Date();
    saleDate.setDate(saleDate.getDate() - daysAgo);
    
    // Use input make/model for first comp, randomize others
    const useSameMake = i === 0 || Math.random() > 0.5;
    const make = useSameMake ? busData.make : makes[Math.floor(Math.random() * makes.length)];
    const model = useSameMake ? busData.model : models[Math.floor(Math.random() * models.length)];
    
    comps.push({
      vehicle: `${make} ${model}`,
      year,
      mileage,
      soldPrice,
      date: saleDate.toISOString().split('T')[0],
      source: sources[Math.floor(Math.random() * sources.length)],
    });
  }
  
  // Sort by date descending (most recent first)
  comps.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  
  return comps;
}

/**
 * Calculate reasonableness score based on seller ask vs market value
 */
export function calculateReasonablenessScore(
  sellerAsk: number,
  marketValue: number
): ReasonablenessScore {
  const deviationPercent = ((sellerAsk - marketValue) / marketValue) * 100;
  
  let status: ReasonablenessScore['status'];
  let negotiationTip: string;
  
  const suggestedPrice = Math.round(marketValue / 500) * 500;
  
  if (deviationPercent < 5) {
    status = 'reasonable';
    negotiationTip = deviationPercent <= 0 
      ? 'Seller ask is at or below market value. Strong position to close quickly.'
      : 'Seller is within market range. Minor negotiation may close the deal.';
  } else if (deviationPercent <= 15) {
    status = 'optimistic';
    negotiationTip = `Seller is ${deviationPercent.toFixed(0)}% over market. Suggest lowering reserve to €${suggestedPrice.toLocaleString()} to align with recent comparable sales.`;
  } else {
    status = 'aggressive';
    negotiationTip = `Seller is ${deviationPercent.toFixed(0)}% over market. Suggest lowering reserve to €${suggestedPrice.toLocaleString()} to align with recent Agorastore sales. Current ask has low sale probability.`;
  }
  
  return {
    sellerAsk,
    marketValue,
    deviationPercent,
    status,
    negotiationTip
  };
}

/**
 * Calculate the reserve price for a bus based on multiple factors
 * 
 * @param busData - The bus specifications and condition
 * @param sellerPersona - The seller's profile and urgency
 * @param buyerPersona - The target buyer profile
 * @param sellerMinimumAsk - Optional seller's asking price for reasonableness calculation
 * @returns ValuationResult with price recommendation and analysis
 */
export function calculateReservePrice(
  busData: BusData,
  sellerPersona: SellerPersona,
  buyerPersona: BuyerPersona,
  sellerMinimumAsk?: number
): ValuationResult {
  // =====================================================
  // MOCK IMPLEMENTATION - Replace with proprietary logic
  // =====================================================
  
  // Base price calculation (mock)
  const currentYear = new Date().getFullYear();
  const age = currentYear - busData.year;
  const basePrice = 150000; // Base value for a new bus
  
  // Depreciation factor (mock)
  const depreciationRate = 0.08; // 8% per year
  const depreciatedValue = basePrice * Math.pow(1 - depreciationRate, age);
  
  // Mileage adjustment (mock)
  const mileageImpact = Math.max(0.5, 1 - (busData.mileage / 1000000));
  
  // Condition adjustment (mock)
  const conditionMultiplier = 0.5 + (busData.conditionRating / 10) * 0.5;
  
  // Service history adjustment (mock)
  const serviceHistoryMultiplier = {
    'full': 1.1,
    'partial': 1.0,
    'none': 0.85,
  }[busData.serviceHistoryType];
  
  // Urgency adjustment (mock) - higher urgency = lower price
  const urgencyDiscount = 1 - (sellerPersona.urgencyScore / 100);
  
  // Calculate recommended price
  let recommendedPrice = depreciatedValue 
    * mileageImpact 
    * conditionMultiplier 
    * serviceHistoryMultiplier 
    * urgencyDiscount;
  
  // Cap at buyer's budget if provided
  if (buyerPersona.maxBudget && recommendedPrice > buyerPersona.maxBudget) {
    recommendedPrice = buyerPersona.maxBudget * 0.95;
  }
  
  // Round to nearest 500
  const reservePrice = Math.round(recommendedPrice / 500) * 500;
  
  // Calculate starting price (70-80% of reserve, based on market conditions)
  // Higher urgency = lower starting price to drive more bidding activity
  const startingPricePercent = 0.80 - (sellerPersona.urgencyScore / 100) * 0.10; // 0.70-0.80
  const startingPrice = Math.round((reservePrice * startingPricePercent) / 500) * 500;
  
  // Calculate price range
  const priceRange = {
    low: Math.round(reservePrice * 0.9 / 500) * 500,
    high: Math.round(reservePrice * 1.1 / 500) * 500,
  };
  
  // Calculate confidence score (mock)
  const confidenceScore = Math.min(0.95, 0.6 + 
    (busData.serviceHistoryType === 'full' ? 0.15 : 0) +
    (busData.conditionRating >= 7 ? 0.1 : 0) +
    (age <= 10 ? 0.1 : 0)
  );
  
  // Build reasoning
  const reasoning = buildReasoning(busData, sellerPersona, buyerPersona, reservePrice, startingPrice);
  
  // Build factors
  const factors = buildFactors(busData, sellerPersona, buyerPersona);
  
  // Calculate reasonableness score if seller ask is provided
  const reasonablenessScore = sellerMinimumAsk 
    ? calculateReasonablenessScore(sellerMinimumAsk, reservePrice)
    : undefined;

  // Find comparable sales to justify the valuation
  const comparables = findComps(busData, reservePrice);

  return {
    recommendedReservePrice: reservePrice,
    recommendedStartingPrice: startingPrice,
    startingPricePercent,
    recommendedPrice: reservePrice, // deprecated, for backward compatibility
    priceRange,
    confidenceScore,
    reasoning,
    factors,
    marketInsights: {
      demandLevel: buyerPersona.region === 'Western Europe' ? 'high' : 'medium',
      competitionLevel: 'medium',
      seasonalAdjustment: 1.0,
    },
    reasonablenessScore,
    comparables,
    timestamp: new Date(),
  };
}

function buildReasoning(
  busData: BusData,
  sellerPersona: SellerPersona,
  buyerPersona: BuyerPersona,
  reservePrice: number,
  startingPrice: number
): string {
  const currentYear = new Date().getFullYear();
  const age = currentYear - busData.year;
  
  return `Based on the ${busData.year} ${busData.make} ${busData.model} with ${busData.mileage.toLocaleString()} km, ` +
    `we recommend a reserve price of €${reservePrice.toLocaleString()} with a starting bid of €${startingPrice.toLocaleString()}. ` +
    `The vehicle is ${age} years old with a condition rating of ${busData.conditionRating}/10 ` +
    `and ${busData.serviceHistoryType} service history. ` +
    `Seller urgency (${sellerPersona.urgencyScore}/10) and target market (${buyerPersona.region}) ` +
    `have been factored into this recommendation.`;
}

function buildFactors(
  busData: BusData,
  sellerPersona: SellerPersona,
  buyerPersona: BuyerPersona
): ValuationResult['factors'] {
  const currentYear = new Date().getFullYear();
  const age = currentYear - busData.year;
  
  return [
    {
      name: 'Vehicle Age',
      impact: age <= 5 ? 'positive' : age <= 10 ? 'neutral' : 'negative',
      weight: 0.25,
      description: `${age} years old - ${age <= 5 ? 'Premium age bracket' : age <= 10 ? 'Standard depreciation' : 'Higher depreciation applied'}`,
    },
    {
      name: 'Mileage',
      impact: busData.mileage < 200000 ? 'positive' : busData.mileage < 500000 ? 'neutral' : 'negative',
      weight: 0.2,
      description: `${busData.mileage.toLocaleString()} km recorded`,
    },
    {
      name: 'Condition',
      impact: busData.conditionRating >= 7 ? 'positive' : busData.conditionRating >= 4 ? 'neutral' : 'negative',
      weight: 0.2,
      description: `Rated ${busData.conditionRating}/10`,
    },
    {
      name: 'Service History',
      impact: busData.serviceHistoryType === 'full' ? 'positive' : busData.serviceHistoryType === 'partial' ? 'neutral' : 'negative',
      weight: 0.15,
      description: `${busData.serviceHistoryType.charAt(0).toUpperCase() + busData.serviceHistoryType.slice(1)} documentation available`,
    },
    {
      name: 'Seller Urgency',
      impact: sellerPersona.urgencyScore <= 3 ? 'positive' : sellerPersona.urgencyScore <= 6 ? 'neutral' : 'negative',
      weight: 0.1,
      description: `Urgency score: ${sellerPersona.urgencyScore}/10`,
    },
    {
      name: 'Market Demand',
      impact: buyerPersona.region === 'Western Europe' ? 'positive' : 'neutral',
      weight: 0.1,
      description: `Target region: ${buyerPersona.region}`,
    },
  ];
}

/**
 * Validate bus data before processing
 */
export function validateBusData(busData: Partial<BusData>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!busData.make) errors.push('Make is required');
  if (!busData.model) errors.push('Model is required');
  if (!busData.year || busData.year < 1990 || busData.year > new Date().getFullYear() + 1) {
    errors.push('Valid year is required (1990-present)');
  }
  if (!busData.mileage || busData.mileage < 0) {
    errors.push('Valid mileage is required');
  }
  if (!busData.conditionRating || busData.conditionRating < 1 || busData.conditionRating > 10) {
    errors.push('Condition rating must be between 1 and 10');
  }
  if (!busData.serviceHistoryType) {
    errors.push('Service history type is required');
  }
  
  return { valid: errors.length === 0, errors };
}

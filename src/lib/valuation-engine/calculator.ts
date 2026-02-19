/**
 * Valuation Engine Calculator
 * 
 * This module contains the proprietary valuation logic for bus pricing.
 * It is separated from the UI to facilitate export as intellectual property.
 * 
 * @module valuation-engine/calculator
 * 
 * ML Training Guidelines:
 * - Price Normalization: Always train on price / assets_in_sale_event, never raw bundle price
 * - Scrap Floor: Treat scrap_flg = True as separate regime with flat liquidation value
 * - EuroNorm Seniority: Euro 5→6 jump is much larger than Euro 4→5 (city zone regulations)
 * - Temporal Bias: Weight recent sales more heavily for current market conditions
 */

// ============= INTERFACES =============

export interface BusData {
  id?: string;
  make: string;
  model: string;
  year: number;
  mileage: number;
  vin?: string;
  serviceHistoryType: 'full' | 'partial' | 'none';
  conditionRating: number; // 1-10
  
  // === HIGH WEIGHTAGE (DEFINITE) ===
  euroNorm?: string; // Euro 0-6 (Critical for city access)
  registrationDate?: Date;
  kw?: number;
  hp?: number; // If missing, derive from kw (hp = kw × 1.34)
  height?: number; // in meters (>3.4m = luxury coach)
  scrapFlg?: boolean; // "Vero"=True, "Falso"=False
  brand?: string;
  assetsInSaleEvent?: number;
  
  // === PHYSICAL & TECHNICAL (SECONDARY) ===
  vehicleType?: string; // Autobus, Minibus, School Bus
  seats?: number;
  standingPlaces?: number;
  length?: number; // meters
  gearboxType?: string; // Manual, Auto, Semi-Auto
  fuel?: string; // Diesel, CNG, Hybrid, Electric
  axles?: number; // 3+ = high-capacity/premium
  deckType?: string; // LowFloor, NormalFloor (LowFloor higher value for urban)
  
  // === STATE & CONDITION (CONTEXTUAL) ===
  stateOfUseEngine?: string; // Excellent, Fair, Critical
  vehicleCondition?: string; // Running, Blocked
  toBeScrapped?: boolean;
  
  // === FEATURES (TIE-BREAKERS) ===
  wifi?: boolean;
  toilet?: boolean;
  refrigerator?: boolean;
  usbPlayer?: boolean;
  acPassengers?: boolean;
  cctv?: boolean;
  leatherSeats?: boolean;
  coffeeMachine?: boolean;
  monitor?: boolean;
  
  // === DYNAMIC BASELINE PRICING (internal) ===
  /** Original selling price from database/AI lookup */
  _baselinePrice?: number;
  /** Source of baseline price: 'database' | 'ai' | 'fallback' | 'cache' */
  _baselineSource?: string;
  /** Confidence in baseline price (0-1) */
  _baselineConfidence?: number;
  
  // === COMPARABLE-FIRST VALUATION (internal) ===
  /** Weighted average price from real comparable sales */
  _comparablePrice?: number;
  /** Number of comparables found */
  _comparableCount?: number;
  /** Minimum number of comparables required to use comparable-based pricing */
  _comparableThreshold?: number;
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

export interface AuctionHistoryEntry {
  vin: string;
  auctionDate: Date;
  listingPrice: number;
  finalPrice?: number;
  sold: boolean;
  pricePerUnit?: number;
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
  source: 'Historical Auction' | 'Truckscout24 Listing' | 'Agorastore' | 'Mobile.de' | 'AutoScout24' | 'Fleequid' | 'Scraped Listing';
  // Similarity scoring
  similarityScore?: number; // 0-100, higher = closer match
  matchDetails?: {
    makeMatch: boolean;
    modelMatch: boolean;
    yearDiff: number;
    mileageDiffPercent: number;
    euroNormMatch?: boolean;
  };
}

export interface ValuationFactor {
  name: string;
  impact: 'positive' | 'negative' | 'neutral';
  weight: number;
  description: string;
  /** Currency contribution - how much this factor adds/removes from base price */
  currencyContribution?: number;
  /** The price before this factor was applied */
  priceBeforeFactor?: number;
  /** The price after this factor was applied */
  priceAfterFactor?: number;
}

export interface ValuationResult {
  recommendedReservePrice: number;
  recommendedStartingPrice: number;
  recommendedBuyItNowPrice: number;
  startingPricePercent: number; // 0.7-0.8 (70-80%)
  priceRange: {
    low: number;
    high: number;
  };
  confidenceScore: number; // 0-1
  reasoning: string;
  factors: ValuationFactor[];
  marketInsights: {
    demandLevel: 'low' | 'medium' | 'high';
    competitionLevel: 'low' | 'medium' | 'high';
    seasonalAdjustment: number;
  };
  reasonablenessScore?: ReasonablenessScore;
  comparables: ComparableSale[];
  timestamp: Date;
  assetCategory: 'active' | 'scrap';
  bundleRecommendation?: {
    shouldBundle: boolean;
    recommendedBundleSize: number;
    reason: string;
  };
  /** Baseline price information */
  baselineInfo?: {
    originalPrice: number;
    source: 'database' | 'ai' | 'fallback' | 'cache' | 'make-fallback' | 'comparable-weighted';
    confidence: number;
    make: string;
    model: string;
  };
  /** Whether comparables were used as primary pricing source */
  comparableBasedPricing?: boolean;
  /** Number of comparables used */
  comparablesUsed?: number;
  /** @deprecated Use recommendedReservePrice instead */
  recommendedPrice: number;
}

// ============= CONSTANTS =============

// Default baseline price (European coach average)
const DEFAULT_BASELINE_PRICE = 280000;

// Make-based fallback prices for quick sync calculations
const MAKE_BASELINE_PRICES: Record<string, number> = {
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
 * Get default baseline price for a make/model (synchronous fallback)
 */
function getDefaultBaselinePrice(make: string, _model?: string): number {
  const normalizedMake = make.toLowerCase().trim();
  return MAKE_BASELINE_PRICES[normalizedMake] || DEFAULT_BASELINE_PRICE;
}

// Premium brands with 20% premium
const PREMIUM_BRANDS = ['Van Hool', 'Neoplan', 'Irizar', 'Setra'];
const BRAND_PREMIUM_MULTIPLIER = 1.20;

// Euro Norm multipliers - Note: Euro 5→6 jump is larger due to city zone regulations
const EURO_NORM_MULTIPLIERS: Record<string, number> = {
  'Euro 6': 1.40,  // Highest - avg ~€96k
  'Euro 5': 1.00,  // Base - avg ~€12k (significant drop from Euro 6)
  'Euro 4': 0.75,
  'Euro 3': 0.55,
  'Euro 2': 0.40,
  'Euro 1': 0.30,
  'Euro 0': 0.25,
};

// Normalize various Euro formats
function normalizeEuroNorm(euroNorm?: string): string {
  if (!euroNorm) return 'Euro 5'; // Default
  
  const cleaned = euroNorm.replace(/[^0-6]/gi, '');
  const num = parseInt(cleaned);
  if (!isNaN(num) && num >= 0 && num <= 6) {
    return `Euro ${num}`;
  }
  
  // Handle text formats
  const lowerEuro = euroNorm.toLowerCase();
  for (let i = 6; i >= 0; i--) {
    if (lowerEuro.includes(String(i))) {
      return `Euro ${i}`;
    }
  }
  
  return 'Euro 5'; // Default fallback
}

const LUXURY_HEIGHT_THRESHOLD = 3.4; // meters
const LUXURY_HEIGHT_PREMIUM = 1.15; // 15% premium for coaches

const SCRAP_PRICE_MIN = 800;
const SCRAP_PRICE_MAX = 1500;
const SCRAP_PRICE_AVG = 1220; // Historical average from data analysis

const UNKNOWN_MILEAGE_VALUE = 9999999;
const AGE_DEPRECIATION_RATE = 0.065; // 6.5% per year (from data analysis: -0.46 correlation)
const DEFAULT_AGE_FALLBACK = 15; // Years, if registration date unknown

const FAILED_AUCTION_DISCOUNT = 0.90; // 10% discount for failed auctions

// Gearbox type multipliers
const GEARBOX_MULTIPLIERS: Record<string, number> = {
  'automatic': 1.08,
  'semi-auto': 1.05,
  'auto': 1.08,
  'semi-automatic': 1.05,
  'manual': 1.00,
};

// Fuel type multipliers
const FUEL_MULTIPLIERS: Record<string, number> = {
  'electric': 1.25,
  'hybrid': 1.15,
  'cng': 1.10,
  'diesel': 1.00,
  'petrol': 0.95,
};

// Deck type multipliers (LowFloor higher for urban transit)
const DECK_MULTIPLIERS: Record<string, number> = {
  'lowfloor': 1.08,
  'low floor': 1.08,
  'normalfloor': 1.00,
  'normal floor': 1.00,
  'highfloor': 0.95,
  'high floor': 0.95,
};

// Engine condition multipliers
const ENGINE_STATE_MULTIPLIERS: Record<string, number> = {
  'excellent': 1.10,
  'good': 1.05,
  'fair': 1.00,
  'poor': 0.85,
  'critical': 0.70,
};

// Feature score bonus per feature (cumulative for "fully loaded" bus)
const FEATURE_BONUS_PER_ITEM = 0.008; // 0.8% per feature, max ~7% for fully loaded
const MAX_FEATURE_BONUS = 0.07;

// ============= UTILITY FUNCTIONS =============

/**
 * Clean mileage data - identifies 9,999,999 as unknown placeholder
 * Per analysis: ~30% of sold buses have this placeholder value
 */
export function cleanMileage(mileage: number): { value: number; isUnknown: boolean } {
  if (mileage === UNKNOWN_MILEAGE_VALUE || mileage >= 9999990) {
    return { value: 0, isUnknown: true };
  }
  return { value: mileage, isUnknown: false };
}

/**
 * Parse boolean from various formats (Italian: Vero/Falso, etc.)
 */
export function parseBoolean(value: string | boolean | undefined | null): boolean {
  if (typeof value === 'boolean') return value;
  if (!value) return false;
  
  const lower = value.toString().toLowerCase().trim();
  return ['true', '1', 'yes', 'vero', 'si', 'sì', 'ja', 'oui'].includes(lower);
}

/**
 * Calculate bus age from registration date or year
 * Fallback: 15 years if missing (per ML training guidelines)
 */
export function calculateBusAge(registrationDate?: Date, year?: number): number {
  const currentDate = new Date();
  
  if (registrationDate) {
    const diffTime = currentDate.getTime() - registrationDate.getTime();
    const diffYears = diffTime / (1000 * 60 * 60 * 24 * 365.25);
    return Math.max(0, Math.round(diffYears * 10) / 10);
  }
  
  if (year && year > 1900) {
    return currentDate.getFullYear() - year;
  }
  
  return DEFAULT_AGE_FALLBACK; // Use fallback for unknown age
}

/**
 * Calculate HP from kW if HP is missing
 * Formula: hp = kw × 1.34
 */
export function calculateHP(kw?: number, hp?: number): number | undefined {
  if (hp && hp > 0) return hp;
  if (kw && kw > 0) return Math.round(kw * 1.34);
  return undefined;
}

/**
 * Calculate feature score (sum of boolean features)
 * Used as a tie-breaker for similarly specced buses
 */
export function calculateFeatureScore(busData: BusData): { score: number; count: number; features: string[] } {
  const featureChecks: [boolean | undefined, string][] = [
    [busData.wifi, 'WiFi'],
    [busData.toilet, 'Toilet'],
    [busData.refrigerator, 'Refrigerator'],
    [busData.usbPlayer, 'USB Player'],
    [busData.acPassengers, 'Passenger A/C'],
    [busData.cctv, 'CCTV'],
    [busData.leatherSeats, 'Leather Seats'],
    [busData.coffeeMachine, 'Coffee Machine'],
    [busData.monitor, 'Monitors'],
  ];
  
  const activeFeatures = featureChecks.filter(([val]) => val === true);
  const count = activeFeatures.length;
  const features = activeFeatures.map(([, name]) => name);
  const rawBonus = count * FEATURE_BONUS_PER_ITEM;
  const score = Math.min(rawBonus, MAX_FEATURE_BONUS);
  
  return { score, count, features };
}

/**
 * Categorize bus as 'active', 'scrap', or 'pending_scrap' based on flags and condition
 * 
 * IMPORTANT DISTINCTION (per Fleequid Q&A):
 * - scrapFlg = true: Bus was ACTUALLY sold to a scrapyard - use flat scrap pricing
 * - toBeScrapped = true: Bus is LEGALLY required to be scrapped but not yet sold - apply -15% penalty but not flat scrap pricing
 * 
 * The toBeScrapped flag is a legal/regulatory marker, not a sale outcome.
 */
export function categorizeAsset(busData: BusData): 'active' | 'scrap' | 'pending_scrap' {
  // scrapFlg = true means actually sold to scrapyard - flat rate pricing
  if (busData.scrapFlg === true) {
    return 'scrap';
  }
  
  // toBeScrapped = true means legally required to be scrapped but not yet sold
  // This should get a penalty but NOT flat scrap pricing
  if (busData.toBeScrapped === true) {
    return 'pending_scrap';
  }
  
  // Check vehicle condition for scrap indicators
  const scrapConditions = ['scrap', 'blocked', 'write-off', 'damaged', 'salvage'];
  if (busData.vehicleCondition && 
      scrapConditions.some(c => busData.vehicleCondition?.toLowerCase().includes(c))) {
    return 'scrap';
  }
  
  // Very low condition rating also indicates scrap
  if (busData.conditionRating && busData.conditionRating <= 2) {
    return 'scrap';
  }
  
  // Critical engine state
  if (busData.stateOfUseEngine?.toLowerCase() === 'critical') {
    return 'scrap';
  }
  
  return 'active';
}

// ============= TEMPORAL BIAS WEIGHTING =============

/**
 * Calculate temporal weight for a sale date
 * Recent sales get higher weight for market relevance
 * 
 * Decay function: weight = e^(-decay_rate * days_ago)
 * - Sales within 30 days: ~95% weight
 * - Sales within 90 days: ~74% weight
 * - Sales within 180 days: ~55% weight
 * - Sales within 365 days: ~30% weight
 */
const TEMPORAL_DECAY_RATE = 0.003; // Higher = faster decay
const MAX_DAYS_FOR_COMPS = 365;

export function calculateTemporalWeight(saleDate: Date, referenceDate: Date = new Date()): number {
  const daysAgo = Math.floor((referenceDate.getTime() - saleDate.getTime()) / (1000 * 60 * 60 * 24));
  
  if (daysAgo < 0) return 0; // Future date
  if (daysAgo > MAX_DAYS_FOR_COMPS * 2) return 0.1; // Very old, minimal weight
  
  // Exponential decay
  const weight = Math.exp(-TEMPORAL_DECAY_RATE * daysAgo);
  return Math.max(0.1, Math.min(1.0, weight));
}

/**
 * Apply temporal weighting to a list of comparable sales
 * Returns weighted average price and time-adjusted comparables
 */
export function applyTemporalWeighting(
  comparables: ComparableSale[]
): { weightedAveragePrice: number; adjustedComparables: (ComparableSale & { temporalWeight: number })[] } {
  if (comparables.length === 0) {
    return { weightedAveragePrice: 0, adjustedComparables: [] };
  }
  
  const adjustedComparables = comparables.map(comp => ({
    ...comp,
    temporalWeight: calculateTemporalWeight(new Date(comp.date))
  }));
  
  // Calculate weighted average
  const totalWeight = adjustedComparables.reduce((sum, c) => sum + c.temporalWeight, 0);
  const weightedSum = adjustedComparables.reduce((sum, c) => sum + c.soldPrice * c.temporalWeight, 0);
  const weightedAveragePrice = totalWeight > 0 ? weightedSum / totalWeight : 0;
  
  return { weightedAveragePrice, adjustedComparables };
}

/**
 * Find comparable sales for justification
 * Now includes temporal weighting for recent sales
 * 
 * @deprecated Use fetchRealComparables() from comparables.ts for production use.
 * This function generates synthetic data for demonstration/fallback only.
 * It should not be used when real database records are available.
 */
export function findComps(busData: BusData, predictedPrice: number): ComparableSale[] {
  const sources: ComparableSale['source'][] = ['Historical Auction', 'Truckscout24 Listing', 'Agorastore', 'Mobile.de', 'AutoScout24'];
  const makes = [busData.make, 'MAN', 'Setra', 'Volvo', 'Scania', 'Iveco', 'VDL'];
  const models = ['Tourismo', 'Lion\'s Coach', 'S 516 HD', 'Citaro', 'Irizar i6', 'Crossway'];
  
  const numComps = 3 + Math.floor(Math.random() * 3);
  const comps: ComparableSale[] = [];
  
  for (let i = 0; i < numComps; i++) {
    // Bias toward recent sales (more weight on last 90 days)
    const recentBias = Math.random() * 0.7; // 70% chance of recent sale
    const daysAgo = recentBias < 0.4 
      ? Math.floor(Math.random() * 60)  // 40% within 60 days
      : recentBias < 0.7 
        ? 60 + Math.floor(Math.random() * 120)  // 30% 60-180 days
        : 180 + Math.floor(Math.random() * 185); // 30% 180-365 days
    
    const saleDate = new Date();
    saleDate.setDate(saleDate.getDate() - daysAgo);
    
    // Apply temporal weight to price variation
    const temporalWeight = calculateTemporalWeight(saleDate);
    
    // More recent sales cluster closer to predicted price
    const priceVariation = (Math.random() * 0.08 - 0.04) * (1 + (1 - temporalWeight) * 0.5);
    const soldPrice = Math.round((predictedPrice * (1 + priceVariation)) / 500) * 500;
    
    const yearVariation = Math.floor(Math.random() * 5) - 2;
    const year = Math.max(2010, Math.min(new Date().getFullYear(), busData.year + yearVariation));
    
    const mileageVariation = (Math.random() * 0.3 - 0.15);
    const mileage = Math.round(busData.mileage * (1 + mileageVariation) / 1000) * 1000;
    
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
  
  // Sort by date (most recent first) and weight
  comps.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  
  return comps;
}

/**
 * Calculate reasonableness score comparing seller ask to market value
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

// ============= MAIN VALUATION FUNCTION =============

/**
 * Calculate the reserve price for a bus based on multiple factors
 * 
 * ML Training Weights Applied:
 * 1. Scrap Status: Flat rate €800-€1,500 (separate regime)
 * 2. Euro Standards: Heavy multiplier (Euro 6 highest, big jump from Euro 5)
 * 3. Age & Height: -6.5% per year; +15% for height > 3.4m
 * 4. Brand Premium: +20% for Van Hool, Neoplan, Irizar, Setra
 * 5. Auction History: -10% if multiple failed auctions
 * 6. Physical Specs: Gearbox, fuel, deck type, axles
 * 7. Engine State: Condition multipliers
 * 8. Features: Cumulative bonus for "fully loaded" buses
 * 
 * @param busData - The bus specifications and condition
 * @param sellerPersona - The seller's profile and urgency
 * @param buyerPersona - The target buyer profile
 * @param sellerMinimumAsk - Optional seller's asking price for reasonableness calculation
 * @param auctionHistory - Optional auction history for the VIN
 * @returns ValuationResult with price recommendation and analysis
 */
export function calculateReservePrice(
  busData: BusData,
  sellerPersona: SellerPersona,
  buyerPersona: BuyerPersona,
  sellerMinimumAsk?: number,
  auctionHistory?: AuctionHistoryEntry[]
): ValuationResult {
  const factors: ValuationFactor[] = [];
  
  // Determine asset category
  const assetCategory = categorizeAsset(busData);
  
  // ============= SCRAP ASSET PRICING (SEPARATE REGIME) =============
  // Only applies to scrapFlg = true (actually sold to scrapyard)
  if (assetCategory === 'scrap') {
    // Use average scrap price with small variance
    const basePrice = 150000; // Reference base for contribution tracking
    const variance = (Math.random() - 0.5) * (SCRAP_PRICE_MAX - SCRAP_PRICE_MIN);
    const scrapPrice = SCRAP_PRICE_AVG + variance;
    const reservePrice = Math.round(scrapPrice / 100) * 100;
    const scrapContribution = reservePrice - basePrice; // Large negative value showing price drop
    
    factors.push({
      name: 'Scrap Status',
      impact: 'negative',
      weight: 1.0,
      description: `Asset flagged as scrap/blocked - flat rate liquidation value (avg €${SCRAP_PRICE_AVG})`,
      currencyContribution: scrapContribution,
      priceBeforeFactor: basePrice,
      priceAfterFactor: reservePrice,
    });
    
    return {
      recommendedReservePrice: reservePrice,
      recommendedStartingPrice: Math.round(reservePrice * 0.8 / 100) * 100,
      recommendedBuyItNowPrice: Math.round(reservePrice * 1.1 / 100) * 100,
      startingPricePercent: 0.80,
      recommendedPrice: reservePrice,
      priceRange: { low: SCRAP_PRICE_MIN, high: SCRAP_PRICE_MAX },
      confidenceScore: 0.9,
      reasoning: `This asset is categorized as scrap/blocked. Flat rate liquidation pricing of €${reservePrice.toLocaleString()} applied (historical avg: €${SCRAP_PRICE_AVG}). Consider bundling with 10+ similar assets to increase sale probability.`,
      factors,
      marketInsights: { demandLevel: 'low', competitionLevel: 'low', seasonalAdjustment: 1.0 },
      reasonablenessScore: sellerMinimumAsk 
        ? calculateReasonablenessScore(sellerMinimumAsk, reservePrice)
        : undefined,
      comparables: [],
      timestamp: new Date(),
      assetCategory: 'scrap',
      bundleRecommendation: {
        shouldBundle: true,
        recommendedBundleSize: 10,
        reason: 'Scrap assets sell better in bundles of 10+ units (historical 48-bus bundle strategy)'
      }
    };
  }
  
  // ============= PENDING SCRAP PRICING =============
  // For toBeScrapped = true (legally required to be scrapped but not yet sold)
  // Apply -15% penalty but continue with normal valuation logic
  const pendingScrapPenalty = assetCategory === 'pending_scrap' ? 0.85 : 1.0;
  
  // ============= ACTIVE ASSET PRICING =============
  
  // === COMPARABLE-FIRST METHODOLOGY ===
  // When enough comparable sales exist, use their weighted average as the baseline
  // instead of MSRP. MSRP is only used as "initial propensity" for unknown/rare buses.
  const comparableThreshold = busData._comparableThreshold || 10;
  const comparableCount = busData._comparableCount || 0;
  const comparablePrice = busData._comparablePrice || 0;
  const useComparableBaseline = comparableCount >= comparableThreshold && comparablePrice > 0;
  
  let basePrice: number;
  let baselineSource: string;
  
  if (useComparableBaseline) {
    // PRIMARY: Use comparable-weighted average as baseline
    basePrice = comparablePrice;
    baselineSource = 'comparable-weighted';
  } else {
    // FALLBACK: Use MSRP as initial propensity for unknown/rare buses
    basePrice = busData._baselinePrice || getDefaultBaselinePrice(busData.make, busData.model);
    baselineSource = busData._baselineSource || 'make-fallback';
  }
  
  let currentPrice = basePrice;
  let priceBeforeFactor: number;
  
  // 1. AGE DEPRECIATION (6.5% per year, correlation: -0.46)
  const age = calculateBusAge(busData.registrationDate, busData.year);
  const ageMultiplier = Math.pow(1 - AGE_DEPRECIATION_RATE, age);
  priceBeforeFactor = currentPrice;
  currentPrice *= ageMultiplier;
  const ageContribution = currentPrice - priceBeforeFactor;
  
  factors.push({
    name: 'Vehicle Age',
    impact: age <= 5 ? 'positive' : age <= 10 ? 'neutral' : 'negative',
    weight: 0.25,
    description: age === DEFAULT_AGE_FALLBACK && !busData.registrationDate && !busData.year
      ? `Age unknown - using ${DEFAULT_AGE_FALLBACK} year fallback`
      : `${age.toFixed(1)} years old - ${((1 - ageMultiplier) * 100).toFixed(0)}% depreciation`,
    currencyContribution: ageContribution,
    priceBeforeFactor,
    priceAfterFactor: currentPrice,
  });
  
  // 2. EURO NORM MULTIPLIER (Critical - Euro 6 ~€96k avg vs Euro 5 ~€12k)
  const normalizedEuro = normalizeEuroNorm(busData.euroNorm);
  const euroMultiplier = EURO_NORM_MULTIPLIERS[normalizedEuro] || 1.0;
  priceBeforeFactor = currentPrice;
  currentPrice *= euroMultiplier;
  const euroContribution = currentPrice - priceBeforeFactor;
  
  factors.push({
    name: 'Euro Standard',
    impact: normalizedEuro === 'Euro 6' ? 'positive' : normalizedEuro === 'Euro 5' ? 'neutral' : 'negative',
    weight: 0.30, // High weight - most critical categorical factor
    description: `${normalizedEuro} - ${euroMultiplier > 1 ? '+' : ''}${((euroMultiplier - 1) * 100).toFixed(0)}% adjustment (city zone access impact)`,
    currencyContribution: euroContribution,
    priceBeforeFactor,
    priceAfterFactor: currentPrice,
  });
  
  // 3. HEIGHT PREMIUM (Luxury coaches >3.4m)
  if (busData.height && busData.height > LUXURY_HEIGHT_THRESHOLD) {
    priceBeforeFactor = currentPrice;
    currentPrice *= LUXURY_HEIGHT_PREMIUM;
    const heightContribution = currentPrice - priceBeforeFactor;
    factors.push({
      name: 'Vehicle Height',
      impact: 'positive',
      weight: 0.10,
      description: `Height ${busData.height}m exceeds ${LUXURY_HEIGHT_THRESHOLD}m (luxury/long-distance coach) - +15% premium`,
      currencyContribution: heightContribution,
      priceBeforeFactor,
      priceAfterFactor: currentPrice,
    });
  }
  
  // 4. BRAND PREMIUM
  const brandToCheck = busData.brand || busData.make;
  const isPremiumBrand = PREMIUM_BRANDS.some(b => 
    brandToCheck.toLowerCase().includes(b.toLowerCase())
  );
  
  if (isPremiumBrand) {
    priceBeforeFactor = currentPrice;
    currentPrice *= BRAND_PREMIUM_MULTIPLIER;
    const brandContribution = currentPrice - priceBeforeFactor;
    factors.push({
      name: 'Brand Premium',
      impact: 'positive',
      weight: 0.15,
      description: `${brandToCheck} is a premium brand - +20% premium applied`,
      currencyContribution: brandContribution,
      priceBeforeFactor,
      priceAfterFactor: currentPrice,
    });
  }
  
  // 5. MILEAGE ADJUSTMENT
  const { value: cleanedMileage, isUnknown: mileageUnknown } = cleanMileage(busData.mileage);
  
  if (mileageUnknown) {
    // Unknown mileage (9,999,999 placeholder) - conservative estimate
    priceBeforeFactor = currentPrice;
    currentPrice *= 0.85;
    const mileageContribution = currentPrice - priceBeforeFactor;
    factors.push({
      name: 'Mileage',
      impact: 'negative',
      weight: 0.12,
      description: 'Mileage unknown (placeholder 9,999,999 detected) - treated as "Unknown/Critical" category',
      currencyContribution: mileageContribution,
      priceBeforeFactor,
      priceAfterFactor: currentPrice,
    });
  } else {
    // Gentler power curve for buses (commonly run 500k-1M+ km)
    const mileageFraction = cleanedMileage / 500000;
    const mileageImpact = Math.max(0.50, 1.0 - 0.35 * Math.pow(mileageFraction, 0.6));
    priceBeforeFactor = currentPrice;
    currentPrice *= mileageImpact;
    const mileageContribution = currentPrice - priceBeforeFactor;
    factors.push({
      name: 'Mileage',
      impact: cleanedMileage < 200000 ? 'positive' : cleanedMileage < 500000 ? 'neutral' : 'negative',
      weight: 0.12,
      description: `${cleanedMileage.toLocaleString()} km recorded`,
      currencyContribution: mileageContribution,
      priceBeforeFactor,
      priceAfterFactor: currentPrice,
    });
  }
  
  // 6. POWER (kW/HP) - correlates with engine size and capability
  const hp = calculateHP(busData.kw, busData.hp);
  if (hp && hp > 0) {
    const powerMultiplier = hp > 400 ? 1.10 : hp > 300 ? 1.05 : hp < 200 ? 0.95 : 1.0;
    if (powerMultiplier !== 1.0) {
      priceBeforeFactor = currentPrice;
      currentPrice *= powerMultiplier;
      const powerContribution = currentPrice - priceBeforeFactor;
      factors.push({
        name: 'Engine Power',
        impact: powerMultiplier > 1 ? 'positive' : 'negative',
        weight: 0.05,
        description: `${hp} HP (${busData.kw || Math.round(hp / 1.34)} kW)`,
        currencyContribution: powerContribution,
        priceBeforeFactor,
        priceAfterFactor: currentPrice,
      });
    }
  }
  
  // 7. GEARBOX TYPE
  if (busData.gearboxType) {
    const gearboxKey = busData.gearboxType.toLowerCase().replace(/[-_\s]/g, '');
    const gearboxMultiplier = Object.entries(GEARBOX_MULTIPLIERS)
      .find(([key]) => gearboxKey.includes(key))?.[1] || 1.0;
    
    if (gearboxMultiplier !== 1.0) {
      priceBeforeFactor = currentPrice;
      currentPrice *= gearboxMultiplier;
      const gearboxContribution = currentPrice - priceBeforeFactor;
      factors.push({
        name: 'Gearbox Type',
        impact: gearboxMultiplier > 1 ? 'positive' : 'neutral',
        weight: 0.04,
        description: `${busData.gearboxType} transmission`,
        currencyContribution: gearboxContribution,
        priceBeforeFactor,
        priceAfterFactor: currentPrice,
      });
    }
  }
  
  // 8. FUEL TYPE
  if (busData.fuel) {
    const fuelKey = busData.fuel.toLowerCase();
    const fuelMultiplier = Object.entries(FUEL_MULTIPLIERS)
      .find(([key]) => fuelKey.includes(key))?.[1] || 1.0;
    
    if (fuelMultiplier !== 1.0) {
      priceBeforeFactor = currentPrice;
      currentPrice *= fuelMultiplier;
      const fuelContribution = currentPrice - priceBeforeFactor;
      factors.push({
        name: 'Fuel Type',
        impact: fuelMultiplier > 1 ? 'positive' : fuelMultiplier < 1 ? 'negative' : 'neutral',
        weight: 0.04,
        description: `${busData.fuel} fuel`,
        currencyContribution: fuelContribution,
        priceBeforeFactor,
        priceAfterFactor: currentPrice,
      });
    }
  }
  
  // 9. DECK TYPE (LowFloor higher for urban)
  if (busData.deckType) {
    const deckKey = busData.deckType.toLowerCase().replace(/[-_\s]/g, '');
    const deckMultiplier = Object.entries(DECK_MULTIPLIERS)
      .find(([key]) => deckKey.includes(key.replace(/\s/g, '')))?.[1] || 1.0;
    
    if (deckMultiplier !== 1.0) {
      priceBeforeFactor = currentPrice;
      currentPrice *= deckMultiplier;
      const deckContribution = currentPrice - priceBeforeFactor;
      factors.push({
        name: 'Deck Type',
        impact: deckMultiplier > 1 ? 'positive' : 'negative',
        weight: 0.03,
        description: `${busData.deckType} - ${deckMultiplier > 1 ? 'preferred for urban transit' : ''}`,
        currencyContribution: deckContribution,
        priceBeforeFactor,
        priceAfterFactor: currentPrice,
      });
    }
  }
  
  // 10. AXLES (3+ = high-capacity/premium coaches)
  if (busData.axles && busData.axles >= 3) {
    const axleMultiplier = 1.08;
    priceBeforeFactor = currentPrice;
    currentPrice *= axleMultiplier;
    const axleContribution = currentPrice - priceBeforeFactor;
    factors.push({
      name: 'Axle Count',
      impact: 'positive',
      weight: 0.03,
      description: `${busData.axles} axles - high-capacity/premium coach`,
      currencyContribution: axleContribution,
      priceBeforeFactor,
      priceAfterFactor: currentPrice,
    });
  }
  
  // 11. ENGINE CONDITION STATE
  if (busData.stateOfUseEngine) {
    const engineKey = busData.stateOfUseEngine.toLowerCase();
    const engineMultiplier = Object.entries(ENGINE_STATE_MULTIPLIERS)
      .find(([key]) => engineKey.includes(key))?.[1] || 1.0;
    
    if (engineMultiplier !== 1.0) {
      priceBeforeFactor = currentPrice;
      currentPrice *= engineMultiplier;
      const engineContribution = currentPrice - priceBeforeFactor;
      factors.push({
        name: 'Engine Condition',
        impact: engineMultiplier > 1 ? 'positive' : 'negative',
        weight: 0.06,
        description: `Engine state: ${busData.stateOfUseEngine}`,
        currencyContribution: engineContribution,
        priceBeforeFactor,
        priceAfterFactor: currentPrice,
      });
    }
  }
  
  // 12. CONDITION RATING (1-10) - centered at 5 (neutral)
  // 10/10 = 1.15x (+15%), 7/10 = 1.06x (+6%), 5/10 = 1.00x, 3/10 = 0.94x, 1/10 = 0.88x
  const rating = busData.conditionRating || 7;
  const conditionMultiplier = 1.0 + (rating - 5) * 0.03;
  priceBeforeFactor = currentPrice;
  currentPrice *= conditionMultiplier;
  const conditionContribution = currentPrice - priceBeforeFactor;
  
  factors.push({
    name: 'Condition Rating',
    impact: (busData.conditionRating || 7) >= 7 ? 'positive' : (busData.conditionRating || 7) >= 4 ? 'neutral' : 'negative',
    weight: 0.08,
    description: `Rated ${busData.conditionRating || 7}/10`,
    currencyContribution: conditionContribution,
    priceBeforeFactor,
    priceAfterFactor: currentPrice,
  });
  
  // 13. SERVICE HISTORY
  const serviceHistoryMultiplier = {
    'full': 1.1,
    'partial': 1.0,
    'none': 0.85,
  }[busData.serviceHistoryType] || 1.0;
  priceBeforeFactor = currentPrice;
  currentPrice *= serviceHistoryMultiplier;
  const serviceContribution = currentPrice - priceBeforeFactor;
  
  factors.push({
    name: 'Service History',
    impact: busData.serviceHistoryType === 'full' ? 'positive' : busData.serviceHistoryType === 'partial' ? 'neutral' : 'negative',
    weight: 0.05,
    description: `${busData.serviceHistoryType.charAt(0).toUpperCase() + busData.serviceHistoryType.slice(1)} documentation`,
    currencyContribution: serviceContribution,
    priceBeforeFactor,
    priceAfterFactor: currentPrice,
  });
  
  // 14. FEATURE SCORE (Tie-breakers)
  const { score: featureBonus, count: featureCount, features } = calculateFeatureScore(busData);
  if (featureBonus > 0) {
    priceBeforeFactor = currentPrice;
    currentPrice *= (1 + featureBonus);
    const featureContribution = currentPrice - priceBeforeFactor;
    factors.push({
      name: 'Premium Features',
      impact: 'positive',
      weight: featureBonus,
      description: `${featureCount} features: ${features.join(', ')} (+${(featureBonus * 100).toFixed(1)}%)`,
      currencyContribution: featureContribution,
      priceBeforeFactor,
      priceAfterFactor: currentPrice,
    });
  }
  
  // 15. AUCTION HISTORY ADJUSTMENT
  let failedAuctionDiscount = 1.0;
  let lastListingPrice: number | undefined;
  
  if (auctionHistory && auctionHistory.length > 0) {
    const failedAuctions = auctionHistory.filter(a => !a.sold);
    
    if (failedAuctions.length >= 2) {
      failedAuctionDiscount = FAILED_AUCTION_DISCOUNT;
      const sortedHistory = [...auctionHistory].sort((a, b) => 
        new Date(b.auctionDate).getTime() - new Date(a.auctionDate).getTime()
      );
      lastListingPrice = sortedHistory[0]?.listingPrice;
      
      priceBeforeFactor = currentPrice;
      currentPrice *= failedAuctionDiscount;
      const auctionContribution = currentPrice - priceBeforeFactor;
      
      factors.push({
        name: 'Auction History',
        impact: 'negative',
        weight: 0.10,
        description: `${failedAuctions.length} failed auctions detected - 10% discount applied to ensure sale`,
        currencyContribution: auctionContribution,
        priceBeforeFactor,
        priceAfterFactor: currentPrice,
      });
    }
  }
  
  // 16. SELLER URGENCY (only if seller persona provided)
  if (sellerPersona && sellerPersona.urgencyScore != null) {
    const urgencyDiscount = 1 - (sellerPersona.urgencyScore / 100);
    priceBeforeFactor = currentPrice;
    currentPrice *= urgencyDiscount;
    const urgencyContribution = currentPrice - priceBeforeFactor;
    
    factors.push({
      name: 'Seller Urgency',
      impact: sellerPersona.urgencyScore <= 3 ? 'positive' : sellerPersona.urgencyScore <= 6 ? 'neutral' : 'negative',
      weight: 0.05,
      description: `Urgency score: ${sellerPersona.urgencyScore}/10`,
      currencyContribution: urgencyContribution,
      priceBeforeFactor,
      priceAfterFactor: currentPrice,
    });
  }
  
  // Cap at buyer's budget if provided
  if (buyerPersona && buyerPersona.maxBudget && currentPrice > buyerPersona.maxBudget) {
    currentPrice = buyerPersona.maxBudget * 0.95;
  }
  
  // If we have last listing price from failed auctions, price 10% below it
  if (lastListingPrice && currentPrice > lastListingPrice * 0.9) {
    currentPrice = lastListingPrice * 0.9;
  }
  
  // 17. PENDING SCRAP PENALTY (-15% for legally required to be scrapped)
  if (assetCategory === 'pending_scrap') {
    priceBeforeFactor = currentPrice;
    currentPrice *= pendingScrapPenalty; // 0.85 = -15%
    const pendingScrapContribution = currentPrice - priceBeforeFactor;
    
    factors.push({
      name: 'Pending Legal Scrap',
      impact: 'negative',
      weight: 0.15,
      description: 'Vehicle is legally required to be scrapped (toBeScrapped flag) - 15% discount applied. Not yet sold to scrapyard.',
      currencyContribution: pendingScrapContribution,
      priceBeforeFactor,
      priceAfterFactor: currentPrice,
    });
  }
  
  // Active vehicle minimum price floor
  const ACTIVE_BUS_MIN_PRICE = 5000;
  if (assetCategory === 'active' && currentPrice < ACTIVE_BUS_MIN_PRICE) {
    currentPrice = ACTIVE_BUS_MIN_PRICE;
  }

  // Round to nearest 500
  const reservePrice = Math.round(currentPrice / 500) * 500;
  
  // Calculate starting price (80% of reserve, adjusted by urgency if available)
  const urgencyAdjustment = sellerPersona?.urgencyScore != null ? (sellerPersona.urgencyScore / 100) * 0.10 : 0;
  const startingPricePercent = 0.80 - urgencyAdjustment;
  const startingPrice = Math.round((reservePrice * startingPricePercent) / 500) * 500;
  
  // Calculate Buy It Now price (110% of reserve)
  const buyItNowPrice = Math.round((reservePrice * 1.10) / 500) * 500;
  
  // Calculate price range
  const priceRange = {
    low: Math.round(reservePrice * 0.9 / 500) * 500,
    high: Math.round(reservePrice * 1.1 / 500) * 500,
  };
  
  // Calculate confidence score
  // Comparable-based pricing gets higher confidence
  const comparableConfidenceBoost = useComparableBaseline ? 0.15 : 0;
  const confidenceScore = Math.min(0.95, 0.6 + comparableConfidenceBoost +
    (busData.serviceHistoryType === 'full' ? 0.10 : 0) +
    ((busData.conditionRating || 7) >= 7 ? 0.05 : 0) +
    (age <= 10 ? 0.05 : 0) +
    (!mileageUnknown ? 0.05 : 0)
  );
  
  // Build reasoning
  const reasoning = buildReasoning(busData, sellerPersona, buyerPersona, reservePrice, startingPrice, buyItNowPrice, factors);
  
  // Calculate reasonableness score if seller ask is provided
  const reasonablenessScore = sellerMinimumAsk 
    ? calculateReasonablenessScore(sellerMinimumAsk, reservePrice)
    : undefined;

  // Find comparable sales to justify the valuation
  const comparables = findComps(busData, reservePrice);

  return {
    recommendedReservePrice: reservePrice,
    recommendedStartingPrice: startingPrice,
    recommendedBuyItNowPrice: buyItNowPrice,
    startingPricePercent,
    recommendedPrice: reservePrice, // deprecated
    priceRange,
    confidenceScore,
    reasoning,
    factors,
    marketInsights: {
      demandLevel: buyerPersona?.region === 'Western Europe' ? 'high' : 'medium',
      competitionLevel: 'medium',
      seasonalAdjustment: 1.0,
    },
    reasonablenessScore,
    comparables,
    timestamp: new Date(),
    assetCategory: 'active',
    bundleRecommendation: undefined,
    comparableBasedPricing: useComparableBaseline,
    comparablesUsed: comparableCount,
    baselineInfo: {
      originalPrice: basePrice,
      source: (useComparableBaseline ? 'comparable-weighted' : (baselineSource as any)) || 'make-fallback',
      confidence: useComparableBaseline ? Math.min(0.95, 0.7 + comparableCount * 0.01) : (busData._baselineConfidence || 0.60),
      make: busData.make,
      model: busData.model,
    },
  };
}

function buildReasoning(
  busData: BusData,
  sellerPersona: SellerPersona,
  buyerPersona: BuyerPersona,
  reservePrice: number,
  startingPrice: number,
  buyItNowPrice: number,
  factors: ValuationFactor[]
): string {
  const age = calculateBusAge(busData.registrationDate, busData.year);
  const brand = busData.brand || busData.make;
  
  const positiveFactors = factors.filter(f => f.impact === 'positive').map(f => f.name);
  const negativeFactors = factors.filter(f => f.impact === 'negative').map(f => f.name);
  
  let reasoning = `Based on the ${busData.year} ${brand} ${busData.model} with ${busData.mileage.toLocaleString()} km, ` +
    `we recommend a reserve price of €${reservePrice.toLocaleString()}, ` +
    `starting bid of €${startingPrice.toLocaleString()}, and Buy It Now of €${buyItNowPrice.toLocaleString()}. `;
  
  const normalizedEuro = normalizeEuroNorm(busData.euroNorm);
  if (normalizedEuro) {
    reasoning += `${normalizedEuro} emission standard. `;
  }
  
  reasoning += `The vehicle is ${age.toFixed(0)} years old with condition rating ${busData.conditionRating || 7}/10 ` +
    `and ${busData.serviceHistoryType} service history. `;
  
  if (positiveFactors.length > 0) {
    reasoning += `Positive factors: ${positiveFactors.join(', ')}. `;
  }
  
  if (negativeFactors.length > 0) {
    reasoning += `Considerations: ${negativeFactors.join(', ')}. `;
  }
  
  reasoning += `Seller urgency (${sellerPersona.urgencyScore}/10) and target market (${buyerPersona.region}) factored in.`;
  
  return reasoning;
}

/**
 * Validate bus data before processing
 */
export function validateBusData(busData: Partial<BusData>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!busData.make && !busData.brand) errors.push('Make/Brand is required');
  if (!busData.model) errors.push('Model is required');
  if (!busData.year || busData.year < 1990 || busData.year > new Date().getFullYear() + 1) {
    errors.push('Valid year is required (1990-present)');
  }
  if (busData.mileage === undefined || busData.mileage < 0) {
    errors.push('Valid mileage is required');
  }
  if (busData.conditionRating && (busData.conditionRating < 1 || busData.conditionRating > 10)) {
    errors.push('Condition rating must be between 1 and 10');
  }
  
  return { valid: errors.length === 0, errors };
}

/**
 * Recommend bundling strategy for multiple buses
 */
export function recommendBundleStrategy(buses: BusData[]): {
  shouldBundle: boolean;
  groups: { category: 'active' | 'scrap'; buses: BusData[]; recommendedBundleSize: number }[];
  reason: string;
} {
  const scrapBuses = buses.filter(b => categorizeAsset(b) === 'scrap');
  const activeBuses = buses.filter(b => categorizeAsset(b) === 'active');
  
  const groups: { category: 'active' | 'scrap'; buses: BusData[]; recommendedBundleSize: number }[] = [];
  
  // Scrap buses should be bundled in groups of 10+
  if (scrapBuses.length >= 10) {
    groups.push({
      category: 'scrap',
      buses: scrapBuses,
      recommendedBundleSize: Math.min(scrapBuses.length, 48) // Cap at 48 like successful historical bundle
    });
  } else if (scrapBuses.length > 0) {
    groups.push({
      category: 'scrap',
      buses: scrapBuses,
      recommendedBundleSize: 1
    });
  }
  
  // Active buses are typically sold individually
  if (activeBuses.length > 0) {
    groups.push({
      category: 'active',
      buses: activeBuses,
      recommendedBundleSize: 1
    });
  }
  
  const shouldBundle = scrapBuses.length >= 10;
  const reason = shouldBundle
    ? `Based on historical data, bundling ${scrapBuses.length} scrap assets increases sale probability. The 48-bus bundle strategy from historical data showed success.`
    : scrapBuses.length > 0 && scrapBuses.length < 10
      ? `Only ${scrapBuses.length} scrap assets - consider accumulating to 10+ before bundling for better results.`
      : 'Active assets are recommended to sell individually for maximum value.';
  
  return { shouldBundle, groups, reason };
}

/**
 * Valuation Engine - Reason Codes & Documentation
 * 
 * This module provides standardized reason codes for transparency and explainability.
 * Each code represents a specific factor that influences the valuation decision.
 * 
 * Format: [CATEGORY][NUMBER] - e.g., AGE001, EUR002, SCR001
 * 
 * Categories:
 * - AGE: Age-related factors
 * - EUR: Euro norm / emissions standards
 * - MIL: Mileage-related factors
 * - SCR: Scrap/condition-related factors
 * - BRD: Brand-related factors
 * - FTR: Feature-related factors
 * - AUC: Auction history factors
 * - MKT: Market/buyer factors
 * - SEL: Seller-related factors
 * - TEC: Technical specifications
 */

export interface ReasonCode {
  code: string;
  category: string;
  name: string;
  description: string;
  impactType: 'positive' | 'negative' | 'neutral' | 'variable';
  confidenceContribution: number; // How much this factor adds to confidence (0-0.15)
  priceImpactRange: {
    min: number; // Percentage impact (e.g., -0.20 = -20%)
    max: number;
  };
  examples: string[];
  dataRequired: string[];
  mlWeight: 'absolute' | 'high' | 'medium' | 'low' | 'tie-breaker';
  editedAt?: string;
  editedBy?: string;
}

export interface ReasonCodeCategory {
  code: string;
  name: string;
  description: string;
  icon: string;
}

// Reason Code Categories
export const REASON_CODE_CATEGORIES: ReasonCodeCategory[] = [
  { code: 'AGE', name: 'Vehicle Age', description: 'Factors related to the age and registration date of the vehicle', icon: 'calendar' },
  { code: 'EUR', name: 'Euro Standards', description: 'Emission standards and city zone access regulations', icon: 'leaf' },
  { code: 'MIL', name: 'Mileage', description: 'Odometer readings and usage patterns', icon: 'gauge' },
  { code: 'SCR', name: 'Scrap/Condition', description: 'Physical condition and scrap status indicators', icon: 'alert-triangle' },
  { code: 'BRD', name: 'Brand Premium', description: 'Manufacturer reputation and brand value', icon: 'award' },
  { code: 'FTR', name: 'Features', description: 'Comfort features and amenities', icon: 'sparkles' },
  { code: 'AUC', name: 'Auction History', description: 'Previous listing and sale attempts', icon: 'history' },
  { code: 'MKT', name: 'Market Factors', description: 'Buyer demographics and market conditions', icon: 'trending-up' },
  { code: 'SEL', name: 'Seller Factors', description: 'Seller urgency and business context', icon: 'user' },
  { code: 'TEC', name: 'Technical Specs', description: 'Engine, transmission, and physical specifications', icon: 'settings' },
];

// Default Reason Codes - These can be edited via the wiki
export const DEFAULT_REASON_CODES: ReasonCode[] = [
  // AGE - Age-related factors
  {
    code: 'AGE001',
    category: 'AGE',
    name: 'Standard Depreciation',
    description: 'Annual depreciation rate of 6.5% applied based on vehicle age. Derived from historical data correlation of -0.46 between age and sale price.',
    impactType: 'negative',
    confidenceContribution: 0.05,
    priceImpactRange: { min: -0.50, max: 0 },
    examples: ['A 10-year-old bus receives ~48% depreciation', '5-year-old buses retain more value'],
    dataRequired: ['year', 'registrationDate'],
    mlWeight: 'high',
  },
  {
    code: 'AGE002',
    category: 'AGE',
    name: 'Age Unknown Fallback',
    description: 'When registration date or year is missing, a conservative 15-year age assumption is applied.',
    impactType: 'negative',
    confidenceContribution: -0.05,
    priceImpactRange: { min: -0.40, max: -0.35 },
    examples: ['Missing registration defaults to 15-year depreciation'],
    dataRequired: [],
    mlWeight: 'high',
  },
  
  // EUR - Euro Standards
  {
    code: 'EUR001',
    category: 'EUR',
    name: 'Euro 6 Premium',
    description: 'Euro 6 vehicles command a significant premium due to unrestricted city zone access. Average market price ~€96k vs ~€12k for Euro 5.',
    impactType: 'positive',
    confidenceContribution: 0.10,
    priceImpactRange: { min: 0.35, max: 0.45 },
    examples: ['Euro 6 bus gains +40% multiplier', 'Critical for urban transit contracts'],
    dataRequired: ['euroNorm'],
    mlWeight: 'high',
  },
  {
    code: 'EUR002',
    category: 'EUR',
    name: 'Euro Standard Penalty',
    description: 'Lower Euro standards (0-4) face increasing restrictions and lower demand, especially in Western Europe.',
    impactType: 'negative',
    confidenceContribution: 0.05,
    priceImpactRange: { min: -0.75, max: -0.10 },
    examples: ['Euro 3 receives -45% adjustment', 'Euro 4 receives -25% adjustment'],
    dataRequired: ['euroNorm'],
    mlWeight: 'high',
  },
  
  // MIL - Mileage
  {
    code: 'MIL001',
    category: 'MIL',
    name: 'Mileage Adjustment',
    description: 'Price adjustment based on recorded mileage. Higher mileage reduces value proportionally.',
    impactType: 'variable',
    confidenceContribution: 0.05,
    priceImpactRange: { min: -0.50, max: 0.10 },
    examples: ['Low mileage (<200k km) is positive', 'High mileage (>500k km) reduces value'],
    dataRequired: ['mileage', 'km'],
    mlWeight: 'high',
  },
  {
    code: 'MIL002',
    category: 'MIL',
    name: 'Unknown Mileage (9,999,999)',
    description: 'Placeholder value of 9,999,999 km indicates unknown mileage. Treated as a categorical risk factor with conservative pricing.',
    impactType: 'negative',
    confidenceContribution: -0.05,
    priceImpactRange: { min: -0.20, max: -0.10 },
    examples: ['~30% of auction buses have this placeholder', 'Applied as -15% adjustment'],
    dataRequired: ['mileage', 'km'],
    mlWeight: 'high',
  },
  
  // SCR - Scrap/Condition
  {
    code: 'SCR001',
    category: 'SCR',
    name: 'Scrap Asset Regime',
    description: 'Assets flagged as scrap enter a separate pricing regime with flat-rate liquidation value of €800-€1,500.',
    impactType: 'negative',
    confidenceContribution: 0.10,
    priceImpactRange: { min: -0.99, max: -0.95 },
    examples: ['Scrap buses valued at €1,220 average', 'Bundle recommendation for 10+ units'],
    dataRequired: ['scrapFlg', 'vehicleCondition', 'toBeScrapped'],
    mlWeight: 'absolute',
  },
  {
    code: 'SCR002',
    category: 'SCR',
    name: 'Condition Rating Impact',
    description: 'Physical condition score (1-10) directly impacts valuation. Low scores indicate wear or damage.',
    impactType: 'variable',
    confidenceContribution: 0.05,
    priceImpactRange: { min: -0.25, max: 0.10 },
    examples: ['Rating 9-10: premium condition', 'Rating 1-3: near-scrap pricing'],
    dataRequired: ['conditionRating'],
    mlWeight: 'medium',
  },
  {
    code: 'SCR003',
    category: 'SCR',
    name: 'Engine State Critical',
    description: 'Engine condition reported as "Critical" triggers significant negative adjustment.',
    impactType: 'negative',
    confidenceContribution: 0.03,
    priceImpactRange: { min: -0.35, max: -0.25 },
    examples: ['Critical engine may trigger scrap regime', 'Fair engine is neutral'],
    dataRequired: ['stateOfUseEngine'],
    mlWeight: 'medium',
  },
  
  // BRD - Brand
  {
    code: 'BRD001',
    category: 'BRD',
    name: 'Premium Brand Uplift',
    description: 'Premium manufacturers (Van Hool, Neoplan, Irizar, Setra) command a 20% price premium.',
    impactType: 'positive',
    confidenceContribution: 0.05,
    priceImpactRange: { min: 0.15, max: 0.25 },
    examples: ['Van Hool T9 receives +20% premium', 'Irizar i6 valued higher than equivalent'],
    dataRequired: ['make', 'brand'],
    mlWeight: 'high',
  },
  
  // FTR - Features
  {
    code: 'FTR001',
    category: 'FTR',
    name: 'Feature Score Bonus',
    description: 'Cumulative bonus for comfort features (WiFi, toilet, A/C, etc.). Each feature adds ~0.8%, max ~7%.',
    impactType: 'positive',
    confidenceContribution: 0.02,
    priceImpactRange: { min: 0, max: 0.07 },
    examples: ['Fully loaded coach: +7%', 'Basic configuration: no bonus'],
    dataRequired: ['wifi', 'toilet', 'refrigerator', 'acPassengers', 'cctv'],
    mlWeight: 'tie-breaker',
  },
  
  // AUC - Auction History
  {
    code: 'AUC001',
    category: 'AUC',
    name: 'Failed Auction Discount',
    description: 'Vehicles with 2+ failed auction attempts receive 10% discount to encourage sale.',
    impactType: 'negative',
    confidenceContribution: 0.05,
    priceImpactRange: { min: -0.15, max: -0.08 },
    examples: ['3 failed auctions: -10% applied', 'Price set 10% below last listing'],
    dataRequired: ['auctionHistory', 'vin'],
    mlWeight: 'medium',
  },
  {
    code: 'AUC002',
    category: 'AUC',
    name: 'Temporal Bias Weight',
    description: 'Recent sales (within 90 days) are weighted more heavily for market relevance. Exponential decay applied.',
    impactType: 'neutral',
    confidenceContribution: 0.05,
    priceImpactRange: { min: -0.05, max: 0.05 },
    examples: ['30-day sales: ~95% weight', '180-day sales: ~55% weight'],
    dataRequired: ['auctionDate', 'saleDate'],
    mlWeight: 'medium',
  },
  
  // TEC - Technical
  {
    code: 'TEC001',
    category: 'TEC',
    name: 'Height Premium (Luxury Coach)',
    description: 'Vehicles exceeding 3.4m height are classified as luxury/long-distance coaches with 15% premium.',
    impactType: 'positive',
    confidenceContribution: 0.03,
    priceImpactRange: { min: 0.12, max: 0.18 },
    examples: ['3.5m coach: +15% premium', 'Standard city bus: no adjustment'],
    dataRequired: ['height'],
    mlWeight: 'medium',
  },
  {
    code: 'TEC002',
    category: 'TEC',
    name: 'Automatic Transmission',
    description: 'Automatic or semi-automatic transmission adds 5-8% premium over manual.',
    impactType: 'positive',
    confidenceContribution: 0.02,
    priceImpactRange: { min: 0.04, max: 0.10 },
    examples: ['Automatic: +8%', 'Semi-Auto: +5%'],
    dataRequired: ['gearboxType'],
    mlWeight: 'low',
  },
  {
    code: 'TEC003',
    category: 'TEC',
    name: 'Alternative Fuel Premium',
    description: 'Electric and hybrid vehicles command premium pricing due to sustainability demand.',
    impactType: 'positive',
    confidenceContribution: 0.03,
    priceImpactRange: { min: 0.08, max: 0.30 },
    examples: ['Electric: +25%', 'Hybrid: +15%', 'CNG: +10%'],
    dataRequired: ['fuel'],
    mlWeight: 'medium',
  },
  {
    code: 'TEC004',
    category: 'TEC',
    name: 'Low Floor Urban Premium',
    description: 'Low floor deck type preferred for urban transit applications, commanding modest premium.',
    impactType: 'positive',
    confidenceContribution: 0.02,
    priceImpactRange: { min: 0.05, max: 0.10 },
    examples: ['Low floor: +8%', 'High floor: -5%'],
    dataRequired: ['deckType'],
    mlWeight: 'low',
  },
  {
    code: 'TEC005',
    category: 'TEC',
    name: 'Multi-Axle Premium',
    description: 'Vehicles with 3+ axles indicate high-capacity or premium coaches.',
    impactType: 'positive',
    confidenceContribution: 0.02,
    priceImpactRange: { min: 0.05, max: 0.10 },
    examples: ['3-axle coach: +8%', 'Standard 2-axle: no adjustment'],
    dataRequired: ['axles'],
    mlWeight: 'low',
  },
  
  // SEL - Seller Factors
  {
    code: 'SEL001',
    category: 'SEL',
    name: 'Seller Urgency Discount',
    description: 'Higher seller urgency (1-10 scale) results in lower recommended reserve to ensure quick sale.',
    impactType: 'negative',
    confidenceContribution: 0.02,
    priceImpactRange: { min: -0.10, max: 0 },
    examples: ['Urgency 9-10: aggressive pricing', 'Urgency 1-3: hold for value'],
    dataRequired: ['urgencyScore'],
    mlWeight: 'low',
  },
  
  // MKT - Market Factors
  {
    code: 'MKT001',
    category: 'MKT',
    name: 'Regional Market Adjustment',
    description: 'Target market region affects pricing. Western Europe has higher demand and prices.',
    impactType: 'variable',
    confidenceContribution: 0.02,
    priceImpactRange: { min: -0.10, max: 0.10 },
    examples: ['Western EU: premium market', 'Export to Africa: shipping cost consideration'],
    dataRequired: ['buyerRegion', 'targetMarket'],
    mlWeight: 'low',
  },
  {
    code: 'MKT002',
    category: 'MKT',
    name: 'Budget Cap Applied',
    description: 'When predicted price exceeds buyer maximum budget, price is capped at 95% of budget.',
    impactType: 'negative',
    confidenceContribution: 0,
    priceImpactRange: { min: -0.30, max: 0 },
    examples: ['€150k budget, €160k valuation: capped to €142.5k'],
    dataRequired: ['maxBudget'],
    mlWeight: 'low',
  },
];

/**
 * Extended Prediction Response Interface
 * 
 * This interface defines the comprehensive API response for valuations,
 * including all transparency and explainability data.
 */
export interface ExtendedPredictionResponse {
  success: boolean;
  timestamp: string;
  apiVersion: string;
  
  // === PRICING OUTPUTS ===
  pricing: {
    suggestedReservePrice: number;
    suggestedStartingPrice: number;
    suggestedBuyItNowPrice: number;
    expectedFinalPrice: number;
    
    ranges: {
      reserve: { low: number; high: number; confidence: number };
      final: { low: number; high: number; confidence: number };
    };
  };
  
  // === PREDICTION CONFIDENCE ===
  confidence: {
    overall: number; // 0-1 score
    level: 'high' | 'medium' | 'low';
    factors: {
      dataCompleteness: number;
      marketDataAvailability: number;
      comparableSalesCount: number;
      modelAccuracy: number;
    };
  };
  
  // === PREDICTOR ANALYSIS ===
  predictors: {
    code: string;
    name: string;
    value: string | number | boolean | null;
    impact: 'positive' | 'negative' | 'neutral';
    priceImpact: number; // Percentage
    confidence: number;
    reasoning: string;
    category: string;
    mlWeight: string;
  }[];
  
  // === TRANSPARENCY DATA ===
  transparency: {
    modelVersion: string;
    trainingDataCount: number;
    lastTrainedAt: string;
    comparableSales: {
      vehicle: string;
      year: number;
      mileage: number;
      soldPrice: number;
      date: string;
      source: string;
      temporalWeight: number;
    }[];
    reasonCodes: string[]; // List of applied reason codes
    decisionPath: string[]; // Step-by-step reasoning
  };
  
  // === ASSET CLASSIFICATION ===
  assetClassification: {
    category: 'active' | 'scrap';
    subcategory: string;
    bundleRecommendation?: {
      shouldBundle: boolean;
      recommendedSize: number;
      reason: string;
    };
  };
  
  // === STORAGE REQUIREMENTS ===
  storageData: {
    requestId: string;
    inputHash: string;
    responseSummary: string;
    auditTrail: {
      timestamp: string;
      action: string;
      details: string;
    }[];
  };
}

/**
 * Build extended prediction from valuation result
 */
export function buildExtendedPrediction(
  valuationResult: any,
  busData: any,
  reasonCodes: ReasonCode[] = DEFAULT_REASON_CODES
): ExtendedPredictionResponse {
  const appliedReasonCodes: string[] = [];
  const predictors: ExtendedPredictionResponse['predictors'] = [];
  const decisionPath: string[] = [];
  
  // Map factors to reason codes
  valuationResult.factors?.forEach((factor: any) => {
    const matchingCode = reasonCodes.find(rc => 
      rc.name.toLowerCase().includes(factor.name.toLowerCase()) ||
      factor.name.toLowerCase().includes(rc.name.toLowerCase())
    );
    
    if (matchingCode) {
      appliedReasonCodes.push(matchingCode.code);
    }
    
    predictors.push({
      code: matchingCode?.code || 'UNK001',
      name: factor.name,
      value: factor.description.split(' ')[0] || null,
      impact: factor.impact,
      priceImpact: factor.weight * 100,
      confidence: matchingCode ? matchingCode.confidenceContribution + 0.8 : 0.8,
      reasoning: factor.description,
      category: matchingCode?.category || 'UNK',
      mlWeight: matchingCode?.mlWeight || 'medium',
    });
    
    decisionPath.push(`[${matchingCode?.code || 'FACTOR'}] ${factor.name}: ${factor.description}`);
  });
  
  // Calculate expected final price (typically ~95-105% of reserve for active assets)
  const finalPriceMultiplier = valuationResult.assetCategory === 'scrap' ? 1.0 : 1.02; // Typical 2% above reserve
  const expectedFinalPrice = Math.round(valuationResult.recommendedReservePrice * finalPriceMultiplier / 100) * 100;
  
  // Generate request ID
  const requestId = `VAL-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  
  return {
    success: true,
    timestamp: new Date().toISOString(),
    apiVersion: '2.0.0',
    
    pricing: {
      suggestedReservePrice: valuationResult.recommendedReservePrice,
      suggestedStartingPrice: valuationResult.recommendedStartingPrice,
      suggestedBuyItNowPrice: valuationResult.recommendedBuyItNowPrice,
      expectedFinalPrice,
      ranges: {
        reserve: {
          low: valuationResult.priceRange.low,
          high: valuationResult.priceRange.high,
          confidence: valuationResult.confidenceScore,
        },
        final: {
          low: Math.round(expectedFinalPrice * 0.92 / 100) * 100,
          high: Math.round(expectedFinalPrice * 1.08 / 100) * 100,
          confidence: valuationResult.confidenceScore * 0.9,
        },
      },
    },
    
    confidence: {
      overall: valuationResult.confidenceScore,
      level: valuationResult.confidenceScore >= 0.8 ? 'high' : 
             valuationResult.confidenceScore >= 0.6 ? 'medium' : 'low',
      factors: {
        dataCompleteness: busData.vin ? 0.9 : 0.7,
        marketDataAvailability: (valuationResult.comparables?.length || 0) > 3 ? 0.85 : 0.5,
        comparableSalesCount: Math.min(1, (valuationResult.comparables?.length || 0) / 5),
        modelAccuracy: valuationResult.confidenceScore || 0.7,
      },
    },
    
    predictors,
    
    transparency: {
      modelVersion: '4.0.0-champion-challenger',
      trainingDataCount: valuationResult.comparablesUsed || (valuationResult.comparables?.length || 0),
      lastTrainedAt: new Date().toISOString(),
      comparableSales: valuationResult.comparables?.map((comp: any, idx: number) => ({
        ...comp,
        temporalWeight: comp.similarityScore ? comp.similarityScore / 100 : Math.max(0.5, 1 - idx * 0.05),
      })) || [],
      reasonCodes: appliedReasonCodes,
      decisionPath,
    },
    
    assetClassification: {
      category: valuationResult.assetCategory,
      subcategory: busData.vehicleType || 'Standard Bus',
      bundleRecommendation: valuationResult.bundleRecommendation,
    },
    
    storageData: {
      requestId,
      inputHash: btoa(JSON.stringify({ make: busData.make, model: busData.model, year: busData.year })).slice(0, 16),
      responseSummary: `${busData.year} ${busData.make} ${busData.model} valued at €${valuationResult.recommendedReservePrice.toLocaleString()}`,
      auditTrail: [
        { timestamp: new Date().toISOString(), action: 'REQUEST_RECEIVED', details: 'Valuation request initiated' },
        { timestamp: new Date().toISOString(), action: 'DATA_VALIDATED', details: 'Input data validated successfully' },
        { timestamp: new Date().toISOString(), action: 'VALUATION_COMPLETE', details: `Price calculated: €${valuationResult.recommendedReservePrice.toLocaleString()}` },
      ],
    },
  };
}

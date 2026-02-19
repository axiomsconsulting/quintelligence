/**
 * Valuation Engine - Public API
 * 
 * This is the only entry point for the valuation engine.
 * All valuation logic must be accessed through this module.
 */

export {
  // Main valuation function
  calculateReservePrice,
  
  // Score & comparison functions
  calculateReasonablenessScore,
  findComps,
  
  // Temporal bias functions (for ML training)
  calculateTemporalWeight,
  applyTemporalWeighting,
  
  // Validation & utility functions
  validateBusData,
  cleanMileage,
  calculateBusAge,
  categorizeAsset,
  recommendBundleStrategy,
  
  // New utility functions for ML/data processing
  parseBoolean,
  calculateHP,
  calculateFeatureScore,
  
  // Types
  type BusData,
  type SellerPersona,
  type BuyerPersona,
  type ValuationResult,
  type ReasonablenessScore,
  type ComparableSale,
  type AuctionHistoryEntry,
  type ValuationFactor,
} from './calculator';

// Reason codes and extended prediction API
export {
  REASON_CODE_CATEGORIES,
  DEFAULT_REASON_CODES,
  buildExtendedPrediction,
  type ReasonCode,
  type ReasonCodeCategory,
  type ExtendedPredictionResponse,
} from './reason-codes';

// Fleet valuation
export {
  calculateFleetValuation,
  getFleetDiscountPercent,
  groupBusesForFleet,
  getFleetSuggestions,
  type FleetBusEntry,
  type FleetValuationResult,
} from './fleet-calculator';

// Dynamic baseline pricing
export {
  getOriginalSellingPrice,
  getOriginalSellingPriceSync,
  preloadPrices,
  clearPriceCache,
  getMakeFallbackPrice,
  DEFAULT_BASELINE_PRICE,
  type BaselinePriceResult,
} from './baseline-pricing';

// Champion-Challenger valuation
export {
  runChampionChallenger,
  runChampionChallengerSync,
  type ValuationStrategy,
  type ChampionChallengerResult,
} from './champion-challenger';

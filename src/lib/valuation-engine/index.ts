/**
 * Valuation Engine - Public API
 * 
 * This is the only entry point for the valuation engine.
 * All valuation logic must be accessed through this module.
 */

export {
  calculateReservePrice,
  calculateReasonablenessScore,
  findComps,
  validateBusData,
  cleanMileage,
  calculateBusAge,
  categorizeAsset,
  recommendBundleStrategy,
  type BusData,
  type SellerPersona,
  type BuyerPersona,
  type ValuationResult,
  type ReasonablenessScore,
  type ComparableSale,
  type AuctionHistoryEntry,
  type ValuationFactor,
} from './calculator';

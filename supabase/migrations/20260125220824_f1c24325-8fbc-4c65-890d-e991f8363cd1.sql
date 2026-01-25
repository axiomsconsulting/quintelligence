-- Remove the UNIQUE constraint on VIN from buses table
-- A bus may be sold and re-listed, but for auction tracking, the VIN is not unique
ALTER TABLE public.buses DROP CONSTRAINT IF EXISTS buses_vin_key;

-- Add index on vin for fast lookups (but not unique)
CREATE INDEX IF NOT EXISTS idx_buses_vin ON public.buses(vin);

-- Add composite index on auction_history for VIN + sale_event_id for fast duplicate checks
CREATE INDEX IF NOT EXISTS idx_auction_history_vin ON public.auction_history(vin);
CREATE INDEX IF NOT EXISTS idx_auction_history_sale_event ON public.auction_history(sale_event_id);

-- Add unique constraint on sale_event_id + vin to prevent true duplicates in same auction event
ALTER TABLE public.auction_history ADD CONSTRAINT auction_history_vin_sale_event_unique 
  UNIQUE NULLS NOT DISTINCT (vin, sale_event_id);
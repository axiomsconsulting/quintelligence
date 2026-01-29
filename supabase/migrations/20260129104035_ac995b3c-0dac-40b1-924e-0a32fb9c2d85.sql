-- Add sale_event_type to auction_history
ALTER TABLE auction_history 
ADD COLUMN IF NOT EXISTS sale_event_type text DEFAULT 'auction';

-- Add detailed capacity and scrap fields to buses
ALTER TABLE buses 
ADD COLUMN IF NOT EXISTS to_be_scrapped boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS seats integer,
ADD COLUMN IF NOT EXISTS standing_places integer,
ADD COLUMN IF NOT EXISTS total_capacity integer,
ADD COLUMN IF NOT EXISTS window_type text;

-- Create computed column trigger for total_capacity
CREATE OR REPLACE FUNCTION public.calculate_total_capacity()
RETURNS TRIGGER AS $$
BEGIN
  NEW.total_capacity := COALESCE(NEW.seats, 0) + COALESCE(NEW.standing_places, 0);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Drop trigger if exists to avoid conflicts
DROP TRIGGER IF EXISTS trg_calculate_capacity ON buses;

CREATE TRIGGER trg_calculate_capacity
  BEFORE INSERT OR UPDATE ON buses
  FOR EACH ROW
  EXECUTE FUNCTION public.calculate_total_capacity();
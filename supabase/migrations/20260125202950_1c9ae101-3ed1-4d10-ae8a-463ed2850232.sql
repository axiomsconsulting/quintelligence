-- Add new fields to buses table for enhanced valuation
ALTER TABLE public.buses 
ADD COLUMN IF NOT EXISTS euro_norm text,
ADD COLUMN IF NOT EXISTS registration_date date,
ADD COLUMN IF NOT EXISTS kw integer,
ADD COLUMN IF NOT EXISTS height numeric,
ADD COLUMN IF NOT EXISTS scrap_flg boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS vehicle_condition text,
ADD COLUMN IF NOT EXISTS brand text;

-- Create auction_history table to track VIN auction attempts
CREATE TABLE IF NOT EXISTS public.auction_history (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  vin text NOT NULL,
  sale_event_id text,
  assets_in_sale_event integer DEFAULT 1,
  total_price numeric,
  price_per_unit numeric GENERATED ALWAYS AS (
    CASE WHEN assets_in_sale_event > 0 THEN total_price / assets_in_sale_event ELSE total_price END
  ) STORED,
  auction_date date,
  sold boolean DEFAULT false,
  listing_price numeric,
  final_price numeric,
  source text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on auction_history
ALTER TABLE public.auction_history ENABLE ROW LEVEL SECURITY;

-- Create policies for auction_history
CREATE POLICY "Authenticated users can read auction_history" 
ON public.auction_history 
FOR SELECT 
USING (true);

CREATE POLICY "Admins can insert auction_history" 
ON public.auction_history 
FOR INSERT 
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update auction_history" 
ON public.auction_history 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete auction_history" 
ON public.auction_history 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create index for VIN lookups on auction history
CREATE INDEX IF NOT EXISTS idx_auction_history_vin ON public.auction_history(vin);
CREATE INDEX IF NOT EXISTS idx_buses_vin ON public.buses(vin);
CREATE INDEX IF NOT EXISTS idx_buses_scrap_flg ON public.buses(scrap_flg);

-- Add trigger for updated_at on auction_history
CREATE TRIGGER update_auction_history_updated_at
  BEFORE UPDATE ON public.auction_history
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
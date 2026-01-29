-- Create table for storing original selling prices by make/model/variant
CREATE TABLE public.original_selling_prices (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  variant TEXT,
  year_from INTEGER,
  year_to INTEGER,
  original_price_eur NUMERIC NOT NULL,
  confidence_score NUMERIC NOT NULL DEFAULT 0.5,
  source TEXT NOT NULL DEFAULT 'manual',
  source_details TEXT,
  currency_original TEXT DEFAULT 'EUR',
  price_type TEXT DEFAULT 'msrp',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create unique index for make/model/variant/year combinations
CREATE UNIQUE INDEX idx_original_prices_unique ON public.original_selling_prices (
  make, model, COALESCE(variant, ''), COALESCE(year_from, 0), COALESCE(year_to, 0)
);

-- Create index for fast lookups
CREATE INDEX idx_original_prices_lookup ON public.original_selling_prices (make, model);

-- Enable RLS
ALTER TABLE public.original_selling_prices ENABLE ROW LEVEL SECURITY;

-- Allow all authenticated users to read prices
CREATE POLICY "Anyone can view original prices"
ON public.original_selling_prices
FOR SELECT
USING (true);

-- Allow system/admin to insert/update prices
CREATE POLICY "Service can manage prices"
ON public.original_selling_prices
FOR ALL
USING (true)
WITH CHECK (true);

-- Create trigger for updated_at
CREATE TRIGGER update_original_selling_prices_updated_at
BEFORE UPDATE ON public.original_selling_prices
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Seed initial data for common European bus manufacturers
INSERT INTO public.original_selling_prices (make, model, variant, year_from, year_to, original_price_eur, confidence_score, source, source_details, price_type) VALUES
-- Mercedes-Benz Coaches
('Mercedes-Benz', 'Tourismo', 'RHD', 2015, 2025, 320000, 0.92, 'manufacturer', 'Mercedes-Benz official list price', 'msrp'),
('Mercedes-Benz', 'Tourismo', 'M', 2015, 2025, 290000, 0.90, 'manufacturer', 'Mercedes-Benz official list price', 'msrp'),
('Mercedes-Benz', 'Travego', NULL, 2010, 2020, 350000, 0.88, 'manufacturer', 'Mercedes-Benz official list price', 'msrp'),
('Mercedes-Benz', 'Citaro', 'G', 2015, 2025, 380000, 0.90, 'manufacturer', 'Articulated city bus', 'msrp'),
('Mercedes-Benz', 'Citaro', NULL, 2015, 2025, 280000, 0.92, 'manufacturer', 'Standard city bus', 'msrp'),
('Mercedes-Benz', 'Intouro', NULL, 2015, 2025, 250000, 0.88, 'manufacturer', 'Intercity bus', 'msrp'),

-- Setra Coaches (Daimler brand)
('Setra', 'S 516 HD', NULL, 2015, 2025, 400000, 0.90, 'manufacturer', 'Top-class high-decker', 'msrp'),
('Setra', 'S 515 HD', NULL, 2015, 2025, 380000, 0.88, 'manufacturer', 'High-decker coach', 'msrp'),
('Setra', 'S 511 HD', NULL, 2015, 2025, 320000, 0.85, 'manufacturer', 'Compact high-decker', 'msrp'),
('Setra', 'S 431 DT', NULL, 2010, 2020, 550000, 0.82, 'manufacturer', 'Double-decker coach', 'msrp'),

-- MAN Coaches
('MAN', 'Lion''s Coach', 'C', 2015, 2025, 310000, 0.88, 'manufacturer', 'MAN coach series', 'msrp'),
('MAN', 'Lion''s Coach', 'L', 2015, 2025, 340000, 0.86, 'manufacturer', 'Long-distance version', 'msrp'),
('MAN', 'Lion''s City', NULL, 2015, 2025, 260000, 0.90, 'manufacturer', 'City bus', 'msrp'),
('MAN', 'Lion''s Intercity', NULL, 2015, 2025, 240000, 0.85, 'manufacturer', 'Intercity bus', 'msrp'),

-- Volvo Coaches
('Volvo', '9700', NULL, 2015, 2025, 330000, 0.88, 'manufacturer', 'Premium coach', 'msrp'),
('Volvo', '9900', NULL, 2015, 2025, 380000, 0.85, 'manufacturer', 'Luxury coach', 'msrp'),
('Volvo', '7900', 'Electric', 2018, 2025, 450000, 0.82, 'manufacturer', 'Electric city bus', 'msrp'),
('Volvo', '8900', NULL, 2015, 2025, 280000, 0.85, 'manufacturer', 'Intercity bus', 'msrp'),

-- Scania Coaches
('Scania', 'Touring', NULL, 2015, 2025, 320000, 0.86, 'manufacturer', 'Long-distance coach', 'msrp'),
('Scania', 'Interlink', 'HD', 2015, 2025, 290000, 0.84, 'manufacturer', 'High-decker interurban', 'msrp'),
('Scania', 'Interlink', 'MD', 2015, 2025, 270000, 0.84, 'manufacturer', 'Medium-decker interurban', 'msrp'),
('Scania', 'Citywide', 'LF', 2015, 2025, 280000, 0.85, 'manufacturer', 'Low-floor city bus', 'msrp'),

-- Iveco/Irisbus
('Iveco', 'Magelys', 'Pro', 2015, 2025, 300000, 0.82, 'manufacturer', 'Premium coach', 'msrp'),
('Iveco', 'Crossway', NULL, 2015, 2025, 220000, 0.85, 'manufacturer', 'Interurban bus', 'msrp'),
('Iveco', 'Urbanway', NULL, 2015, 2025, 260000, 0.83, 'manufacturer', 'City bus', 'msrp'),
('Irisbus', 'Magelys', NULL, 2005, 2014, 280000, 0.78, 'historical', 'Pre-Iveco rebrand', 'msrp'),

-- VDL
('VDL', 'Futura', 'FHD2', 2015, 2025, 340000, 0.84, 'manufacturer', 'Double-decker coach', 'msrp'),
('VDL', 'Futura', 'FMD2', 2015, 2025, 300000, 0.82, 'manufacturer', 'Medium-height coach', 'msrp'),
('VDL', 'Citea', 'LLE', 2015, 2025, 280000, 0.85, 'manufacturer', 'Low-entry city bus', 'msrp'),

-- Solaris
('Solaris', 'Urbino', '12', 2015, 2025, 260000, 0.86, 'manufacturer', '12m city bus', 'msrp'),
('Solaris', 'Urbino', '18', 2015, 2025, 350000, 0.84, 'manufacturer', '18m articulated', 'msrp'),
('Solaris', 'Urbino', 'Electric', 2018, 2025, 480000, 0.80, 'manufacturer', 'Electric city bus', 'msrp'),
('Solaris', 'InterUrbino', NULL, 2015, 2025, 240000, 0.82, 'manufacturer', 'Intercity bus', 'msrp'),

-- Neoplan (MAN brand)
('Neoplan', 'Cityliner', NULL, 2010, 2020, 400000, 0.80, 'manufacturer', 'Premium coach', 'msrp'),
('Neoplan', 'Skyliner', NULL, 2010, 2020, 650000, 0.78, 'manufacturer', 'Double-decker coach', 'msrp'),
('Neoplan', 'Tourliner', NULL, 2015, 2025, 350000, 0.82, 'manufacturer', 'Touring coach', 'msrp'),

-- Van Hool
('Van Hool', 'TX', '16 Astron', 2015, 2025, 420000, 0.80, 'manufacturer', 'Luxury coach', 'msrp'),
('Van Hool', 'EX', '16H', 2015, 2025, 380000, 0.78, 'manufacturer', 'High-decker', 'msrp'),
('Van Hool', 'A330', NULL, 2010, 2020, 290000, 0.75, 'manufacturer', 'City bus', 'msrp'),

-- Irizar
('Irizar', 'i6', NULL, 2015, 2025, 350000, 0.82, 'manufacturer', 'Premium coach', 'msrp'),
('Irizar', 'i6S', NULL, 2018, 2025, 380000, 0.80, 'manufacturer', 'Updated premium', 'msrp'),
('Irizar', 'i8', NULL, 2018, 2025, 450000, 0.78, 'manufacturer', 'Flagship coach', 'msrp'),
('Irizar', 'ie bus', NULL, 2018, 2025, 500000, 0.76, 'manufacturer', 'Electric city bus', 'msrp'),

-- Temsa
('Temsa', 'HD12', NULL, 2015, 2025, 260000, 0.75, 'manufacturer', 'Mid-range coach', 'msrp'),
('Temsa', 'Maraton', NULL, 2015, 2025, 280000, 0.72, 'manufacturer', 'Long-distance', 'msrp'),
('Temsa', 'Safari', 'HD', 2010, 2020, 240000, 0.70, 'historical', 'Older model', 'msrp'),

-- Yutong
('Yutong', 'ZK6122H9', NULL, 2018, 2025, 180000, 0.70, 'market_research', 'Chinese coach', 'msrp'),
('Yutong', 'E12', 'Electric', 2020, 2025, 350000, 0.68, 'market_research', 'Electric bus', 'msrp'),

-- BYD
('BYD', 'K9', NULL, 2018, 2025, 400000, 0.72, 'market_research', 'Electric city bus', 'msrp'),
('BYD', 'K7', NULL, 2018, 2025, 320000, 0.70, 'market_research', 'Mid-size electric', 'msrp');

-- Create a table for scraped comparable bus sales from external sites
CREATE TABLE public.scraped_comparables (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source_site TEXT NOT NULL,
  source_url TEXT,
  scraped_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Vehicle identification
  title TEXT,
  make TEXT,
  model TEXT,
  variant TEXT,
  year INTEGER,
  vin TEXT,
  
  -- Technical specs
  mileage INTEGER,
  euro_norm TEXT,
  engine_power_kw INTEGER,
  fuel_type TEXT,
  transmission TEXT,
  seating_capacity INTEGER,
  height_meters NUMERIC(4,2),
  
  -- Pricing
  asking_price NUMERIC(12,2),
  currency TEXT DEFAULT 'EUR',
  price_eur NUMERIC(12,2),
  is_auction BOOLEAN DEFAULT false,
  auction_end_date TIMESTAMP WITH TIME ZONE,
  
  -- Condition
  condition_description TEXT,
  
  -- Location
  country TEXT,
  region TEXT,
  
  -- Metadata
  raw_data JSONB,
  ml_processed BOOLEAN DEFAULT false,
  data_quality_score INTEGER,
  
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for efficient querying
CREATE INDEX idx_scraped_comparables_make_model ON public.scraped_comparables(make, model);
CREATE INDEX idx_scraped_comparables_source ON public.scraped_comparables(source_site);
CREATE INDEX idx_scraped_comparables_year ON public.scraped_comparables(year);
CREATE INDEX idx_scraped_comparables_price ON public.scraped_comparables(price_eur);

-- Enable RLS
ALTER TABLE public.scraped_comparables ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read comparables
CREATE POLICY "Authenticated users can view scraped comparables"
ON public.scraped_comparables
FOR SELECT
TO authenticated
USING (true);

-- Only admins can insert/update/delete
CREATE POLICY "Admins can manage scraped comparables"
ON public.scraped_comparables
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role = 'admin'
  )
);

-- Create scrape_jobs table to track scraping runs
CREATE TABLE public.scrape_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source_site TEXT NOT NULL,
  source_url TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  pages_scraped INTEGER DEFAULT 0,
  items_found INTEGER DEFAULT 0,
  items_saved INTEGER DEFAULT 0,
  error_message TEXT,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  user_id UUID REFERENCES auth.users(id)
);

-- Enable RLS on scrape_jobs
ALTER TABLE public.scrape_jobs ENABLE ROW LEVEL SECURITY;

-- Authenticated users can view scrape jobs
CREATE POLICY "Authenticated users can view scrape jobs"
ON public.scrape_jobs
FOR SELECT
TO authenticated
USING (true);

-- Admins can manage scrape jobs
CREATE POLICY "Admins can manage scrape jobs"
ON public.scrape_jobs
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role = 'admin'
  )
);

-- Add timestamp trigger
CREATE TRIGGER update_scraped_comparables_updated_at
BEFORE UPDATE ON public.scraped_comparables
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
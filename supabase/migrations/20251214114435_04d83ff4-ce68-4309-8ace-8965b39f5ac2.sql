-- Create buses table
CREATE TABLE public.buses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  make TEXT NOT NULL,
  model TEXT NOT NULL,
  year INTEGER NOT NULL,
  mileage INTEGER NOT NULL,
  vin TEXT UNIQUE,
  service_history_type TEXT CHECK (service_history_type IN ('full', 'partial', 'none')),
  condition_rating INTEGER CHECK (condition_rating >= 1 AND condition_rating <= 10),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'valued', 'sold', 'archived')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create seller_profiles table
CREATE TABLE public.seller_profiles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  org_name TEXT NOT NULL,
  urgency_score INTEGER CHECK (urgency_score >= 1 AND urgency_score <= 10),
  storage_cost_per_day DECIMAL(10, 2),
  liquidation_deadline DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create buyer_personas table
CREATE TABLE public.buyer_personas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  region TEXT NOT NULL,
  target_euro_standard TEXT,
  max_budget DECIMAL(12, 2),
  shipping_sensitivity TEXT CHECK (shipping_sensitivity IN ('low', 'medium', 'high')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create valuation_logs table
CREATE TABLE public.valuation_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  bus_id UUID REFERENCES public.buses(id) ON DELETE CASCADE,
  seller_profile_id UUID REFERENCES public.seller_profiles(id) ON DELETE SET NULL,
  buyer_persona_id UUID REFERENCES public.buyer_personas(id) ON DELETE SET NULL,
  input_data JSONB NOT NULL,
  output_data JSONB NOT NULL,
  recommended_price DECIMAL(12, 2) NOT NULL,
  confidence_score DECIMAL(5, 4) CHECK (confidence_score >= 0 AND confidence_score <= 1),
  reasoning TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.buses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_personas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.valuation_logs ENABLE ROW LEVEL SECURITY;

-- Create public read policies (for now, since no auth is set up yet)
CREATE POLICY "Allow public read on buses" ON public.buses FOR SELECT USING (true);
CREATE POLICY "Allow public insert on buses" ON public.buses FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on buses" ON public.buses FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on buses" ON public.buses FOR DELETE USING (true);

CREATE POLICY "Allow public read on seller_profiles" ON public.seller_profiles FOR SELECT USING (true);
CREATE POLICY "Allow public insert on seller_profiles" ON public.seller_profiles FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on seller_profiles" ON public.seller_profiles FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on seller_profiles" ON public.seller_profiles FOR DELETE USING (true);

CREATE POLICY "Allow public read on buyer_personas" ON public.buyer_personas FOR SELECT USING (true);
CREATE POLICY "Allow public insert on buyer_personas" ON public.buyer_personas FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on buyer_personas" ON public.buyer_personas FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on buyer_personas" ON public.buyer_personas FOR DELETE USING (true);

CREATE POLICY "Allow public read on valuation_logs" ON public.valuation_logs FOR SELECT USING (true);
CREATE POLICY "Allow public insert on valuation_logs" ON public.valuation_logs FOR INSERT WITH CHECK (true);

-- Create function to update timestamps
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_buses_updated_at
  BEFORE UPDATE ON public.buses
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_seller_profiles_updated_at
  BEFORE UPDATE ON public.seller_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_buyer_personas_updated_at
  BEFORE UPDATE ON public.buyer_personas
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
-- Create table for model versions
CREATE TABLE public.model_versions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  version_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  training_data_count INTEGER NOT NULL DEFAULT 0,
  accuracy_score NUMERIC,
  mae NUMERIC, -- Mean Absolute Error
  rmse NUMERIC, -- Root Mean Square Error
  r_squared NUMERIC, -- R-squared score
  is_active BOOLEAN NOT NULL DEFAULT false,
  trained_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for training data (actual sale outcomes, comparables, manual adjustments)
CREATE TABLE public.training_data (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  data_type TEXT NOT NULL CHECK (data_type IN ('sale_outcome', 'comparable', 'manual_adjustment')),
  bus_id UUID REFERENCES public.buses(id),
  valuation_id UUID REFERENCES public.valuation_logs(id),
  -- Bus attributes
  make TEXT,
  model TEXT,
  year INTEGER,
  mileage INTEGER,
  condition_rating INTEGER,
  service_history_type TEXT,
  -- Pricing data
  predicted_price NUMERIC,
  actual_price NUMERIC,
  adjustment_reason TEXT,
  -- Metadata
  source TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for training jobs
CREATE TABLE public.training_jobs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  model_version_id UUID REFERENCES public.model_versions(id),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  data_points_used INTEGER DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  error_message TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.model_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_jobs ENABLE ROW LEVEL SECURITY;

-- Create public access policies (no auth required for this app)
CREATE POLICY "Allow public read on model_versions" ON public.model_versions FOR SELECT USING (true);
CREATE POLICY "Allow public insert on model_versions" ON public.model_versions FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on model_versions" ON public.model_versions FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on model_versions" ON public.model_versions FOR DELETE USING (true);

CREATE POLICY "Allow public read on training_data" ON public.training_data FOR SELECT USING (true);
CREATE POLICY "Allow public insert on training_data" ON public.training_data FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on training_data" ON public.training_data FOR UPDATE USING (true);
CREATE POLICY "Allow public delete on training_data" ON public.training_data FOR DELETE USING (true);

CREATE POLICY "Allow public read on training_jobs" ON public.training_jobs FOR SELECT USING (true);
CREATE POLICY "Allow public insert on training_jobs" ON public.training_jobs FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public update on training_jobs" ON public.training_jobs FOR UPDATE USING (true);

-- Create triggers for updated_at
CREATE TRIGGER update_model_versions_updated_at
BEFORE UPDATE ON public.model_versions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_training_data_updated_at
BEFORE UPDATE ON public.training_data
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert initial model version
INSERT INTO public.model_versions (version_number, name, description, training_data_count, accuracy_score, mae, rmse, r_squared, is_active, trained_at)
VALUES (1, 'Initial Model v1.0', 'Baseline valuation model with heuristic pricing', 0, 0.85, 2500, 3200, 0.78, true, now());
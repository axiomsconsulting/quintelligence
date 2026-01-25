-- Create branding settings table
CREATE TABLE public.branding_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  app_name TEXT NOT NULL DEFAULT 'Bus Valuation Engine',
  client_name TEXT,
  tagline TEXT DEFAULT 'Secure Access Portal',
  login_description TEXT,
  logo_url TEXT,
  favicon_url TEXT,
  default_language TEXT DEFAULT 'en',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.branding_settings ENABLE ROW LEVEL SECURITY;

-- Policies - admins can manage, all authenticated can read
CREATE POLICY "Authenticated users can read branding_settings" 
ON public.branding_settings 
FOR SELECT 
USING (true);

CREATE POLICY "Admins can insert branding_settings" 
ON public.branding_settings 
FOR INSERT 
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update branding_settings" 
ON public.branding_settings 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete branding_settings" 
ON public.branding_settings 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert default branding row
INSERT INTO public.branding_settings (app_name, tagline) 
VALUES ('Bus Valuation Engine', 'Secure Access Portal');

-- Create translations table
CREATE TABLE public.translations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  language_code TEXT NOT NULL,
  translation_key TEXT NOT NULL,
  translation_value TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(language_code, translation_key)
);

-- Enable RLS
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Anyone can read translations" 
ON public.translations 
FOR SELECT 
USING (true);

CREATE POLICY "Admins can insert translations" 
ON public.translations 
FOR INSERT 
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update translations" 
ON public.translations 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete translations" 
ON public.translations 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Create supported languages table
CREATE TABLE public.supported_languages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  language_code TEXT NOT NULL UNIQUE,
  language_name TEXT NOT NULL,
  native_name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.supported_languages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read supported_languages" 
ON public.supported_languages 
FOR SELECT 
USING (true);

CREATE POLICY "Admins can manage supported_languages" 
ON public.supported_languages 
FOR ALL 
USING (has_role(auth.uid(), 'admin'::app_role));

-- Insert default languages
INSERT INTO public.supported_languages (language_code, language_name, native_name) VALUES
  ('en', 'English', 'English'),
  ('it', 'Italian', 'Italiano');

-- Create storage bucket for branding assets
INSERT INTO storage.buckets (id, name, public) VALUES ('branding', 'branding', true);

-- Storage policies for branding bucket
CREATE POLICY "Branding assets are publicly accessible" 
ON storage.objects 
FOR SELECT 
USING (bucket_id = 'branding');

CREATE POLICY "Admins can upload branding assets" 
ON storage.objects 
FOR INSERT 
WITH CHECK (bucket_id = 'branding' AND EXISTS (
  SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'
));

CREATE POLICY "Admins can update branding assets" 
ON storage.objects 
FOR UPDATE 
USING (bucket_id = 'branding' AND EXISTS (
  SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'
));

CREATE POLICY "Admins can delete branding assets" 
ON storage.objects 
FOR DELETE 
USING (bucket_id = 'branding' AND EXISTS (
  SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'
));

-- Add trigger for updated_at
CREATE TRIGGER update_branding_settings_updated_at
BEFORE UPDATE ON public.branding_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_translations_updated_at
BEFORE UPDATE ON public.translations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
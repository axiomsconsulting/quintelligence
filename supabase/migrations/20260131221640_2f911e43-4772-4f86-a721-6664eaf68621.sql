-- Add api_display_url column to branding_settings
ALTER TABLE public.branding_settings 
ADD COLUMN IF NOT EXISTS api_display_url TEXT DEFAULT NULL;

COMMENT ON COLUMN public.branding_settings.api_display_url IS 
  'Branded API URL displayed in documentation (e.g., https://api.company.com)';
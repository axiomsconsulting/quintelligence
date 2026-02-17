
-- Enable pg_cron and pg_net extensions
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Grant usage to postgres role
GRANT USAGE ON SCHEMA cron TO postgres;

-- Create schedule config table
CREATE TABLE public.scrape_schedule_config (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  schedule_type text NOT NULL DEFAULT 'weekly',
  cron_expression text NOT NULL DEFAULT '0 2 * * 0',
  is_active boolean NOT NULL DEFAULT true,
  max_pages integer NOT NULL DEFAULT 25,
  sites_to_scrape text[] NOT NULL DEFAULT ARRAY['fleequid', 'truckscout24', 'autoline', 'tradus'],
  cron_job_id bigint,
  last_triggered_at timestamptz,
  next_run_description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid
);

-- Enable RLS
ALTER TABLE public.scrape_schedule_config ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Authenticated users can read schedule config"
ON public.scrape_schedule_config FOR SELECT USING (true);

CREATE POLICY "Admins can manage schedule config"
ON public.scrape_schedule_config FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- Insert default config
INSERT INTO public.scrape_schedule_config (schedule_type, cron_expression, is_active, next_run_description)
VALUES ('weekly', '0 2 * * 0', true, 'Every Sunday at 2:00 AM UTC');

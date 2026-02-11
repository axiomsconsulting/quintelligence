
CREATE TABLE public.user_dashboard_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  layout JSONB NOT NULL DEFAULT '[]'::jsonb,
  onboarding_completed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.user_dashboard_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own dashboard config"
ON public.user_dashboard_configs FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own dashboard config"
ON public.user_dashboard_configs FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own dashboard config"
ON public.user_dashboard_configs FOR UPDATE
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.update_dashboard_config_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_dashboard_configs_updated_at
BEFORE UPDATE ON public.user_dashboard_configs
FOR EACH ROW
EXECUTE FUNCTION public.update_dashboard_config_timestamp();

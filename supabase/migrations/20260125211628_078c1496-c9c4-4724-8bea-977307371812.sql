-- Create table for custom reason codes
CREATE TABLE public.reason_codes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code text NOT NULL UNIQUE,
  category text NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  impact_type text NOT NULL CHECK (impact_type IN ('positive', 'negative', 'neutral', 'variable')),
  confidence_contribution numeric NOT NULL DEFAULT 0.02,
  price_impact_min numeric NOT NULL DEFAULT -0.05,
  price_impact_max numeric NOT NULL DEFAULT 0.05,
  examples text[] DEFAULT ARRAY[]::text[],
  data_required text[] DEFAULT ARRAY[]::text[],
  ml_weight text NOT NULL DEFAULT 'medium' CHECK (ml_weight IN ('absolute', 'high', 'medium', 'low', 'tie-breaker')),
  is_default boolean NOT NULL DEFAULT false,
  edited_by text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.reason_codes ENABLE ROW LEVEL SECURITY;

-- Policies: Admins can manage, authenticated users can read
CREATE POLICY "Authenticated users can read reason_codes"
  ON public.reason_codes FOR SELECT
  USING (true);

CREATE POLICY "Admins can insert reason_codes"
  ON public.reason_codes FOR INSERT
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update reason_codes"
  ON public.reason_codes FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete reason_codes"
  ON public.reason_codes FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) AND is_default = false);

-- Trigger for updated_at
CREATE TRIGGER update_reason_codes_updated_at
  BEFORE UPDATE ON public.reason_codes
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
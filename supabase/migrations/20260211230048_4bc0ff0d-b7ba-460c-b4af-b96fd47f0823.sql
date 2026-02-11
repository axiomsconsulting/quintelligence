
CREATE TABLE public.research_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  source TEXT DEFAULT 'external',
  feature_correlations JSONB,
  feature_importance JSONB,
  model_metrics JSONB,
  data_limitations TEXT[],
  created_at TIMESTAMPTZ DEFAULT now(),
  created_by UUID REFERENCES auth.users(id)
);

ALTER TABLE public.research_analyses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read research_analyses"
ON public.research_analyses FOR SELECT USING (true);

CREATE POLICY "Admins can insert research_analyses"
ON public.research_analyses FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update research_analyses"
ON public.research_analyses FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete research_analyses"
ON public.research_analyses FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

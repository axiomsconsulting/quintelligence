
-- Track which features/pages users have explored
CREATE TABLE public.user_feature_exploration (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  feature_id TEXT NOT NULL,
  first_visited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  visit_count INTEGER NOT NULL DEFAULT 1,
  last_visited_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, feature_id)
);

-- Enable RLS
ALTER TABLE public.user_feature_exploration ENABLE ROW LEVEL SECURITY;

-- Users can only see their own exploration data
CREATE POLICY "Users can view their own exploration"
ON public.user_feature_exploration
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own exploration"
ON public.user_feature_exploration
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own exploration"
ON public.user_feature_exploration
FOR UPDATE
USING (auth.uid() = user_id);

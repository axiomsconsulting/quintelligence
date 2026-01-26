-- Create scheduled_reports table for email report schedules
CREATE TABLE public.scheduled_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  report_name TEXT NOT NULL,
  report_type TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  recipients TEXT[] NOT NULL DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_sent_at TIMESTAMP WITH TIME ZONE,
  next_run_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create version_history table for app version tracking
CREATE TABLE public.version_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  version TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  release_date DATE NOT NULL DEFAULT CURRENT_DATE,
  changes TEXT[] NOT NULL DEFAULT '{}',
  is_current BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on both tables
ALTER TABLE public.scheduled_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.version_history ENABLE ROW LEVEL SECURITY;

-- RLS policies for scheduled_reports
CREATE POLICY "Users can view their own scheduled reports"
ON public.scheduled_reports FOR SELECT
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can create their own scheduled reports"
ON public.scheduled_reports FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own scheduled reports"
ON public.scheduled_reports FOR UPDATE
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can delete their own scheduled reports"
ON public.scheduled_reports FOR DELETE
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for version_history (read-only for all, admin-managed)
CREATE POLICY "Anyone can read version history"
ON public.version_history FOR SELECT
USING (true);

CREATE POLICY "Admins can insert version history"
ON public.version_history FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update version history"
ON public.version_history FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete version history"
ON public.version_history FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Add triggers for updated_at
CREATE TRIGGER update_scheduled_reports_updated_at
BEFORE UPDATE ON public.scheduled_reports
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Seed initial version history data
INSERT INTO public.version_history (version, title, release_date, changes, is_current) VALUES
('2.6.4', 'Predictor Matrix Data Fix', '2025-01-26', ARRAY[
  'Added fallback currency contributions for legacy valuations',
  'Fixed scrap asset factor tracking in waterfall charts',
  'Improved empty state handling in predictor bubble chart',
  'Made predictor metrics deterministic (removed randomness)'
], true),
('2.6.3', 'Data Integrity & Navigation Fixes', '2025-01-26', ARRAY[
  'Fixed Valuation History "View Details" navigation error',
  'Removed mock scheduled reports initialization',
  'Replaced synthetic comparables with real database queries',
  'Removed AI enhancement fallback mock data',
  'Added empty states for components without data'
], false),
('2.6.2', 'Predictor Performance Matrix', '2025-01-25', ARRAY[
  'Added interactive bubble chart for predictor performance',
  'Implemented success rate and influence metrics per factor',
  'Added color-coded impact visualization (positive/negative/neutral)'
], false),
('2.6.1', 'Price Waterfall Chart', '2025-01-24', ARRAY[
  'Added detailed price waterfall chart showing factor contributions',
  'Visualized cumulative price impact from base price to final',
  'Implemented interactive tooltips with monetary values'
], false),
('2.6.0', 'Real Comparables Engine', '2025-01-23', ARRAY[
  'Replaced synthetic comparables with factual database records',
  'Implemented weighted similarity scoring (Make 40%, Model 20%, Year 20%, Mileage 15%, Euro 5%)',
  'Added match quality badges (Excellent, Good, Fair, Weak)',
  'Integrated auction_history and scraped_comparables data sources'
], false);
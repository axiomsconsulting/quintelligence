
-- Add badge_level column to demo_steps for feature explorer badge tracking
ALTER TABLE public.demo_steps ADD COLUMN badge_level text NOT NULL DEFAULT 'explorer';

-- Update badge levels based on step category/route
-- Tier 1: Core business steps → 'expert'
UPDATE public.demo_steps SET badge_level = 'expert' WHERE step_key IN ('dashboard', 'valuation-form', 'valuation-results');

-- Tier 2: Data & comparables → 'power_user'  
UPDATE public.demo_steps SET badge_level = 'power_user' WHERE step_key LIKE 'comparables%' OR step_key LIKE 'documentation%';

-- Tier 3: Reports & analytics → 'explorer'
UPDATE public.demo_steps SET badge_level = 'explorer' WHERE step_key LIKE 'reports%' OR step_key LIKE 'model-hub%' OR step_key LIKE 'ml-%' OR step_key LIKE 'model-training%';

-- Tier 4: Settings & admin → 'master'
UPDATE public.demo_steps SET badge_level = 'master' WHERE step_key LIKE 'settings%' OR step_key LIKE 'profile%' OR step_key LIKE 'bulk-%' OR step_key LIKE 'import%';

-- Add last_completed_step_index to track user progress in the demo journey
-- We'll reuse user_feature_exploration table: feature_id = demo step_key

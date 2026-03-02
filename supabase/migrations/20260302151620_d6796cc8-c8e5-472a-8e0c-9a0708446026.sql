
ALTER TABLE public.demo_steps 
  ADD COLUMN IF NOT EXISTS step_delay integer DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS step_scroll_speed integer DEFAULT NULL;

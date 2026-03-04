
CREATE TABLE public.demo_control_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pin text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  last_heartbeat timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(pin)
);

ALTER TABLE public.demo_control_sessions ENABLE ROW LEVEL SECURITY;

-- Anyone can read (air page is unauthenticated)
CREATE POLICY "Anyone can read demo_control_sessions"
  ON public.demo_control_sessions FOR SELECT
  USING (true);

-- Anyone can insert (demo start creates a session)
CREATE POLICY "Anyone can insert demo_control_sessions"
  ON public.demo_control_sessions FOR INSERT
  WITH CHECK (true);

-- Anyone can update (for heartbeat and deactivation)
CREATE POLICY "Anyone can update demo_control_sessions"
  ON public.demo_control_sessions FOR UPDATE
  USING (true);

-- Anyone can delete
CREATE POLICY "Anyone can delete demo_control_sessions"
  ON public.demo_control_sessions FOR DELETE
  USING (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.demo_control_sessions;

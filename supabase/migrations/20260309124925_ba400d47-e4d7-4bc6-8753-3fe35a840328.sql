
-- Share links for valuations
CREATE TABLE public.valuation_share_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  valuation_id uuid NOT NULL REFERENCES public.valuation_logs(id) ON DELETE CASCADE,
  share_token text NOT NULL UNIQUE DEFAULT encode(gen_random_bytes(24), 'hex'),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true
);

-- Guest access logs
CREATE TABLE public.guest_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  share_token text NOT NULL,
  ip_address text,
  session_id text,
  user_agent text,
  pages_accessed text[] NOT NULL DEFAULT '{}',
  accessed_at timestamptz NOT NULL DEFAULT now()
);

-- RLS for share links
ALTER TABLE public.valuation_share_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can create share links"
  ON public.valuation_share_links FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Authenticated users can read their own share links"
  ON public.valuation_share_links FOR SELECT
  TO authenticated
  USING (auth.uid() = created_by OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Anon can read active share links by token"
  ON public.valuation_share_links FOR SELECT
  TO anon
  USING (is_active = true);

-- RLS for guest access logs
ALTER TABLE public.guest_access_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can insert guest access logs"
  ON public.guest_access_logs FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Admins can read guest access logs"
  ON public.guest_access_logs FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow anon to read valuation data via share links
CREATE POLICY "Anon can read shared valuations"
  ON public.valuation_logs FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.valuation_share_links
      WHERE valuation_share_links.valuation_id = valuation_logs.id
      AND valuation_share_links.is_active = true
    )
  );

-- Allow anon to read bus data for shared valuations
CREATE POLICY "Anon can read buses for shared valuations"
  ON public.buses FOR SELECT
  TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.valuation_logs vl
      JOIN public.valuation_share_links vsl ON vsl.valuation_id = vl.id
      WHERE vl.bus_id = buses.id AND vsl.is_active = true
    )
  );

-- Allow anon to read branding
CREATE POLICY "Anon can read branding"
  ON public.branding_settings FOR SELECT
  TO anon
  USING (true);

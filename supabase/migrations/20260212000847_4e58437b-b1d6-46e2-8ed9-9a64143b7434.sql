
-- Store navigation preferences (layout mode + menu system toggle)
CREATE TABLE public.nav_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  layout_mode TEXT NOT NULL DEFAULT 'sidebar' CHECK (layout_mode IN ('sidebar', 'topnav')),
  enable_sub_menus BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

-- Only one row ever exists (singleton config)
INSERT INTO public.nav_settings (id) VALUES (gen_random_uuid());

-- Enable RLS
ALTER TABLE public.nav_settings ENABLE ROW LEVEL SECURITY;

-- Everyone can read
CREATE POLICY "Anyone can read nav_settings"
  ON public.nav_settings FOR SELECT
  USING (true);

-- Only admins can update
CREATE POLICY "Admins can update nav_settings"
  ON public.nav_settings FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

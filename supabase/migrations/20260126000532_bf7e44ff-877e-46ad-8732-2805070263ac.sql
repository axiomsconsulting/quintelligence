-- Create themes table for storing custom and parsed themes
CREATE TABLE public.themes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT false,
  is_default BOOLEAN DEFAULT false,
  source_url TEXT,
  colors JSONB NOT NULL DEFAULT '{}'::jsonb,
  fonts JSONB NOT NULL DEFAULT '{}'::jsonb,
  border_radius TEXT DEFAULT '0.5rem',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.themes ENABLE ROW LEVEL SECURITY;

-- Create policies - themes are viewable by all authenticated users
CREATE POLICY "Themes are viewable by authenticated users"
ON public.themes
FOR SELECT
USING (auth.uid() IS NOT NULL);

-- Only admins can modify themes
CREATE POLICY "Admins can insert themes"
ON public.themes
FOR INSERT
WITH CHECK (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Admins can update themes"
ON public.themes
FOR UPDATE
USING (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

CREATE POLICY "Admins can delete non-default themes"
ON public.themes
FOR DELETE
USING (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  AND is_default = false
);

-- Create trigger for updated_at
CREATE TRIGGER update_themes_updated_at
BEFORE UPDATE ON public.themes
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default themes
INSERT INTO public.themes (name, description, is_default, colors, fonts, border_radius) VALUES
(
  'Enterprise Dark',
  'Professional dark theme with blue accents',
  true,
  '{
    "background": "222.2 84% 4.9%",
    "foreground": "210 40% 98%",
    "card": "222.2 84% 4.9%",
    "cardForeground": "210 40% 98%",
    "primary": "217.2 91.2% 59.8%",
    "primaryForeground": "222.2 47.4% 11.2%",
    "secondary": "217.2 32.6% 17.5%",
    "secondaryForeground": "210 40% 98%",
    "muted": "217.2 32.6% 17.5%",
    "mutedForeground": "215 20.2% 65.1%",
    "accent": "217.2 32.6% 17.5%",
    "accentForeground": "210 40% 98%",
    "destructive": "0 62.8% 30.6%",
    "destructiveForeground": "210 40% 98%",
    "border": "217.2 32.6% 17.5%",
    "input": "217.2 32.6% 17.5%",
    "ring": "224.3 76.3% 48%"
  }',
  '{"primary": "Inter", "heading": "Inter", "mono": "JetBrains Mono"}',
  '0.5rem'
),
(
  'Corporate Light',
  'Clean light theme for professional environments',
  true,
  '{
    "background": "0 0% 100%",
    "foreground": "222.2 84% 4.9%",
    "card": "0 0% 100%",
    "cardForeground": "222.2 84% 4.9%",
    "primary": "221.2 83.2% 53.3%",
    "primaryForeground": "210 40% 98%",
    "secondary": "210 40% 96.1%",
    "secondaryForeground": "222.2 47.4% 11.2%",
    "muted": "210 40% 96.1%",
    "mutedForeground": "215.4 16.3% 46.9%",
    "accent": "210 40% 96.1%",
    "accentForeground": "222.2 47.4% 11.2%",
    "destructive": "0 84.2% 60.2%",
    "destructiveForeground": "210 40% 98%",
    "border": "214.3 31.8% 91.4%",
    "input": "214.3 31.8% 91.4%",
    "ring": "221.2 83.2% 53.3%"
  }',
  '{"primary": "Inter", "heading": "Inter", "mono": "JetBrains Mono"}',
  '0.5rem'
),
(
  'Midnight Purple',
  'Deep purple theme with vibrant accents',
  true,
  '{
    "background": "270 50% 5%",
    "foreground": "270 20% 98%",
    "card": "270 50% 7%",
    "cardForeground": "270 20% 98%",
    "primary": "270 80% 60%",
    "primaryForeground": "270 20% 98%",
    "secondary": "270 30% 15%",
    "secondaryForeground": "270 20% 98%",
    "muted": "270 30% 15%",
    "mutedForeground": "270 20% 65%",
    "accent": "300 70% 50%",
    "accentForeground": "270 20% 98%",
    "destructive": "0 62.8% 30.6%",
    "destructiveForeground": "270 20% 98%",
    "border": "270 30% 20%",
    "input": "270 30% 15%",
    "ring": "270 80% 60%"
  }',
  '{"primary": "Poppins", "heading": "Poppins", "mono": "Fira Code"}',
  '0.75rem'
),
(
  'Forest Green',
  'Natural green theme for eco-focused brands',
  true,
  '{
    "background": "150 30% 5%",
    "foreground": "150 20% 98%",
    "card": "150 30% 8%",
    "cardForeground": "150 20% 98%",
    "primary": "142 76% 36%",
    "primaryForeground": "150 20% 98%",
    "secondary": "150 20% 15%",
    "secondaryForeground": "150 20% 98%",
    "muted": "150 20% 15%",
    "mutedForeground": "150 15% 60%",
    "accent": "80 60% 45%",
    "accentForeground": "150 20% 98%",
    "destructive": "0 62.8% 30.6%",
    "destructiveForeground": "150 20% 98%",
    "border": "150 20% 20%",
    "input": "150 20% 15%",
    "ring": "142 76% 36%"
  }',
  '{"primary": "Source Sans Pro", "heading": "Montserrat", "mono": "Source Code Pro"}',
  '0.375rem'
),
(
  'Warm Coral',
  'Vibrant warm theme with coral accents',
  true,
  '{
    "background": "20 20% 6%",
    "foreground": "20 10% 98%",
    "card": "20 20% 9%",
    "cardForeground": "20 10% 98%",
    "primary": "12 76% 61%",
    "primaryForeground": "20 10% 98%",
    "secondary": "20 15% 15%",
    "secondaryForeground": "20 10% 98%",
    "muted": "20 15% 15%",
    "mutedForeground": "20 10% 60%",
    "accent": "38 92% 50%",
    "accentForeground": "20 20% 10%",
    "destructive": "0 62.8% 30.6%",
    "destructiveForeground": "20 10% 98%",
    "border": "20 15% 20%",
    "input": "20 15% 15%",
    "ring": "12 76% 61%"
  }',
  '{"primary": "Lato", "heading": "Playfair Display", "mono": "IBM Plex Mono"}',
  '1rem'
);
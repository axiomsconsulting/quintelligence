import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Convert hex to HSL
function hexToHsl(hex: string): string {
  // Remove # if present
  hex = hex.replace(/^#/, '');
  
  // Parse hex
  let r = parseInt(hex.substring(0, 2), 16) / 255;
  let g = parseInt(hex.substring(2, 4), 16) / 255;
  let b = parseInt(hex.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

// Generate complementary colors including sidebar
function generateColorPalette(primaryHsl: string): Record<string, string> {
  const [h, s, l] = primaryHsl.split(' ').map(v => parseFloat(v));
  
  const isDark = l < 50;
  
  return {
    // Main colors
    background: isDark ? `${h} ${Math.max(s - 50, 10)}% 5%` : `0 0% 100%`,
    foreground: isDark ? `${h} 20% 98%` : `${h} 84% 5%`,
    card: isDark ? `${h} ${Math.max(s - 50, 10)}% 7%` : `0 0% 100%`,
    cardForeground: isDark ? `${h} 20% 98%` : `${h} 84% 5%`,
    primary: primaryHsl,
    primaryForeground: isDark ? `${h} 20% 98%` : `${h} 47% 11%`,
    secondary: isDark ? `${h} ${Math.max(s - 60, 10)}% 15%` : `${h} 40% 96%`,
    secondaryForeground: isDark ? `${h} 20% 98%` : `${h} 47% 11%`,
    muted: isDark ? `${h} ${Math.max(s - 60, 10)}% 15%` : `${h} 40% 96%`,
    mutedForeground: isDark ? `${h} 15% 60%` : `${h} 16% 47%`,
    accent: `${(h + 30) % 360} ${s}% ${l}%`,
    accentForeground: isDark ? `${h} 20% 98%` : `${h} 47% 11%`,
    destructive: isDark ? `0 63% 31%` : `0 84% 60%`,
    destructiveForeground: `0 0% 98%`,
    border: isDark ? `${h} ${Math.max(s - 60, 10)}% 20%` : `${h} 32% 91%`,
    input: isDark ? `${h} ${Math.max(s - 60, 10)}% 15%` : `${h} 32% 91%`,
    ring: primaryHsl,
    
    // Sidebar colors (always dark for contrast)
    sidebarBackground: `${h} 25% 10%`,
    sidebarForeground: `${h} 10% 85%`,
    sidebarPrimary: `${h} ${Math.min(s + 10, 100)}% ${Math.min(l + 5, 50)}%`,
    sidebarPrimaryForeground: `0 0% 100%`,
    sidebarAccent: `${h} 20% 18%`,
    sidebarAccentForeground: `${h} 10% 85%`,
    sidebarBorder: `${h} 20% 18%`,
    sidebarRing: primaryHsl,
    sidebarMuted: `${h} 15% 35%`,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const firecrawlApiKey = Deno.env.get('FIRECRAWL_API_KEY') || Deno.env.get('FIRECRAWL_API_KEY_1');
    if (!firecrawlApiKey) {
      return new Response(
        JSON.stringify({ success: false, error: 'Firecrawl connector not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { url, themeName } = await req.json();

    if (!url || !themeName) {
      return new Response(
        JSON.stringify({ success: false, error: 'URL and theme name are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Format URL
    let formattedUrl = url.trim();
    if (!formattedUrl.startsWith('http://') && !formattedUrl.startsWith('https://')) {
      formattedUrl = `https://${formattedUrl}`;
    }

    console.log('Parsing theme from:', formattedUrl);

    // Use Firecrawl to scrape branding
    const response = await fetch('https://api.firecrawl.dev/v1/scrape', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${firecrawlApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        url: formattedUrl,
        formats: ['branding'],
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      console.error('Firecrawl error:', data);
      return new Response(
        JSON.stringify({ success: false, error: data.error || 'Failed to scrape website' }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const branding = data.data?.branding || data.branding;
    
    if (!branding) {
      return new Response(
        JSON.stringify({ success: false, error: 'Could not extract branding from website' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Extracted branding:', JSON.stringify(branding, null, 2));

    // Extract colors
    let colors: Record<string, string>;
    const primaryColor = branding.colors?.primary || branding.colors?.accent || '#3B82F6';
    
    if (primaryColor.startsWith('#')) {
      const primaryHsl = hexToHsl(primaryColor);
      colors = generateColorPalette(primaryHsl);
    } else {
      // Default fallback
      colors = generateColorPalette('217 91% 60%');
    }

    // If branding has more colors, try to use them
    if (branding.colors) {
      if (branding.colors.background) {
        const bgHsl = branding.colors.background.startsWith('#') 
          ? hexToHsl(branding.colors.background)
          : '222 84% 5%';
        colors.background = bgHsl;
        colors.card = bgHsl;
      }
      if (branding.colors.textPrimary) {
        const fgHsl = branding.colors.textPrimary.startsWith('#')
          ? hexToHsl(branding.colors.textPrimary)
          : '210 40% 98%';
        colors.foreground = fgHsl;
        colors.cardForeground = fgHsl;
      }
      if (branding.colors.secondary) {
        const secHsl = branding.colors.secondary.startsWith('#')
          ? hexToHsl(branding.colors.secondary)
          : colors.secondary;
        colors.secondary = secHsl;
      }
      if (branding.colors.accent) {
        const accHsl = branding.colors.accent.startsWith('#')
          ? hexToHsl(branding.colors.accent)
          : colors.accent;
        colors.accent = accHsl;
      }
    }

    // Extract fonts
    const fonts = {
      primary: branding.fonts?.[0]?.family || branding.typography?.fontFamilies?.primary || 'Inter',
      heading: branding.typography?.fontFamilies?.heading || branding.fonts?.[0]?.family || 'Inter',
      mono: branding.typography?.fontFamilies?.code || 'JetBrains Mono',
    };

    // Extract border radius
    const borderRadius = branding.spacing?.borderRadius || '0.5rem';

    // Save theme to database
    const { data: savedTheme, error: saveError } = await supabase
      .from('themes')
      .insert({
        name: themeName,
        description: `Parsed from ${new URL(formattedUrl).hostname}`,
        source_url: formattedUrl,
        colors,
        fonts,
        border_radius: borderRadius,
        is_default: false,
        is_active: false,
      })
      .select()
      .single();

    if (saveError) {
      console.error('Error saving theme:', saveError);
      return new Response(
        JSON.stringify({ success: false, error: 'Failed to save theme' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Theme saved successfully:', savedTheme.id);

    return new Response(
      JSON.stringify({
        success: true,
        theme: savedTheme,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in parse-website-theme:', error);
    return new Response(
      JSON.stringify({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

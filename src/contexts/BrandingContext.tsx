import React, { createContext, useContext, useEffect, ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

interface BrandingSettings {
  id: string;
  app_name: string;
  client_name: string | null;
  tagline: string | null;
  login_description: string | null;
  logo_url: string | null;
  favicon_url: string | null;
  default_language: string;
  api_display_url: string | null;
}

interface ThemeColors {
  background: string;
  foreground: string;
  card: string;
  cardForeground: string;
  primary: string;
  primaryForeground: string;
  secondary: string;
  secondaryForeground: string;
  muted: string;
  mutedForeground: string;
  accent: string;
  accentForeground: string;
  destructive: string;
  destructiveForeground: string;
  border: string;
  input: string;
  ring: string;
  // Sidebar colors
  sidebarBackground?: string;
  sidebarForeground?: string;
  sidebarPrimary?: string;
  sidebarPrimaryForeground?: string;
  sidebarAccent?: string;
  sidebarAccentForeground?: string;
  sidebarBorder?: string;
  sidebarRing?: string;
  sidebarMuted?: string;
  [key: string]: string | undefined;
}

interface ThemeFonts {
  primary: string;
  heading: string;
  mono: string;
}

interface Theme {
  id: string;
  name: string;
  is_active: boolean;
  colors: ThemeColors;
  fonts: ThemeFonts;
  border_radius: string;
}

interface BrandingContextType {
  branding: BrandingSettings | null;
  activeTheme: Theme | null;
  isLoading: boolean;
  refetch: () => void;
}

const BrandingContext = createContext<BrandingContextType | undefined>(undefined);

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { data: branding, isLoading: brandingLoading, refetch: refetchBranding } = useQuery({
    queryKey: ['branding-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('branding_settings')
        .select('*')
        .limit(1)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error;
      return data as BrandingSettings | null;
    },
    staleTime: 1000 * 60 * 5,
  });

  const { data: activeTheme, refetch: refetchTheme } = useQuery({
    queryKey: ['active-theme'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('themes')
        .select('*')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();
      
      if (error) throw error;
      if (!data) return null;
      
      return {
        ...data,
        colors: data.colors as unknown as ThemeColors,
        fonts: data.fonts as unknown as ThemeFonts,
      } as Theme;
    },
    staleTime: 1000 * 60 * 5,
  });

  // Apply active theme to CSS variables
  useEffect(() => {
    if (activeTheme) {
      const root = document.documentElement;
      
      // Apply colors
      Object.entries(activeTheme.colors).forEach(([key, value]) => {
        const cssVar = key.replace(/([A-Z])/g, '-$1').toLowerCase();
        root.style.setProperty(`--${cssVar}`, value);
      });

      // Apply border radius
      root.style.setProperty('--radius', activeTheme.border_radius);

      // Apply fonts via Google Fonts
      const fontFamilies = [activeTheme.fonts.primary, activeTheme.fonts.heading].filter(Boolean);
      if (fontFamilies.length > 0) {
        const existingLink = document.getElementById('dynamic-fonts');
        if (existingLink) existingLink.remove();

        const uniqueFonts = [...new Set(fontFamilies)].join('&family=').replace(/ /g, '+');
        const link = document.createElement('link');
        link.id = 'dynamic-fonts';
        link.rel = 'stylesheet';
        link.href = `https://fonts.googleapis.com/css2?family=${uniqueFonts}:wght@400;500;600;700&display=swap`;
        document.head.appendChild(link);

        root.style.setProperty('--font-sans', `"${activeTheme.fonts.primary}", ui-sans-serif, system-ui, sans-serif`);
      }
    }
  }, [activeTheme]);

  // Update favicon when branding changes
  useEffect(() => {
    if (branding?.favicon_url) {
      const link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
      if (link) {
        link.href = branding.favicon_url;
      } else {
        const newLink = document.createElement('link');
        newLink.rel = 'icon';
        newLink.href = branding.favicon_url;
        document.head.appendChild(newLink);
      }
    }

    if (branding?.app_name) {
      document.title = branding.app_name;
    }
  }, [branding?.favicon_url, branding?.app_name]);

  const refetch = () => {
    refetchBranding();
    refetchTheme();
  };

  return (
    <BrandingContext.Provider value={{ branding, activeTheme, isLoading: brandingLoading, refetch }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const context = useContext(BrandingContext);
  if (context === undefined) {
    throw new Error('useBranding must be used within a BrandingProvider');
  }
  return context;
}

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
}

interface BrandingContextType {
  branding: BrandingSettings | null;
  isLoading: boolean;
  refetch: () => void;
}

const BrandingContext = createContext<BrandingContextType | undefined>(undefined);

export function BrandingProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: branding, isLoading, refetch } = useQuery({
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
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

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

    // Update document title
    if (branding?.app_name) {
      document.title = branding.app_name;
    }
  }, [branding?.favicon_url, branding?.app_name]);

  return (
    <BrandingContext.Provider value={{ branding, isLoading, refetch }}>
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

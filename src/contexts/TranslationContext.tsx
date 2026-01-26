import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useBranding } from './BrandingContext';

interface TranslationContextType {
  t: (key: string, fallback?: string) => string;
  language: string;
  setLanguage: (lang: string) => void;
  isLoading: boolean;
  availableLanguages: Array<{ code: string; name: string; nativeName: string }>;
  refetchTranslations: () => void;
}

const TranslationContext = createContext<TranslationContextType | undefined>(undefined);

// Default English translations
const defaultTranslations: Record<string, string> = {
  // Auth
  'auth.signin': 'Sign In',
  'auth.signup': 'Sign Up',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.forgotPassword': 'Forgot password?',
  'auth.securePortal': 'Secure Access Portal',
  'auth.licensedTo': 'Licensed to',
  
  // Navigation
  'nav.dashboard': 'Dashboard',
  'nav.valuation': 'Valuation',
  'nav.listBus': 'Valuation',
  'nav.comparables': 'Comparables',
  'nav.training': 'Model Training',
  'nav.ml': 'ML Dashboard',
  'nav.settings': 'Settings',
  'nav.users': 'User Management',
  'nav.bulkUpload': 'Bulk Upload',
  'nav.scenarios': 'Scenario Analysis',
  'nav.reasonCodes': 'Reason Codes',
  'nav.api': 'API Documentation',
  
  // Common
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.delete': 'Delete',
  'common.edit': 'Edit',
  'common.loading': 'Loading...',
  'common.search': 'Search',
  'common.filter': 'Filter',
  'common.export': 'Export',
  'common.import': 'Import',
  'common.submit': 'Submit',
  'common.close': 'Close',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.actions': 'Actions',
  'common.status': 'Status',
  'common.date': 'Date',
  'common.price': 'Price',
  'common.year': 'Year',
  'common.mileage': 'Mileage',
  
  // Settings
  'settings.branding': 'Branding',
  'settings.branding.description': 'Customize app appearance and branding',
  'settings.branding.appName': 'Application Name',
  'settings.branding.clientName': 'Client Name',
  'settings.branding.tagline': 'Tagline',
  'settings.branding.loginDescription': 'Login Page Description',
  'settings.branding.logo': 'Logo',
  'settings.branding.favicon': 'Favicon',
  'settings.branding.uploadLogo': 'Upload Logo',
  'settings.branding.uploadFavicon': 'Upload Favicon',
  'settings.branding.language': 'Default Language',
  'settings.branding.runTranslation': 'Run Translation Sync',
  'settings.branding.translationDescription': 'Sync all app text to the translation database',
  
  // Comparables
  'comparables.title': 'Comparables Database',
  'comparables.description': 'Scraped bus listings from EU auction sites for ML training',
  'comparables.browse': 'Browse Data',
  'comparables.scrape': 'Site Scraper',
  'comparables.jobs': 'Scrape History',
  'comparables.schedule': 'Schedule Settings',
  'comparables.dedup': 'Deduplication',
  
  // Dashboard
  'dashboard.title': 'Dashboard',
  'dashboard.totalRecords': 'Total Records',
  'dashboard.avgPrice': 'Average Price',
  'dashboard.dataSources': 'Data Sources',
  'dashboard.qualityScore': 'Quality Score',
};

export function TranslationProvider({ children }: { children: ReactNode }) {
  const { branding } = useBranding();
  const [language, setLanguageState] = useState<string>('en');
  const queryClient = useQueryClient();

  // Sync language with branding default
  useEffect(() => {
    if (branding?.default_language) {
      const savedLang = localStorage.getItem('preferred_language');
      setLanguageState(savedLang || branding.default_language);
    }
  }, [branding?.default_language]);

  const setLanguage = useCallback((lang: string) => {
    setLanguageState(lang);
    localStorage.setItem('preferred_language', lang);
  }, []);

  // Fetch available languages
  const { data: languages } = useQuery({
    queryKey: ['supported-languages'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supported_languages')
        .select('language_code, language_name, native_name')
        .eq('is_active', true)
        .order('language_name');
      
      if (error) throw error;
      return data.map(l => ({
        code: l.language_code,
        name: l.language_name,
        nativeName: l.native_name,
      }));
    },
  });

  // Fetch translations for current language
  const { data: translations, isLoading, refetch } = useQuery({
    queryKey: ['translations', language],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('translations')
        .select('translation_key, translation_value')
        .eq('language_code', language);
      
      if (error) throw error;
      
      const translationMap: Record<string, string> = {};
      data?.forEach(t => {
        translationMap[t.translation_key] = t.translation_value;
      });
      return translationMap;
    },
    enabled: language !== 'en', // Only fetch if not English (default)
  });

  const t = useCallback((key: string, fallback?: string): string => {
    // For English, use default translations
    if (language === 'en') {
      return defaultTranslations[key] || fallback || key;
    }
    // For other languages, check database translations, then fall back to English
    return translations?.[key] || defaultTranslations[key] || fallback || key;
  }, [language, translations]);

  const refetchTranslations = useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['translations'] });
    refetch();
  }, [queryClient, refetch]);

  return (
    <TranslationContext.Provider value={{
      t,
      language,
      setLanguage,
      isLoading,
      availableLanguages: languages || [{ code: 'en', name: 'English', nativeName: 'English' }],
      refetchTranslations,
    }}>
      {children}
    </TranslationContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(TranslationContext);
  if (context === undefined) {
    throw new Error('useTranslation must be used within a TranslationProvider');
  }
  return context;
}

// Export default translations for the sync function
export { defaultTranslations };

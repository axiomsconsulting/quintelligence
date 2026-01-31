import { useState, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useBranding } from '@/contexts/BrandingContext';
import { useTranslation, defaultTranslations } from '@/contexts/TranslationContext';
import { useRolePermissions } from '@/hooks/useRolePermissions';
import { ThemeManager } from './ThemeManager';
import { 
  Palette,
  Upload,
  Save,
  Loader2,
  Image,
  Globe,
  RefreshCw,
  Building2,
  Type,
  FileText,
  Languages,
  Shield,
  Lock,
  Code
} from 'lucide-react';

// Italian translations for default text
const italianTranslations: Record<string, string> = {
  // Auth
  'auth.signin': 'Accedi',
  'auth.signup': 'Registrati',
  'auth.email': 'Email',
  'auth.password': 'Password',
  'auth.forgotPassword': 'Password dimenticata?',
  'auth.securePortal': 'Portale di Accesso Sicuro',
  'auth.licensedTo': 'Concesso in licenza a',
  
  // Navigation
  'nav.dashboard': 'Pannello di Controllo',
  'nav.valuation': 'Valutazione',
  'nav.comparables': 'Database Comparabili',
  'nav.training': 'Addestramento Modello',
  'nav.ml': 'Dashboard ML',
  'nav.settings': 'Impostazioni',
  'nav.users': 'Gestione Utenti',
  'nav.bulkUpload': 'Caricamento Massivo',
  'nav.scenarios': 'Analisi Scenari',
  'nav.reasonCodes': 'Codici Motivo',
  'nav.api': 'Documentazione API',
  
  // Common
  'common.save': 'Salva',
  'common.cancel': 'Annulla',
  'common.delete': 'Elimina',
  'common.edit': 'Modifica',
  'common.loading': 'Caricamento...',
  'common.search': 'Cerca',
  'common.filter': 'Filtra',
  'common.export': 'Esporta',
  'common.import': 'Importa',
  'common.submit': 'Invia',
  'common.close': 'Chiudi',
  'common.yes': 'Sì',
  'common.no': 'No',
  'common.actions': 'Azioni',
  'common.status': 'Stato',
  'common.date': 'Data',
  'common.price': 'Prezzo',
  'common.year': 'Anno',
  'common.mileage': 'Chilometraggio',
  
  // Settings
  'settings.branding': 'Marchio',
  'settings.branding.description': 'Personalizza aspetto e marchio dell\'app',
  'settings.branding.appName': 'Nome Applicazione',
  'settings.branding.clientName': 'Nome Cliente',
  'settings.branding.tagline': 'Slogan',
  'settings.branding.loginDescription': 'Descrizione Pagina di Login',
  'settings.branding.logo': 'Logo',
  'settings.branding.favicon': 'Favicon',
  'settings.branding.uploadLogo': 'Carica Logo',
  'settings.branding.uploadFavicon': 'Carica Favicon',
  'settings.branding.language': 'Lingua Predefinita',
  'settings.branding.runTranslation': 'Esegui Sincronizzazione Traduzioni',
  'settings.branding.translationDescription': 'Sincronizza tutto il testo dell\'app nel database delle traduzioni',
  
  // Comparables
  'comparables.title': 'Database Comparabili',
  'comparables.description': 'Annunci autobus recuperati da siti d\'asta UE per addestramento ML',
  'comparables.browse': 'Sfoglia Dati',
  'comparables.scrape': 'Scraper Siti',
  'comparables.jobs': 'Cronologia Scraping',
  'comparables.schedule': 'Impostazioni Pianificazione',
  'comparables.dedup': 'Deduplicazione',
  
  // Dashboard
  'dashboard.title': 'Pannello di Controllo',
  'dashboard.totalRecords': 'Record Totali',
  'dashboard.avgPrice': 'Prezzo Medio',
  'dashboard.dataSources': 'Fonti Dati',
  'dashboard.qualityScore': 'Punteggio Qualità',
};

export function BrandingSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { branding, refetch } = useBranding();
  const { availableLanguages } = useTranslation();
  const { canManageBranding, isSuperuser } = useRolePermissions();
  
  const logoInputRef = useRef<HTMLInputElement>(null);
  const faviconInputRef = useRef<HTMLInputElement>(null);

  const [formData, setFormData] = useState({
    app_name: branding?.app_name || 'Bus Valuation Engine',
    client_name: branding?.client_name || '',
    tagline: branding?.tagline || 'Secure Access Portal',
    login_description: branding?.login_description || '',
    default_language: branding?.default_language || 'en',
    api_display_url: branding?.api_display_url || '',
  });

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingFavicon, setUploadingFavicon] = useState(false);

  // Disabled state for superusers
  const isDisabled = !canManageBranding;

  // Update branding settings
  const updateBrandingMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      const { error } = await supabase
        .from('branding_settings')
        .update(data)
        .eq('id', branding?.id);
      
      if (error) throw error;
    },
    onSuccess: () => {
      toast({ title: 'Branding updated successfully' });
      refetch();
      queryClient.invalidateQueries({ queryKey: ['branding-settings'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Update failed', description: error.message, variant: 'destructive' });
    },
  });

  // Upload file to storage
  const uploadFile = async (file: File, type: 'logo' | 'favicon') => {
    const setter = type === 'logo' ? setUploadingLogo : setUploadingFavicon;
    setter(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${type}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('branding')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('branding')
        .getPublicUrl(filePath);

      // Update branding settings with new URL
      const updateField = type === 'logo' ? 'logo_url' : 'favicon_url';
      const { error: updateError } = await supabase
        .from('branding_settings')
        .update({ [updateField]: publicUrl })
        .eq('id', branding?.id);

      if (updateError) throw updateError;

      toast({ title: `${type === 'logo' ? 'Logo' : 'Favicon'} uploaded successfully` });
      refetch();
    } catch (error: any) {
      toast({ title: 'Upload failed', description: error.message, variant: 'destructive' });
    } finally {
      setter(false);
    }
  };

  // Run translation sync
  const translationSyncMutation = useMutation({
    mutationFn: async () => {
      // Get all supported languages except English
      const { data: languages } = await supabase
        .from('supported_languages')
        .select('language_code')
        .neq('language_code', 'en')
        .eq('is_active', true);

      if (!languages) return { synced: 0 };

      let totalSynced = 0;

      for (const lang of languages) {
        const translations = lang.language_code === 'it' ? italianTranslations : {};
        
        for (const [key, englishValue] of Object.entries(defaultTranslations)) {
          const translatedValue = translations[key] || englishValue; // Fallback to English

          // Upsert translation
          const { error } = await supabase
            .from('translations')
            .upsert({
              language_code: lang.language_code,
              translation_key: key,
              translation_value: translatedValue,
              category: key.split('.')[0],
            }, {
              onConflict: 'language_code,translation_key',
            });

          if (!error) totalSynced++;
        }
      }

      return { synced: totalSynced };
    },
    onSuccess: (data) => {
      toast({ 
        title: 'Translation sync completed', 
        description: `Synced ${data.synced} translations to the database.` 
      });
      queryClient.invalidateQueries({ queryKey: ['translations'] });
    },
    onError: (error: Error) => {
      toast({ title: 'Sync failed', description: error.message, variant: 'destructive' });
    },
  });

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'logo' | 'favicon') => {
    const file = e.target.files?.[0];
    if (file) {
      uploadFile(file, type);
    }
  };

  return (
    <div className="space-y-6">
      {/* Superuser notice */}
      {isSuperuser && (
        <Alert>
          <Shield className="h-4 w-4" />
          <AlertDescription className="flex items-center gap-2">
            <Lock className="h-3 w-3" />
            View-Only Mode: As a Superuser, you can view branding settings but cannot make changes.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-primary" />
            Branding Settings
          </CardTitle>
          <CardDescription>
            Customize your application's appearance, logo, and client branding
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* App Name & Client Name */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="app_name" className="flex items-center gap-2">
                <Type className="h-4 w-4" />
                Application Name
              </Label>
              <Input
                id="app_name"
                value={formData.app_name}
                onChange={(e) => setFormData(prev => ({ ...prev, app_name: e.target.value }))}
                placeholder="Bus Valuation Engine"
                disabled={isDisabled}
              />
              <p className="text-xs text-muted-foreground">
                Displayed in the browser tab and throughout the app
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="client_name" className="flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Client Name
              </Label>
              <Input
                id="client_name"
                value={formData.client_name}
                onChange={(e) => setFormData(prev => ({ ...prev, client_name: e.target.value }))}
                placeholder="Your Company Name"
              />
              <p className="text-xs text-muted-foreground">
                Shows as "Licensed to [Client Name]" on login and app header
              </p>
            </div>
          </div>

          {/* Tagline & Login Description */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="tagline">Tagline</Label>
              <Input
                id="tagline"
                value={formData.tagline}
                onChange={(e) => setFormData(prev => ({ ...prev, tagline: e.target.value }))}
                placeholder="Secure Access Portal"
              />
              <p className="text-xs text-muted-foreground">
                Displayed below the app name on the login page
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="login_description" className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Login Page Description
              </Label>
              <Textarea
                id="login_description"
                value={formData.login_description}
                onChange={(e) => setFormData(prev => ({ ...prev, login_description: e.target.value }))}
                placeholder="Welcome to our valuation platform..."
                rows={3}
              />
            </div>
          </div>

          <Separator />

          {/* Logo & Favicon Upload */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <Image className="h-4 w-4" />
                Logo
              </Label>
              <div className="flex items-center gap-4">
                {branding?.logo_url ? (
                  <div className="h-16 w-16 rounded-lg border bg-muted flex items-center justify-center overflow-hidden">
                    <img src={branding.logo_url} alt="Logo" className="max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <div className="h-16 w-16 rounded-lg border bg-muted flex items-center justify-center">
                    <Image className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <div>
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, 'logo')}
                  />
                  <Button
                    variant="outline"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={uploadingLogo}
                  >
                    {uploadingLogo ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 mr-2" />
                        Upload Logo
                      </>
                    )}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1">
                    Recommended: 200x200px PNG or SVG
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <Label className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                Favicon
              </Label>
              <div className="flex items-center gap-4">
                {branding?.favicon_url ? (
                  <div className="h-16 w-16 rounded-lg border bg-muted flex items-center justify-center overflow-hidden">
                    <img src={branding.favicon_url} alt="Favicon" className="max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <div className="h-16 w-16 rounded-lg border bg-muted flex items-center justify-center">
                    <Globe className="h-8 w-8 text-muted-foreground" />
                  </div>
                )}
                <div>
                  <input
                    ref={faviconInputRef}
                    type="file"
                    accept="image/*,.ico"
                    className="hidden"
                    onChange={(e) => handleFileSelect(e, 'favicon')}
                  />
                  <Button
                    variant="outline"
                    onClick={() => faviconInputRef.current?.click()}
                    disabled={uploadingFavicon}
                  >
                    {uploadingFavicon ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="h-4 w-4 mr-2" />
                        Upload Favicon
                      </>
                    )}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1">
                    Recommended: 32x32px ICO or PNG
                  </p>
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* API Branding */}
          <div className="space-y-4">
            <div>
              <Label className="flex items-center gap-2 text-base">
                <Code className="h-4 w-4" />
                API Branding
              </Label>
              <p className="text-sm text-muted-foreground mt-1">
                Configure how the API endpoint appears in documentation
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="api_display_url">Branded API URL</Label>
              <Input
                id="api_display_url"
                value={formData.api_display_url}
                onChange={(e) => setFormData(prev => ({ ...prev, api_display_url: e.target.value }))}
                placeholder="https://api.yourcompany.com"
                disabled={isDisabled}
              />
              <p className="text-xs text-muted-foreground">
                This URL is displayed in API documentation for branding purposes. Actual API requests use the backend URL.
              </p>
              {formData.api_display_url && (
                <div className="p-3 rounded-lg bg-muted/50 border">
                  <p className="text-xs text-muted-foreground mb-1">Preview:</p>
                  <code className="text-sm font-mono">{formData.api_display_url}/v1/valuate-bus</code>
                </div>
              )}
            </div>
          </div>

          {/* Language Settings */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label className="flex items-center gap-2 text-base">
                  <Languages className="h-4 w-4" />
                  Language Settings
                </Label>
                <p className="text-sm text-muted-foreground mt-1">
                  Set the default language for the application
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="default_language">Default Language</Label>
                <Select
                  value={formData.default_language}
                  onValueChange={(value) => setFormData(prev => ({ ...prev, default_language: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select language" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableLanguages.map(lang => (
                      <SelectItem key={lang.code} value={lang.code}>
                        {lang.name} ({lang.nativeName})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Translation Sync</Label>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => translationSyncMutation.mutate()}
                  disabled={translationSyncMutation.isPending}
                >
                  {translationSyncMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Syncing Translations...
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Run Translation Sync
                    </>
                  )}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Syncs all app text to the translation database for non-English languages
                </p>
              </div>
            </div>
          </div>

          <Separator />

          {/* Save Button */}
          <div className="flex justify-end">
            <Button
              onClick={() => updateBrandingMutation.mutate(formData)}
              disabled={updateBrandingMutation.isPending}
            >
              {updateBrandingMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 mr-2" />
                  Save Branding Settings
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Preview Card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Preview</CardTitle>
          <CardDescription>How your branding will appear</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border bg-muted/30 p-6 space-y-4">
            <div className="flex items-center gap-3">
              {branding?.logo_url ? (
                <img src={branding.logo_url} alt="Logo" className="h-10 w-10 object-contain" />
              ) : (
                <div className="h-10 w-10 rounded bg-primary/10 flex items-center justify-center">
                  <Building2 className="h-6 w-6 text-primary" />
                </div>
              )}
              <div>
                <p className="font-semibold">{formData.app_name || 'Bus Valuation Engine'}</p>
                {formData.client_name && (
                  <p className="text-xs text-muted-foreground">Licensed to {formData.client_name}</p>
                )}
              </div>
            </div>
            <Separator />
            <div className="text-center py-4">
              <p className="text-lg font-medium">{formData.app_name || 'Bus Valuation Engine'}</p>
              <p className="text-sm text-muted-foreground">{formData.tagline || 'Secure Access Portal'}</p>
              {formData.login_description && (
                <p className="text-xs text-muted-foreground mt-2 max-w-md mx-auto">
                  {formData.login_description}
                </p>
              )}
              {formData.client_name && (
                <Badge variant="outline" className="mt-3">
                  Licensed to {formData.client_name}
                </Badge>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Theme Manager */}
      <ThemeManager />
    </div>
  );
}

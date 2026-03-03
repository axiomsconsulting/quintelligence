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
  Lock
} from 'lucide-react';

// No hardcoded translations — AI sync handles all languages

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

  // Run AI-powered translation sync
  const [syncProgress, setSyncProgress] = useState<string>('');
  const translationSyncMutation = useMutation({
    mutationFn: async () => {
      // Step 1: Upsert English keys into translations table
      setSyncProgress('Saving English keys...');
      let totalSynced = 0;

      // Batch upsert English keys
      const englishEntries = Object.entries(defaultTranslations).map(([key, value]) => ({
        language_code: 'en',
        translation_key: key,
        translation_value: value,
        category: key.split('.')[0],
      }));

      // Upsert in batches of 50
      for (let i = 0; i < englishEntries.length; i += 50) {
        const batch = englishEntries.slice(i, i + 50);
        const { error } = await supabase
          .from('translations')
          .upsert(batch, { onConflict: 'language_code,translation_key' });
        if (!error) totalSynced += batch.length;
      }

      // Step 2: Get all non-English active languages
      const { data: languages } = await supabase
        .from('supported_languages')
        .select('language_code, language_name')
        .neq('language_code', 'en')
        .eq('is_active', true);

      if (!languages || languages.length === 0) return { synced: totalSynced, languages: 0 };

      // Step 3: For each language, call AI to translate
      for (const lang of languages) {
        setSyncProgress(`Translating to ${lang.language_name}...`);

        try {
          const { data: aiResult, error: fnError } = await supabase.functions.invoke('translate-sync', {
            body: {
              translations: defaultTranslations,
              targetLanguage: lang.language_code,
              targetLanguageName: lang.language_name,
            },
          });

          if (fnError) {
            console.error(`Translation error for ${lang.language_code}:`, fnError);
            continue;
          }

          const translated = aiResult?.translations || {};

          // Upsert translated values
          const entries = Object.entries(translated).map(([key, value]) => ({
            language_code: lang.language_code,
            translation_key: key,
            translation_value: value as string,
            category: key.split('.')[0],
          }));

          for (let i = 0; i < entries.length; i += 50) {
            const batch = entries.slice(i, i + 50);
            const { error } = await supabase
              .from('translations')
              .upsert(batch, { onConflict: 'language_code,translation_key' });
            if (!error) totalSynced += batch.length;
          }
        } catch (err) {
          console.error(`Failed to translate ${lang.language_code}:`, err);
        }
      }

      setSyncProgress('');
      return { synced: totalSynced, languages: languages.length };
    },
    onSuccess: (data) => {
      toast({ 
        title: 'AI Translation sync completed', 
        description: `Synced ${data.synced} translations across ${data.languages} language(s).` 
      });
      queryClient.invalidateQueries({ queryKey: ['translations'] });
    },
    onError: (error: Error) => {
      setSyncProgress('');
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
                <Label>AI Translation Sync</Label>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => translationSyncMutation.mutate()}
                  disabled={translationSyncMutation.isPending}
                >
                  {translationSyncMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {syncProgress || 'Syncing...'}
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2" />
                      Run Translation Sync
                    </>
                  )}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Uses AI to translate all {Object.keys(defaultTranslations).length} app strings to every active language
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

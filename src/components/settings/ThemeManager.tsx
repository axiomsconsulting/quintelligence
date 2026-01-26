import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useTranslation } from '@/contexts/TranslationContext';
import { 
  Palette, 
  Globe, 
  Check, 
  Trash2, 
  Edit3, 
  Plus,
  Loader2,
  Sparkles,
  Download
} from 'lucide-react';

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
  [key: string]: string;
}

interface Theme {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
  is_default: boolean;
  source_url: string | null;
  colors: ThemeColors;
  fonts: ThemeFonts;
  border_radius: string;
  created_at: string;
}

export function ThemeManager() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [themes, setThemes] = useState<Theme[]>([]);
  const [loading, setLoading] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [parseUrl, setParseUrl] = useState('');
  const [themeName, setThemeName] = useState('');
  const [editingTheme, setEditingTheme] = useState<Theme | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  useEffect(() => {
    fetchThemes();
  }, []);

  const fetchThemes = async () => {
    const { data, error } = await supabase
      .from('themes')
      .select('*')
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching themes:', error);
    } else {
      setThemes((data || []).map(theme => ({
        ...theme,
        colors: theme.colors as unknown as ThemeColors,
        fonts: theme.fonts as unknown as ThemeFonts
      })));
    }
    setLoading(false);
  };

  const parseWebsiteTheme = async () => {
    if (!parseUrl || !themeName) {
      toast({
        title: 'Missing information',
        description: 'Please enter both a URL and theme name',
        variant: 'destructive',
      });
      return;
    }

    setParsing(true);
    try {
      const { data, error } = await supabase.functions.invoke('parse-website-theme', {
        body: { url: parseUrl, themeName },
      });

      if (error) throw error;

      if (data.success) {
        toast({
          title: 'Theme created!',
          description: `"${themeName}" has been parsed and saved.`,
        });
        setParseUrl('');
        setThemeName('');
        fetchThemes();
      } else {
        throw new Error(data.error || 'Failed to parse theme');
      }
    } catch (error) {
      console.error('Error parsing theme:', error);
      toast({
        title: 'Parse failed',
        description: error instanceof Error ? error.message : 'Could not parse website theme',
        variant: 'destructive',
      });
    } finally {
      setParsing(false);
    }
  };

  const activateTheme = async (themeId: string) => {
    // Deactivate all themes first
    await supabase.from('themes').update({ is_active: false }).neq('id', 'none');
    
    // Activate selected theme
    const { error } = await supabase
      .from('themes')
      .update({ is_active: true })
      .eq('id', themeId);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to activate theme',
        variant: 'destructive',
      });
    } else {
      toast({ title: 'Theme activated!' });
      fetchThemes();
      // Apply theme immediately
      const theme = themes.find(t => t.id === themeId);
      if (theme) applyTheme(theme);
    }
  };

  const applyTheme = (theme: Theme) => {
    const root = document.documentElement;
    
    // Apply colors
    Object.entries(theme.colors).forEach(([key, value]) => {
      const cssVar = key.replace(/([A-Z])/g, '-$1').toLowerCase();
      root.style.setProperty(`--${cssVar}`, value);
    });

    // Apply border radius
    root.style.setProperty('--radius', theme.border_radius);

    // Apply fonts
    if (theme.fonts.primary) {
      root.style.setProperty('--font-sans', theme.fonts.primary);
    }
    if (theme.fonts.mono) {
      root.style.setProperty('--font-mono', theme.fonts.mono);
    }
  };

  const deleteTheme = async (themeId: string) => {
    const { error } = await supabase
      .from('themes')
      .delete()
      .eq('id', themeId);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete theme',
        variant: 'destructive',
      });
    } else {
      toast({ title: 'Theme deleted' });
      fetchThemes();
    }
  };

  const saveThemeEdits = async () => {
    if (!editingTheme) return;

    const { error } = await supabase
      .from('themes')
      .update({
        name: editingTheme.name,
        description: editingTheme.description,
        colors: JSON.parse(JSON.stringify(editingTheme.colors)),
        fonts: JSON.parse(JSON.stringify(editingTheme.fonts)),
        border_radius: editingTheme.border_radius,
      })
      .eq('id', editingTheme.id);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to save theme',
        variant: 'destructive',
      });
    } else {
      toast({ title: 'Theme saved!' });
      setShowEditor(false);
      setEditingTheme(null);
      fetchThemes();
    }
  };

  const ColorInput = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
    <div className="flex items-center gap-2">
      <div 
        className="w-8 h-8 rounded border border-border flex-shrink-0"
        style={{ backgroundColor: `hsl(${value})` }}
      />
      <div className="flex-1 min-w-0">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <Input 
          value={value} 
          onChange={(e) => onChange(e.target.value)}
          className="h-7 text-xs"
          placeholder="H S% L%"
        />
      </div>
    </div>
  );

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  const activeTheme = themes.find(t => t.is_active);
  const defaultThemes = themes.filter(t => t.is_default);
  const customThemes = themes.filter(t => !t.is_default);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Palette className="h-5 w-5" />
          {t('settings.themeManager', 'Theme Manager')}
        </CardTitle>
        <CardDescription>
          {t('settings.themeManagerDesc', 'Customize colors, fonts, and styling from website parsing or templates')}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Parse from Website */}
        <div className="p-4 border border-dashed border-primary/50 rounded-lg bg-primary/5">
          <div className="flex items-center gap-2 mb-3">
            <Globe className="h-4 w-4 text-primary" />
            <span className="font-medium text-sm">{t('settings.parseFromWebsite', 'Parse Theme from Website')}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs">{t('settings.websiteUrl', 'Website URL')}</Label>
              <Input 
                placeholder="https://example.com" 
                value={parseUrl}
                onChange={(e) => setParseUrl(e.target.value)}
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs">{t('settings.themeName', 'Theme Name')}</Label>
              <Input 
                placeholder="My Corporate Theme" 
                value={themeName}
                onChange={(e) => setThemeName(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <Button 
            onClick={parseWebsiteTheme} 
            disabled={parsing || !parseUrl || !themeName}
            className="mt-3"
            size="sm"
          >
            {parsing ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {t('common.parsing', 'Parsing...')}
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                {t('settings.extractTheme', 'Extract Theme')}
              </>
            )}
          </Button>
        </div>

        {/* Active Theme */}
        {activeTheme && (
          <div className="p-3 bg-primary/10 border border-primary/30 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-primary" />
                <span className="font-medium text-sm">{t('settings.activeTheme', 'Active')}:</span>
                <span className="text-sm">{activeTheme.name}</span>
              </div>
              <div className="flex gap-1">
                {activeTheme.colors && (
                  <div className="flex -space-x-1">
                    {['primary', 'secondary', 'accent', 'background'].map(key => (
                      <div 
                        key={key}
                        className="w-4 h-4 rounded-full border border-background"
                        style={{ backgroundColor: `hsl(${(activeTheme.colors as Record<string, string>)[key]})` }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Theme Lists */}
        <Tabs defaultValue="default" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="default">
              {t('settings.defaultThemes', 'Default Templates')} ({defaultThemes.length})
            </TabsTrigger>
            <TabsTrigger value="custom">
              {t('settings.customThemes', 'Custom Themes')} ({customThemes.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value="default" className="mt-4">
            <ScrollArea className="h-[300px]">
              <div className="grid gap-3">
                {defaultThemes.map(theme => (
                  <ThemeCard 
                    key={theme.id} 
                    theme={theme} 
                    onActivate={activateTheme}
                    onEdit={(t) => { setEditingTheme(t); setShowEditor(true); }}
                    onDelete={deleteTheme}
                  />
                ))}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="custom" className="mt-4">
            <ScrollArea className="h-[300px]">
              {customThemes.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  {t('settings.noCustomThemes', 'No custom themes yet. Parse a website to create one!')}
                </div>
              ) : (
                <div className="grid gap-3">
                  {customThemes.map(theme => (
                    <ThemeCard 
                      key={theme.id} 
                      theme={theme} 
                      onActivate={activateTheme}
                      onEdit={(t) => { setEditingTheme(t); setShowEditor(true); }}
                      onDelete={deleteTheme}
                    />
                  ))}
                </div>
              )}
            </ScrollArea>
          </TabsContent>
        </Tabs>

        {/* Theme Editor Dialog */}
        <Dialog open={showEditor} onOpenChange={setShowEditor}>
          <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{t('settings.editTheme', 'Edit Theme')}</DialogTitle>
              <DialogDescription>
                {t('settings.editThemeDesc', 'Customize colors, fonts, and border radius')}
              </DialogDescription>
            </DialogHeader>
            
            {editingTheme && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>{t('settings.themeName', 'Theme Name')}</Label>
                    <Input 
                      value={editingTheme.name}
                      onChange={(e) => setEditingTheme({ ...editingTheme, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>{t('settings.borderRadius', 'Border Radius')}</Label>
                    <Input 
                      value={editingTheme.border_radius}
                      onChange={(e) => setEditingTheme({ ...editingTheme, border_radius: e.target.value })}
                      placeholder="0.5rem"
                    />
                  </div>
                </div>

                <div>
                  <Label className="mb-2 block">{t('settings.fonts', 'Fonts')}</Label>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <Label className="text-xs text-muted-foreground">Primary</Label>
                      <Input 
                        value={editingTheme.fonts.primary}
                        onChange={(e) => setEditingTheme({ 
                          ...editingTheme, 
                          fonts: { ...editingTheme.fonts, primary: e.target.value }
                        })}
                        className="h-8"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Heading</Label>
                      <Input 
                        value={editingTheme.fonts.heading}
                        onChange={(e) => setEditingTheme({ 
                          ...editingTheme, 
                          fonts: { ...editingTheme.fonts, heading: e.target.value }
                        })}
                        className="h-8"
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">Monospace</Label>
                      <Input 
                        value={editingTheme.fonts.mono}
                        onChange={(e) => setEditingTheme({ 
                          ...editingTheme, 
                          fonts: { ...editingTheme.fonts, mono: e.target.value }
                        })}
                        className="h-8"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <Label className="mb-2 block">{t('settings.colors', 'Colors')} (HSL format)</Label>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {Object.entries(editingTheme.colors).map(([key, value]) => (
                      <ColorInput 
                        key={key}
                        label={key}
                        value={value}
                        onChange={(v) => setEditingTheme({
                          ...editingTheme,
                          colors: { ...editingTheme.colors, [key]: v }
                        })}
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={() => setShowEditor(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button onClick={saveThemeEdits}>
                {t('common.save', 'Save Changes')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function ThemeCard({ 
  theme, 
  onActivate, 
  onEdit, 
  onDelete 
}: { 
  theme: Theme; 
  onActivate: (id: string) => void;
  onEdit: (theme: Theme) => void;
  onDelete: (id: string) => void;
}) {
  return (
    <div className={`p-3 border rounded-lg transition-all ${theme.is_active ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm truncate">{theme.name}</span>
            {theme.is_active && <Badge variant="default" className="text-[10px]">Active</Badge>}
            {theme.is_default && <Badge variant="secondary" className="text-[10px]">Template</Badge>}
          </div>
          {theme.description && (
            <p className="text-xs text-muted-foreground mt-1 truncate">{theme.description}</p>
          )}
          {theme.source_url && (
            <p className="text-[10px] text-muted-foreground mt-1 truncate flex items-center gap-1">
              <Globe className="h-3 w-3" />
              {theme.source_url}
            </p>
          )}
        </div>

        {/* Color preview */}
        <div className="flex -space-x-1 flex-shrink-0">
          {['primary', 'secondary', 'accent', 'muted'].map(key => (
            <div 
              key={key}
              className="w-5 h-5 rounded-full border-2 border-background"
              style={{ backgroundColor: `hsl(${(theme.colors as Record<string, string>)[key]})` }}
              title={key}
            />
          ))}
        </div>
      </div>

      <div className="flex gap-2 mt-3">
        {theme.is_active ? (
          <Button size="sm" variant="secondary" className="h-7 text-xs" disabled>
            <Check className="h-3 w-3 mr-1" />
            Activated
          </Button>
        ) : (
          <Button size="sm" variant="default" className="h-7 text-xs" onClick={() => onActivate(theme.id)}>
            <Check className="h-3 w-3 mr-1" />
            Activate
          </Button>
        )}
        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => onEdit(theme)}>
          <Edit3 className="h-3 w-3 mr-1" />
          Edit
        </Button>
        {!theme.is_default && (
          <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive hover:text-destructive" onClick={() => onDelete(theme.id)}>
            <Trash2 className="h-3 w-3" />
          </Button>
        )}
      </div>
    </div>
  );
}

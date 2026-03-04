import { useState, useEffect } from 'react';
import { Sparkles, Monitor, Hand, Loader2, Link as LinkIcon } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { useDemo, type DemoMode } from '@/components/demo/DemoContext';

interface DbSettings {
  id: string;
  enabled: boolean;
  mode: string;
  default_delay: number;
  default_scroll_speed: number;
  demo_fetch_url: string | null;
}

export function DemoSettingsPanel() {
  const { refreshSettings } = useDemo();
  const [settings, setSettings] = useState<DbSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('demo_settings' as any).select('*').limit(1).maybeSingle();
      if (data) setSettings(data as any);
      setLoading(false);
    })();
  }, []);

  const update = async (partial: Partial<DbSettings>) => {
    if (!settings) return;
    const updated = { ...settings, ...partial };
    setSettings(updated);

    const { error } = await supabase
      .from('demo_settings' as any)
      .update(partial as any)
      .eq('id', settings.id);

    if (error) {
      toast.error('Failed to save feature settings');
    } else {
      toast.success('Feature settings saved');
      refreshSettings();
    }
  };

  if (loading) {
    return (
      <div className="stat-card flex items-center justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!settings) return null;

  return (
    <div className="stat-card">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-primary/10">
          <Sparkles className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">Features Mode</h2>
          <p className="text-sm text-muted-foreground">Control the automated walkthrough for presentations</p>
        </div>
      </div>

      {/* Enable/Disable */}
      <div className="flex items-center justify-between py-3 border-b border-border/50">
        <div>
          <p className="font-medium">Enable Feature Explorer</p>
          <p className="text-sm text-muted-foreground">Show the Feature Explorer tile on the Dashboard for all users</p>
        </div>
        <Switch
          checked={settings.enabled}
          onCheckedChange={(checked) => update({ enabled: checked })}
        />
      </div>

      {/* Mode Selection */}
      <div className="py-4 border-b border-border/50">
        <p className="font-medium mb-3">Default Mode</p>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => update({ mode: 'automatic' })}
            className={cn(
              'p-4 rounded-lg border-2 text-center transition-all',
              settings.mode === 'automatic'
                ? 'border-primary bg-primary/5'
                : 'border-border hover:border-primary/50'
            )}
          >
            <Monitor className="w-5 h-5 mx-auto mb-2 text-primary" />
            <span className="text-sm font-medium">Automatic</span>
            <p className="text-xs text-muted-foreground mt-1">Auto-navigates, scrolls & fills forms with timed delays</p>
          </button>
          <button
            onClick={() => update({ mode: 'manual' })}
            className={cn(
              'p-4 rounded-lg border-2 text-center transition-all',
              settings.mode === 'manual'
                ? 'border-primary bg-primary/5'
                : 'border-border hover:border-primary/50'
            )}
          >
            <Hand className="w-5 h-5 mx-auto mb-2 text-primary" />
            <span className="text-sm font-medium">Manual</span>
            <p className="text-xs text-muted-foreground mt-1">User controls pace with next/prev — no auto-scroll or delay</p>
          </button>
        </div>
      </div>

      {/* Default Delay */}
      {settings.mode === 'automatic' && (
        <div className="py-4 border-b border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Step Delay</p>
              <p className="text-sm text-muted-foreground">Time on each step before advancing</p>
            </div>
            <span className="text-sm font-mono text-primary">{settings.default_delay}s</span>
          </div>
          <Slider
            value={[settings.default_delay]}
            min={2}
            max={10}
            step={1}
            onValueChange={([v]) => update({ default_delay: v })}
          />
        </div>
      )}

      {/* Default Scroll Speed */}
      {settings.mode === 'automatic' && (
        <div className="py-4 border-b border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Scroll Speed</p>
              <p className="text-sm text-muted-foreground">Pixels per second for auto-scroll</p>
            </div>
            <span className="text-sm font-mono text-primary">{settings.default_scroll_speed}px/s</span>
          </div>
          <Slider
            value={[settings.default_scroll_speed]}
            min={100}
            max={800}
            step={50}
            onValueChange={([v]) => update({ default_scroll_speed: v })}
          />
        </div>
      )}

      {/* Demo Fetch URL */}
      <div className="py-4 space-y-3">
        <div className="flex items-center gap-2">
          <LinkIcon className="w-4 h-4 text-primary" />
          <div>
            <p className="font-medium">Demo Fetch URL</p>
            <p className="text-sm text-muted-foreground">URL used in the "Fetch from URL" demo step</p>
          </div>
        </div>
        <Input
          value={settings.demo_fetch_url || ''}
          onChange={(e) => setSettings(s => s ? { ...s, demo_fetch_url: e.target.value } : s)}
          onBlur={() => update({ demo_fetch_url: settings.demo_fetch_url } as any)}
          placeholder="https://fleequid.com/en/..."
          className="text-sm font-mono"
        />
      </div>
    </div>
  );
}

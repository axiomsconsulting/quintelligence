import { useState, useEffect } from 'react';
import { Sparkles, Monitor, Hand } from 'lucide-react';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';
import { loadDemoSettings, saveDemoSettings, DEFAULT_DEMO_SETTINGS, type DemoSettings, type DemoMode } from '@/components/demo/DemoContext';

export function DemoSettingsPanel() {
  const [settings, setSettings] = useState<DemoSettings>(DEFAULT_DEMO_SETTINGS);

  useEffect(() => {
    setSettings(loadDemoSettings());
  }, []);

  const update = (partial: Partial<DemoSettings>) => {
    const updated = { ...settings, ...partial };
    setSettings(updated);
    saveDemoSettings(updated);
    toast.success('Demo settings saved');
  };

  return (
    <div className="stat-card">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-2 rounded-lg bg-primary/10">
          <Sparkles className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h2 className="text-lg font-semibold">Demo Mode</h2>
          <p className="text-sm text-muted-foreground">Control the automated walkthrough for presentations</p>
        </div>
      </div>

      {/* Enable/Disable */}
      <div className="flex items-center justify-between py-3 border-b border-border/50">
        <div>
          <p className="font-medium">Enable Demo Button</p>
          <p className="text-sm text-muted-foreground">Show the floating "Demo ✨" button for all users</p>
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

      {/* Default Delay — only relevant for automatic */}
      {settings.mode === 'automatic' && (
        <div className="py-4 border-b border-border/50 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Step Delay</p>
              <p className="text-sm text-muted-foreground">Time on each step before advancing</p>
            </div>
            <span className="text-sm font-mono text-primary">{settings.defaultDelay}s</span>
          </div>
          <Slider
            value={[settings.defaultDelay]}
            min={2}
            max={10}
            step={1}
            onValueChange={([v]) => update({ defaultDelay: v })}
          />
          <p className="text-xs text-muted-foreground">
            Total estimated walkthrough: ~{Math.round(settings.defaultDelay * 25 / 60 + 2)} minutes (25 steps)
          </p>
        </div>
      )}

      {/* Default Scroll Speed — only for automatic */}
      {settings.mode === 'automatic' && (
        <div className="py-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Scroll Speed</p>
              <p className="text-sm text-muted-foreground">Pixels per second for auto-scroll</p>
            </div>
            <span className="text-sm font-mono text-primary">{settings.defaultScrollSpeed}px/s</span>
          </div>
          <Slider
            value={[settings.defaultScrollSpeed]}
            min={100}
            max={800}
            step={50}
            onValueChange={([v]) => update({ defaultScrollSpeed: v })}
          />
        </div>
      )}
    </div>
  );
}

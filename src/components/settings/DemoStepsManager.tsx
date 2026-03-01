import { useState, useEffect, useCallback } from 'react';
import { ChevronUp, ChevronDown, Loader2, Save, GripVertical, Check } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useDemo } from '@/components/demo/DemoContext';

interface DbStep {
  id: string;
  step_key: string;
  title: string;
  description: string;
  route: string;
  scroll_behavior: string;
  is_selected: boolean;
  sort_order: number;
  admin_only: boolean;
}

export function DemoStepsManager() {
  const { refreshSettings } = useDemo();
  const [steps, setSteps] = useState<DbStep[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [expandedStep, setExpandedStep] = useState<string | null>(null);

  const loadSteps = useCallback(async () => {
    const { data } = await supabase
      .from('demo_steps' as any)
      .select('id, step_key, title, description, route, scroll_behavior, is_selected, sort_order, admin_only')
      .order('sort_order', { ascending: true });
    if (data) setSteps(data as any);
    setLoading(false);
  }, []);

  useEffect(() => { loadSteps(); }, [loadSteps]);

  const selectedCount = steps.filter(s => s.is_selected).length;

  const toggleSelected = (id: string) => {
    setSteps(prev => prev.map(s => s.id === id ? { ...s, is_selected: !s.is_selected } : s));
    setDirty(true);
  };

  const updateField = (id: string, field: 'title' | 'description', value: string) => {
    setSteps(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
    setDirty(true);
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    const newSteps = [...steps];
    [newSteps[index], newSteps[target]] = [newSteps[target], newSteps[index]];
    // Reassign sort_order
    newSteps.forEach((s, i) => { s.sort_order = i + 1; });
    setSteps(newSteps);
    setDirty(true);
  };

  const saveAll = async () => {
    setSaving(true);
    try {
      // Update each step individually (batch)
      const promises = steps.map(step =>
        supabase
          .from('demo_steps' as any)
          .update({
            title: step.title,
            description: step.description,
            is_selected: step.is_selected,
            sort_order: step.sort_order,
          } as any)
          .eq('id', step.id)
      );
      await Promise.all(promises);
      setDirty(false);
      toast.success('Demo steps saved');
      refreshSettings();
    } catch {
      toast.error('Failed to save steps');
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="stat-card flex items-center justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="stat-card">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold">Demo Steps</h2>
          <p className="text-sm text-muted-foreground">
            {selectedCount} of {steps.length} steps selected
          </p>
        </div>
        <Button onClick={saveAll} disabled={!dirty || saving} size="sm" className="gap-2">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save Changes
        </Button>
      </div>

      <div className="space-y-1 max-h-[60vh] overflow-y-auto">
        {steps.map((step, index) => {
          const isExpanded = expandedStep === step.id;
          return (
            <div
              key={step.id}
              className={cn(
                'rounded-lg border transition-all',
                step.is_selected
                  ? 'border-primary/30 bg-primary/5'
                  : 'border-border/50 bg-muted/30 opacity-70'
              )}
            >
              <div className="flex items-center gap-2 px-3 py-2">
                <GripVertical className="h-4 w-4 text-muted-foreground/50 flex-shrink-0" />

                <Checkbox
                  checked={step.is_selected}
                  onCheckedChange={() => toggleSelected(step.id)}
                />

                <span className="text-xs font-mono text-muted-foreground w-6 flex-shrink-0">
                  {step.sort_order}
                </span>

                <button
                  onClick={() => setExpandedStep(isExpanded ? null : step.id)}
                  className="flex-1 text-left text-sm font-medium truncate hover:text-primary transition-colors"
                >
                  {step.title}
                </button>

                <Badge variant="outline" className="text-[9px] flex-shrink-0">
                  {step.route}
                </Badge>

                {step.admin_only && (
                  <Badge variant="secondary" className="text-[9px] flex-shrink-0">
                    Admin
                  </Badge>
                )}

                <div className="flex flex-shrink-0">
                  <button
                    onClick={() => moveStep(index, -1)}
                    disabled={index === 0}
                    className="p-1 rounded hover:bg-muted disabled:opacity-30 text-muted-foreground"
                  >
                    <ChevronUp className="h-3 w-3" />
                  </button>
                  <button
                    onClick={() => moveStep(index, 1)}
                    disabled={index === steps.length - 1}
                    className="p-1 rounded hover:bg-muted disabled:opacity-30 text-muted-foreground"
                  >
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="px-3 pb-3 space-y-2 border-t border-border/30 pt-2">
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Title</label>
                    <Input
                      value={step.title}
                      onChange={e => updateField(step.id, 'title', e.target.value)}
                      className="h-8 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Description</label>
                    <Textarea
                      value={step.description}
                      onChange={e => updateField(step.id, 'description', e.target.value)}
                      className="text-sm min-h-[60px]"
                    />
                  </div>
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span>Route: <code className="text-foreground">{step.route}</code></span>
                    <span>Scroll: <code className="text-foreground">{step.scroll_behavior}</code></span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronUp, ChevronDown, Loader2, Save, GripVertical, Plus, Trash2, Check, X, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { useDemo } from '@/components/demo/DemoContext';
import { VALID_INTERNAL_ROUTES } from '@/components/demo/demo-steps';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from '@/components/ui/alert-dialog';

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
  step_delay: number | null;
  step_scroll_speed: number | null;
}

function validateRoute(route: string): { valid: boolean; message: string } {
  if (!route.startsWith('/')) return { valid: false, message: 'Route must start with /' };
  const basePath = route.split('?')[0];
  const knownBases = VALID_INTERNAL_ROUTES.map(r => r.split('?')[0]);
  // Check exact match first
  if (VALID_INTERNAL_ROUTES.includes(route)) return { valid: true, message: 'Route exists' };
  // Check base path
  if (knownBases.includes(basePath)) return { valid: true, message: 'Route exists (with query params)' };
  return { valid: false, message: `Route "${basePath}" not found in app` };
}

export function DemoStepsManager() {
  const { refreshSettings, adminSettings } = useDemo();
  const [steps, setSteps] = useState<DbStep[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [expandedStep, setExpandedStep] = useState<string | null>(null);
  const dragItem = useRef<number | null>(null);
  const dragOverItem = useRef<number | null>(null);

  const loadSteps = useCallback(async () => {
    const { data } = await supabase
      .from('demo_steps' as any)
      .select('id, step_key, title, description, route, scroll_behavior, is_selected, sort_order, admin_only, step_delay, step_scroll_speed')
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

  const updateField = (id: string, field: keyof DbStep, value: any) => {
    setSteps(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
    setDirty(true);
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= steps.length) return;
    const newSteps = [...steps];
    [newSteps[index], newSteps[target]] = [newSteps[target], newSteps[index]];
    newSteps.forEach((s, i) => { s.sort_order = i + 1; });
    setSteps(newSteps);
    setDirty(true);
  };

  // Drag and drop
  const handleDragStart = (index: number) => { dragItem.current = index; };
  const handleDragEnter = (index: number) => { dragOverItem.current = index; };
  const handleDragEnd = () => {
    if (dragItem.current === null || dragOverItem.current === null || dragItem.current === dragOverItem.current) {
      dragItem.current = null;
      dragOverItem.current = null;
      return;
    }
    const newSteps = [...steps];
    const [dragged] = newSteps.splice(dragItem.current, 1);
    newSteps.splice(dragOverItem.current, 0, dragged);
    newSteps.forEach((s, i) => { s.sort_order = i + 1; });
    setSteps(newSteps);
    setDirty(true);
    dragItem.current = null;
    dragOverItem.current = null;
  };

  const addStep = () => {
    const newStep: DbStep = {
      id: crypto.randomUUID(),
      step_key: `custom-${Date.now()}`,
      title: 'New Step',
      description: '',
      route: '/',
      scroll_behavior: 'short',
      is_selected: false,
      sort_order: steps.length + 1,
      admin_only: false,
      step_delay: null,
      step_scroll_speed: null,
    };
    setSteps(prev => [...prev, newStep]);
    setExpandedStep(newStep.id);
    setDirty(true);
  };

  const deleteStep = async (id: string) => {
    // Try delete from DB
    await supabase.from('demo_steps' as any).delete().eq('id', id);
    setSteps(prev => {
      const filtered = prev.filter(s => s.id !== id);
      filtered.forEach((s, i) => { s.sort_order = i + 1; });
      return filtered;
    });
    setDirty(true);
    toast.success('Step deleted');
    refreshSettings();
  };

  const saveAll = async () => {
    setSaving(true);
    try {
      const promises = steps.map(step => {
        const payload = {
          step_key: step.step_key,
          title: step.title,
          description: step.description,
          route: step.route,
          scroll_behavior: step.scroll_behavior,
          is_selected: step.is_selected,
          sort_order: step.sort_order,
          admin_only: step.admin_only,
          step_delay: step.step_delay,
          step_scroll_speed: step.step_scroll_speed,
        } as any;

        // Upsert: if it's a new step (custom-*), insert; otherwise update
        return supabase.from('demo_steps' as any).upsert({ id: step.id, ...payload } as any, { onConflict: 'id' });
      });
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
          <h2 className="text-lg font-semibold">Feature Steps</h2>
          <p className="text-sm text-muted-foreground">
            {selectedCount} of {steps.length} steps selected · Drag to reorder
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={addStep} size="sm" variant="outline" className="gap-1">
            <Plus className="h-4 w-4" /> Add Step
          </Button>
          <Button onClick={saveAll} disabled={!dirty || saving} size="sm" className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save
          </Button>
        </div>
      </div>

      <div className="space-y-1 max-h-[60vh] overflow-y-auto">
        {steps.map((step, index) => {
          const isExpanded = expandedStep === step.id;
          const routeValidation = validateRoute(step.route);
          return (
            <div
              key={step.id}
              draggable
              onDragStart={() => handleDragStart(index)}
              onDragEnter={() => handleDragEnter(index)}
              onDragEnd={handleDragEnd}
              onDragOver={e => e.preventDefault()}
              className={cn(
                'rounded-lg border transition-all',
                step.is_selected
                  ? 'border-primary/30 bg-primary/5'
                  : 'border-border/50 bg-muted/30 opacity-70'
              )}
            >
              <div className="flex items-center gap-2 px-3 py-2">
                <GripVertical className="h-4 w-4 text-muted-foreground/50 flex-shrink-0 cursor-grab active:cursor-grabbing" />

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

                <Badge variant={routeValidation.valid ? 'outline' : 'destructive'} className="text-[9px] flex-shrink-0 gap-1">
                  {!routeValidation.valid && <AlertCircle className="h-2.5 w-2.5" />}
                  {step.route}
                </Badge>

                {step.step_delay !== null && (
                  <Badge variant="secondary" className="text-[9px] flex-shrink-0">{step.step_delay}s</Badge>
                )}

                {step.admin_only && (
                  <Badge variant="secondary" className="text-[9px] flex-shrink-0">Admin</Badge>
                )}

                <div className="flex flex-shrink-0">
                  <button onClick={() => moveStep(index, -1)} disabled={index === 0}
                    className="p-1 rounded hover:bg-muted disabled:opacity-30 text-muted-foreground">
                    <ChevronUp className="h-3 w-3" />
                  </button>
                  <button onClick={() => moveStep(index, 1)} disabled={index === steps.length - 1}
                    className="p-1 rounded hover:bg-muted disabled:opacity-30 text-muted-foreground">
                    <ChevronDown className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {isExpanded && (
                <div className="px-3 pb-3 space-y-3 border-t border-border/30 pt-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Title</label>
                      <Input value={step.title} onChange={e => updateField(step.id, 'title', e.target.value)} className="h-8 text-sm" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Route</label>
                      <div className="relative">
                        <Input value={step.route} onChange={e => updateField(step.id, 'route', e.target.value)}
                          className={cn('h-8 text-sm pr-8', !routeValidation.valid && 'border-destructive')} />
                        <span className="absolute right-2 top-1/2 -translate-y-1/2">
                          {routeValidation.valid
                            ? <Check className="h-3.5 w-3.5 text-primary" />
                            : <X className="h-3.5 w-3.5 text-destructive" />}
                        </span>
                      </div>
                      {!routeValidation.valid && <p className="text-[10px] text-destructive mt-0.5">{routeValidation.message}</p>}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Description</label>
                    <Textarea value={step.description} onChange={e => updateField(step.id, 'description', e.target.value)}
                      className="text-sm min-h-[60px]" />
                  </div>

                  {/* Per-step timing */}
                  <div className="rounded-lg bg-muted/50 p-3 space-y-3">
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Step Timing</p>

                    <div className="flex items-center justify-between">
                      <label className="text-xs text-muted-foreground">Custom Step Delay</label>
                      <Switch checked={step.step_delay !== null}
                        onCheckedChange={checked => updateField(step.id, 'step_delay', checked ? adminSettings.defaultDelay : null)} />
                    </div>
                    {step.step_delay !== null && (
                      <div className="flex items-center gap-3">
                        <Slider value={[step.step_delay]} min={1} max={15} step={1}
                          onValueChange={([v]) => updateField(step.id, 'step_delay', v)} className="flex-1" />
                        <span className="text-xs font-mono text-primary w-8 text-right">{step.step_delay}s</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between">
                      <label className="text-xs text-muted-foreground">Custom Scroll Speed</label>
                      <Switch checked={step.step_scroll_speed !== null}
                        onCheckedChange={checked => updateField(step.id, 'step_scroll_speed', checked ? adminSettings.defaultScrollSpeed : null)} />
                    </div>
                    {step.step_scroll_speed !== null && (
                      <div className="flex items-center gap-3">
                        <Slider value={[step.step_scroll_speed]} min={100} max={800} step={50}
                          onValueChange={([v]) => updateField(step.id, 'step_scroll_speed', v)} className="flex-1" />
                        <span className="text-xs font-mono text-primary w-14 text-right">{step.step_scroll_speed}px/s</span>
                      </div>
                    )}

                    {step.step_delay === null && step.step_scroll_speed === null && (
                      <p className="text-[10px] text-muted-foreground italic">Using global defaults ({adminSettings.defaultDelay}s delay, {adminSettings.defaultScrollSpeed}px/s scroll)</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex gap-4 text-xs text-muted-foreground">
                      <span>Scroll: <code className="text-foreground">{step.scroll_behavior}</code></span>
                      <span>Key: <code className="text-foreground">{step.step_key}</code></span>
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive gap-1 h-7">
                          <Trash2 className="h-3 w-3" /> Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete step?</AlertDialogTitle>
                          <AlertDialogDescription>This will permanently remove "{step.title}" from the demo.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction onClick={() => deleteStep(step.id)}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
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

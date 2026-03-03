import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEMO_STEPS, type DemoStep } from './demo-steps';
import { supabase } from '@/integrations/supabase/client';

export type DemoMode = 'automatic' | 'manual';

export interface DemoSettings {
  enabled: boolean;
  mode: DemoMode;
  defaultDelay: number;
  defaultScrollSpeed: number;
}

export const DEFAULT_DEMO_SETTINGS: DemoSettings = {
  enabled: true,
  mode: 'automatic',
  defaultDelay: 3,
  defaultScrollSpeed: 400,
};

interface DemoState {
  isDemoActive: boolean;
  isPaused: boolean;
  pausedByUser: boolean;
  currentStepIndex: number;
  stepDelay: number;
  scrollSpeed: number;
  countdown: number;
  elapsedTime: number;
  showSettings: boolean;
  steps: DemoStep[];
  mode: DemoMode;
  adminSettings: DemoSettings;
  settingsLoaded: boolean;
}

interface DemoContextValue extends DemoState {
  currentStep: DemoStep | null;
  totalSteps: number;
  startDemo: (modeOverride?: DemoMode, startIndex?: number) => void;
  pauseDemo: () => void;
  resumeDemo: () => void;
  stopDemo: () => void;
  nextStep: () => void;
  prevStep: () => void;
  setStepDelay: (delay: number) => void;
  setScrollSpeed: (speed: number) => void;
  setShowSettings: (show: boolean) => void;
  setCountdown: (c: number) => void;
  advanceStep: () => void;
  updateAdminSettings: (s: Partial<DemoSettings>) => void;
  refreshSettings: () => Promise<void>;
  pauseByUserInteraction: () => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

const FALLBACK_VALUE: DemoContextValue = {
  isDemoActive: false, isPaused: false, pausedByUser: false, currentStepIndex: 0,
  stepDelay: DEFAULT_DEMO_SETTINGS.defaultDelay, scrollSpeed: DEFAULT_DEMO_SETTINGS.defaultScrollSpeed,
  countdown: 0, elapsedTime: 0, showSettings: false, steps: [],
  mode: DEFAULT_DEMO_SETTINGS.mode, adminSettings: DEFAULT_DEMO_SETTINGS, settingsLoaded: false,
  currentStep: null, totalSteps: 0,
  startDemo: () => {}, pauseDemo: () => {}, resumeDemo: () => {}, stopDemo: () => {},
  nextStep: () => {}, prevStep: () => {}, setStepDelay: () => {}, setScrollSpeed: () => {},
  setShowSettings: () => {}, setCountdown: () => {}, advanceStep: () => {},
  updateAdminSettings: () => {}, refreshSettings: async () => {}, pauseByUserInteraction: () => {},
};

export function useDemo() {
  const ctx = useContext(DemoContext);
  return ctx ?? FALLBACK_VALUE;
}

async function loadFromDatabase(): Promise<{ settings: DemoSettings; steps: DemoStep[] }> {
  try {
    const [settingsRes, stepsRes] = await Promise.all([
      supabase.from('demo_settings' as any).select('*').limit(1).maybeSingle(),
      supabase.from('demo_steps' as any).select('*').eq('is_selected', true).order('sort_order', { ascending: true }),
    ]);

    const dbSettings = settingsRes.data as any;
    const dbSteps = (stepsRes.data ?? []) as any[];

    const settings: DemoSettings = dbSettings
      ? {
          enabled: dbSettings.enabled ?? true,
          mode: (dbSettings.mode as DemoMode) ?? 'automatic',
          defaultDelay: dbSettings.default_delay ?? 3,
          defaultScrollSpeed: dbSettings.default_scroll_speed ?? 400,
        }
      : DEFAULT_DEMO_SETTINGS;

    const steps: DemoStep[] = dbSteps.length > 0
      ? dbSteps.map((row: any) => ({
          id: row.step_key,
          title: row.title,
          route: row.route,
          explanation: row.description,
          scrollBehavior: row.scroll_behavior as 'short' | 'long' | 'none' | 'slow',
          actions: Array.isArray(row.actions) ? row.actions : [],
          waitForProcess: row.wait_for_process ?? false,
          waitTimeout: row.wait_timeout ?? 10000,
          adminOnly: row.admin_only ?? false,
          stepDelay: row.step_delay ?? null,
          stepScrollSpeed: row.step_scroll_speed ?? null,
        }))
      : DEMO_STEPS;

    return { settings, steps };
  } catch {
    return { settings: DEFAULT_DEMO_SETTINGS, steps: DEMO_STEPS };
  }
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();

  const [state, setState] = useState<DemoState>({
    isDemoActive: false,
    isPaused: false,
    pausedByUser: false,
    currentStepIndex: 0,
    stepDelay: DEFAULT_DEMO_SETTINGS.defaultDelay,
    scrollSpeed: DEFAULT_DEMO_SETTINGS.defaultScrollSpeed,
    countdown: 0,
    elapsedTime: 0,
    showSettings: false,
    steps: DEMO_STEPS,
    mode: DEFAULT_DEMO_SETTINGS.mode,
    adminSettings: DEFAULT_DEMO_SETTINGS,
    settingsLoaded: false,
  });

  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    loadFromDatabase().then(({ settings, steps }) => {
      setState(s => ({
        ...s,
        adminSettings: settings,
        steps,
        stepDelay: settings.defaultDelay,
        scrollSpeed: settings.defaultScrollSpeed,
        mode: settings.mode,
        settingsLoaded: true,
      }));
    });
  }, []);

  useEffect(() => {
    if (state.isDemoActive) {
      elapsedRef.current = setInterval(() => {
        setState(s => ({ ...s, elapsedTime: s.elapsedTime + 1 }));
      }, 1000);
    } else {
      if (elapsedRef.current) clearInterval(elapsedRef.current);
    }
    return () => { if (elapsedRef.current) clearInterval(elapsedRef.current); };
  }, [state.isDemoActive]);

  const refreshSettings = useCallback(async () => {
    const { settings, steps } = await loadFromDatabase();
    setState(s => ({ ...s, adminSettings: settings, steps, settingsLoaded: true }));
  }, []);

  const startDemo = useCallback(async (modeOverride?: DemoMode, startIndex?: number) => {
    const { settings, steps } = await loadFromDatabase();
    const mode = modeOverride || settings.mode;
    const idx = Math.min(startIndex ?? 0, steps.length - 1);
    setState(s => ({
      ...s,
      isDemoActive: true,
      isPaused: mode === 'manual',
      pausedByUser: false,
      currentStepIndex: Math.max(0, idx),
      elapsedTime: 0,
      countdown: mode === 'manual' ? 0 : settings.defaultDelay,
      stepDelay: settings.defaultDelay,
      scrollSpeed: settings.defaultScrollSpeed,
      mode,
      adminSettings: settings,
      steps,
    }));
    if (steps.length > 0) navigate(steps[Math.max(0, idx)].route);
  }, [navigate]);

  const stopDemo = useCallback(() => {
    setState(s => ({ ...s, isDemoActive: false, isPaused: false, pausedByUser: false, currentStepIndex: 0, countdown: 0, elapsedTime: 0 }));
  }, []);

  const pauseDemo = useCallback(() => { setState(s => ({ ...s, isPaused: true, pausedByUser: false })); }, []);
  const resumeDemo = useCallback(() => { setState(s => ({ ...s, isPaused: false, pausedByUser: false })); }, []);

  const pauseByUserInteraction = useCallback(() => {
    setState(s => {
      if (!s.isDemoActive || s.isPaused) return s;
      return { ...s, isPaused: true, pausedByUser: true };
    });
  }, []);

  const advanceStep = useCallback(() => {
    setState(s => {
      const next = s.currentStepIndex + 1;
      if (next >= s.steps.length) return { ...s, isDemoActive: false, isPaused: false, pausedByUser: false, countdown: 0 };
      // Check if next step is on same page (same route base path)
      const currentRoute = s.steps[s.currentStepIndex]?.route?.split('?')[0];
      const nextRoute = s.steps[next]?.route?.split('?')[0];
      const samePage = currentRoute === nextRoute;
      if (!samePage) {
        navigate(s.steps[next].route);
      } else {
        // Still navigate to update query params (tabs)
        navigate(s.steps[next].route);
      }
      return { ...s, currentStepIndex: next, countdown: s.mode === 'manual' ? 0 : s.stepDelay, isPaused: s.mode === 'manual', pausedByUser: false };
    });
  }, [navigate]);

  const nextStep = useCallback(() => advanceStep(), [advanceStep]);
  const prevStep = useCallback(() => {
    setState(s => {
      const prev = Math.max(0, s.currentStepIndex - 1);
      navigate(s.steps[prev].route);
      return { ...s, currentStepIndex: prev, countdown: s.mode === 'manual' ? 0 : s.stepDelay, isPaused: s.mode === 'manual', pausedByUser: false };
    });
  }, [navigate]);

  const setStepDelay = useCallback((delay: number) => { setState(s => ({ ...s, stepDelay: delay })); }, []);
  const setScrollSpeed = useCallback((speed: number) => { setState(s => ({ ...s, scrollSpeed: speed })); }, []);
  const setShowSettings = useCallback((show: boolean) => { setState(s => ({ ...s, showSettings: show })); }, []);
  const setCountdown = useCallback((c: number) => { setState(s => ({ ...s, countdown: c })); }, []);

  const updateAdminSettings = useCallback(async (partial: Partial<DemoSettings>) => {
    setState(s => ({ ...s, adminSettings: { ...s.adminSettings, ...partial } }));
    const dbUpdate: Record<string, any> = {};
    if (partial.enabled !== undefined) dbUpdate.enabled = partial.enabled;
    if (partial.mode !== undefined) dbUpdate.mode = partial.mode;
    if (partial.defaultDelay !== undefined) dbUpdate.default_delay = partial.defaultDelay;
    if (partial.defaultScrollSpeed !== undefined) dbUpdate.default_scroll_speed = partial.defaultScrollSpeed;
    if (Object.keys(dbUpdate).length > 0) {
      await supabase.from('demo_settings' as any).update(dbUpdate).neq('id', '00000000-0000-0000-0000-000000000000');
    }
  }, []);

  const currentStep = state.isDemoActive ? state.steps[state.currentStepIndex] ?? null : null;

  return (
    <DemoContext.Provider value={{
      ...state, currentStep, totalSteps: state.steps.length,
      startDemo, pauseDemo, resumeDemo, stopDemo, nextStep, prevStep,
      setStepDelay, setScrollSpeed, setShowSettings, setCountdown,
      advanceStep, updateAdminSettings, refreshSettings, pauseByUserInteraction,
    }}>
      {children}
    </DemoContext.Provider>
  );
}

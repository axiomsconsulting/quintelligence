import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEMO_STEPS, type DemoStep } from './demo-steps';
import { supabase } from '@/integrations/supabase/client';
import { useDemoChannelSender, type DemoChannelMessage } from '@/hooks/useDemoChannel';
import { useAirControlHost, type AirCommand } from '@/hooks/useAirControl';

export type DemoMode = 'automatic' | 'manual';

export interface DemoSettings {
  enabled: boolean;
  mode: DemoMode;
  defaultDelay: number;
  defaultScrollSpeed: number;
  demoFetchUrl: string;
}

export const DEFAULT_DEMO_SETTINGS: DemoSettings = {
  enabled: true,
  mode: 'automatic',
  defaultDelay: 3,
  defaultScrollSpeed: 400,
  demoFetchUrl: 'https://fleequid.com/en/auctions/dp/mercedes-benz-citaro-628-02-euro-6-220-kw-12140-mt-58022ce0-21d2-4633-b613-9dbac9d7ffbe',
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
  isSpeakerMode: boolean;
  visitedSteps: number[];
}

interface DemoContextValue extends DemoState {
  currentStep: DemoStep | null;
  totalSteps: number;
  airPin: string | null;
  isRemoteControlled: boolean;
  startDemo: (modeOverride?: DemoMode, startIndex?: number, startPaused?: boolean) => void;
  pauseDemo: () => void;
  resumeDemo: () => void;
  stopDemo: () => void;
  nextStep: () => void;
  prevStep: () => void;
  jumpToStep: (index: number) => void;
  setStepDelay: (delay: number) => void;
  setScrollSpeed: (speed: number) => void;
  setShowSettings: (show: boolean) => void;
  setCountdown: (c: number) => void;
  advanceStep: () => void;
  updateAdminSettings: (s: Partial<DemoSettings>) => void;
  refreshSettings: () => Promise<void>;
  pauseByUserInteraction: () => void;
  setSpeakerMode: (v: boolean) => void;
  openSpeakerWindow: () => void;
  stopRemoteControl: () => void;
}

const DemoContext = createContext<DemoContextValue | null>(null);

const FALLBACK_VALUE: DemoContextValue = {
  isDemoActive: false, isPaused: false, pausedByUser: false, currentStepIndex: 0,
  stepDelay: DEFAULT_DEMO_SETTINGS.defaultDelay, scrollSpeed: DEFAULT_DEMO_SETTINGS.defaultScrollSpeed,
  countdown: 0, elapsedTime: 0, showSettings: false, steps: [],
  mode: DEFAULT_DEMO_SETTINGS.mode, adminSettings: DEFAULT_DEMO_SETTINGS, settingsLoaded: false,
  isSpeakerMode: false, visitedSteps: [],
  currentStep: null, totalSteps: 0,
  airPin: null, isRemoteControlled: false,
  startDemo: () => {}, pauseDemo: () => {}, resumeDemo: () => {}, stopDemo: () => {},
  nextStep: () => {}, prevStep: () => {}, jumpToStep: () => {},
  setStepDelay: () => {}, setScrollSpeed: () => {},
  setShowSettings: () => {}, setCountdown: () => {}, advanceStep: () => {},
  updateAdminSettings: () => {}, refreshSettings: async () => {}, pauseByUserInteraction: () => {},
  setSpeakerMode: () => {}, openSpeakerWindow: () => {}, stopRemoteControl: () => {},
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
          demoFetchUrl: dbSettings.demo_fetch_url ?? DEFAULT_DEMO_SETTINGS.demoFetchUrl,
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
          speakerNotes: row.speaker_notes ?? '',
        }))
      : DEMO_STEPS;

    return { settings, steps };
  } catch {
    return { settings: DEFAULT_DEMO_SETTINGS, steps: DEMO_STEPS };
  }
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const { broadcast, onCommand } = useDemoChannelSender();
  const speakerWindowRef = useRef<Window | null>(null);
  const airControl = useAirControlHost();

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
    isSpeakerMode: false,
    visitedSteps: [],
  });

  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedLastTickRef = useRef<number>(Date.now());
  const elapsedAccumMs = useRef<number>(0);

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

  const isPausedRef = useRef(state.isPaused);
  useEffect(() => { isPausedRef.current = state.isPaused; }, [state.isPaused]);

  useEffect(() => {
    if (state.isDemoActive) {
      elapsedLastTickRef.current = Date.now();
      elapsedAccumMs.current = 0;
      elapsedRef.current = setInterval(() => {
        if (isPausedRef.current) {
          elapsedLastTickRef.current = Date.now();
          return;
        }
        const now = Date.now();
        const deltaMs = now - elapsedLastTickRef.current;
        elapsedLastTickRef.current = now;
        elapsedAccumMs.current += deltaMs;
        if (elapsedAccumMs.current >= 1000) {
          const wholeSeconds = Math.floor(elapsedAccumMs.current / 1000);
          elapsedAccumMs.current -= wholeSeconds * 1000;
          setState(s => ({ ...s, elapsedTime: s.elapsedTime + wholeSeconds }));
        }
      }, 250);
    } else {
      if (elapsedRef.current) clearInterval(elapsedRef.current);
    }
    return () => { if (elapsedRef.current) clearInterval(elapsedRef.current); };
  }, [state.isDemoActive]);

  // Build the state payload for broadcasting
  const buildStatePayload = useCallback(() => {
    return {
      isDemoActive: state.isDemoActive,
      isPaused: state.isPaused,
      currentStepIndex: state.currentStepIndex,
      totalSteps: state.steps.length,
      mode: state.mode,
      countdown: state.countdown,
      elapsedTime: state.elapsedTime,
      visitedSteps: state.visitedSteps,
      defaultDelay: state.stepDelay,
      steps: state.steps.map(s => ({
        id: s.id,
        title: s.title,
        route: s.route,
        explanation: s.explanation,
        speakerNotes: (s as any).speakerNotes ?? '',
        stepDelay: (s as any).stepDelay ?? null,
      })),
    };
  }, [state]);

  // Broadcast state to speaker window AND air controllers
  useEffect(() => {
    const payload = buildStatePayload();
    if (state.isSpeakerMode) {
      broadcast({ type: 'state', payload });
    }
    if (airControl.pin) {
      airControl.broadcastState(payload);
    }
  }, [state.isDemoActive, state.isPaused, state.currentStepIndex, state.countdown, state.elapsedTime, state.isSpeakerMode, state.visitedSteps, broadcast, airControl.pin, airControl.broadcastState, buildStatePayload]);

  // Listen for commands from speaker window
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  // Forward function refs for commands used in listeners
  const nextStep = useCallback(() => {
    setState(s => {
      const next = s.currentStepIndex + 1;
      if (next >= s.steps.length) return { ...s, isDemoActive: false, isPaused: false, pausedByUser: false, countdown: 0 };
      navigate(s.steps[next].route);
      return {
        ...s,
        currentStepIndex: next,
        countdown: s.mode === 'manual' ? 0 : s.stepDelay,
        isPaused: s.mode === 'manual',
        pausedByUser: false,
        visitedSteps: [...s.visitedSteps, next],
      };
    });
  }, [navigate]);

  const prevStep = useCallback(() => {
    setState(s => {
      const prev = Math.max(0, s.currentStepIndex - 1);
      navigate(s.steps[prev].route);
      return { ...s, currentStepIndex: prev, countdown: s.mode === 'manual' ? 0 : s.stepDelay, isPaused: s.mode === 'manual', pausedByUser: false };
    });
  }, [navigate]);

  const pauseDemo = useCallback(() => { setState(s => ({ ...s, isPaused: true, pausedByUser: false })); }, []);
  const resumeDemo = useCallback(() => { setState(s => ({ ...s, isPaused: false, pausedByUser: false })); }, []);

  const stopDemo = useCallback(() => {
    setState(s => ({ ...s, isDemoActive: false, isPaused: false, pausedByUser: false, currentStepIndex: 0, countdown: 0, elapsedTime: 0, visitedSteps: [] }));
    airControl.destroySession();
  }, [airControl]);

  const jumpToStep = useCallback((index: number) => {
    setState(s => {
      const clamped = Math.max(0, Math.min(index, s.steps.length - 1));
      navigate(s.steps[clamped].route);
      return {
        ...s,
        currentStepIndex: clamped,
        countdown: s.mode === 'manual' ? 0 : s.stepDelay,
        isPaused: s.mode === 'manual',
        pausedByUser: false,
        visitedSteps: [...s.visitedSteps, clamped],
      };
    });
  }, [navigate]);

  // Handle command from any source (speaker or air)
  const handleCommand = useCallback((action: string, index?: number, seconds?: number) => {
    switch (action) {
      case 'next': nextStep(); break;
      case 'prev': prevStep(); break;
      case 'pause': pauseDemo(); break;
      case 'resume': resumeDemo(); break;
      case 'stop': stopDemo(); break;
      case 'dock': setSpeakerMode(false); break;
      case 'jumpTo': if (index !== undefined) jumpToStep(index); break;
      case 'restart':
        setState(s => {
          if (s.steps.length > 0) navigate(s.steps[0].route);
          return {
            ...s,
            currentStepIndex: 0,
            elapsedTime: 0,
            countdown: s.mode === 'manual' ? 0 : s.stepDelay,
            isPaused: true,
            pausedByUser: false,
            visitedSteps: [0],
          };
        });
        break;
      case 'addTime':
        if (seconds !== undefined) {
          setState(s => ({ ...s, countdown: s.countdown + seconds }));
        }
        break;
      case 'resetElapsed':
        setState(s => ({ ...s, elapsedTime: 0 }));
        break;
    }
  }, [nextStep, prevStep, pauseDemo, resumeDemo, stopDemo, jumpToStep, navigate]);

  // Speaker channel commands
  useEffect(() => {
    return onCommand((msg: DemoChannelMessage) => {
      if (msg.type === 'request-state') {
        const s = stateRef.current;
        broadcast({
          type: 'state',
          payload: {
            isDemoActive: s.isDemoActive,
            isPaused: s.isPaused,
            currentStepIndex: s.currentStepIndex,
            totalSteps: s.steps.length,
            mode: s.mode,
            countdown: s.countdown,
            elapsedTime: s.elapsedTime,
            visitedSteps: s.visitedSteps,
            defaultDelay: s.stepDelay,
            steps: s.steps.map(st => ({
              id: st.id,
              title: st.title,
              route: st.route,
              explanation: st.explanation,
              speakerNotes: (st as any).speakerNotes ?? '',
              stepDelay: (st as any).stepDelay ?? null,
            })),
          },
        });
        return;
      }
      if (msg.type !== 'command') return;
      handleCommand(msg.action, msg.index, msg.seconds);
    });
  }, [onCommand, broadcast, handleCommand]);

  // Air control commands
  useEffect(() => {
    airControl.onCommand((cmd: AirCommand) => {
      handleCommand(cmd.action, (cmd as any).index, (cmd as any).seconds);
    });
  }, [airControl, handleCommand]);

  const refreshSettings = useCallback(async () => {
    const { settings, steps } = await loadFromDatabase();
    setState(s => ({ ...s, adminSettings: settings, steps, settingsLoaded: true }));
  }, []);

  const startDemo = useCallback(async (modeOverride?: DemoMode, startIndex?: number, startPaused?: boolean) => {
    const { settings, steps } = await loadFromDatabase();
    const mode = modeOverride || settings.mode;
    const idx = Math.min(startIndex ?? 0, steps.length - 1);
    const paused = startPaused ?? (mode === 'manual');
    setState(s => ({
      ...s,
      isDemoActive: true,
      isPaused: paused,
      pausedByUser: false,
      currentStepIndex: Math.max(0, idx),
      elapsedTime: 0,
      countdown: paused ? 0 : settings.defaultDelay,
      stepDelay: settings.defaultDelay,
      scrollSpeed: settings.defaultScrollSpeed,
      mode,
      adminSettings: settings,
      steps,
      visitedSteps: [Math.max(0, idx)],
    }));
    if (steps.length > 0) navigate(steps[Math.max(0, idx)].route);
    // Create air control session
    airControl.createSession();
  }, [navigate, airControl]);

  const pauseByUserInteraction = useCallback(() => {
    setState(s => {
      if (!s.isDemoActive || s.isPaused) return s;
      return { ...s, isPaused: true, pausedByUser: true };
    });
  }, []);

  const advanceStep = useCallback(() => nextStep(), [nextStep]);

  const setStepDelay = useCallback((delay: number) => { setState(s => ({ ...s, stepDelay: delay })); }, []);
  const setScrollSpeed = useCallback((speed: number) => { setState(s => ({ ...s, scrollSpeed: speed })); }, []);
  const setShowSettings = useCallback((show: boolean) => { setState(s => ({ ...s, showSettings: show })); }, []);
  const setCountdown = useCallback((c: number) => { setState(s => ({ ...s, countdown: c })); }, []);

  const setSpeakerMode = useCallback((v: boolean) => {
    setState(s => ({ ...s, isSpeakerMode: v }));
    if (!v && speakerWindowRef.current && !speakerWindowRef.current.closed) {
      speakerWindowRef.current.close();
      speakerWindowRef.current = null;
    }
  }, []);

  const openSpeakerWindow = useCallback(() => {
    const w = window.open('/speaker-view', 'speaker-view', 'width=900,height=700,menubar=no,toolbar=no');
    if (w) {
      speakerWindowRef.current = w;
      setSpeakerMode(true);
      const poll = setInterval(() => {
        if (w.closed) {
          clearInterval(poll);
          setSpeakerMode(false);
        }
      }, 1000);
    }
  }, [setSpeakerMode]);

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
      airPin: airControl.pin, isRemoteControlled: airControl.isRemoteControlled,
      stopRemoteControl: airControl.stopRemoteControl,
      startDemo, pauseDemo, resumeDemo, stopDemo, nextStep, prevStep, jumpToStep,
      setStepDelay, setScrollSpeed, setShowSettings, setCountdown,
      advanceStep, updateAdminSettings, refreshSettings, pauseByUserInteraction,
      setSpeakerMode, openSpeakerWindow,
    }}>
      {children}
    </DemoContext.Provider>
  );
}

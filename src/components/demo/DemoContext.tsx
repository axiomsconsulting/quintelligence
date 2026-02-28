import React, { createContext, useContext, useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { DEMO_STEPS, type DemoStep } from './demo-steps';

interface DemoState {
  isDemoActive: boolean;
  isPaused: boolean;
  currentStepIndex: number;
  stepDelay: number;
  scrollSpeed: number;
  countdown: number;
  elapsedTime: number;
  showSettings: boolean;
  steps: DemoStep[];
}

interface DemoContextValue extends DemoState {
  currentStep: DemoStep | null;
  totalSteps: number;
  startDemo: () => void;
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
}

const DemoContext = createContext<DemoContextValue | null>(null);

export function useDemo() {
  const ctx = useContext(DemoContext);
  if (!ctx) throw new Error('useDemo must be used within DemoProvider');
  return ctx;
}

export function DemoProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [state, setState] = useState<DemoState>({
    isDemoActive: false,
    isPaused: false,
    currentStepIndex: 0,
    stepDelay: 3,
    scrollSpeed: 400,
    countdown: 0,
    elapsedTime: 0,
    showSettings: false,
    steps: DEMO_STEPS,
  });

  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Elapsed timer — runs continuously from start, never pauses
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

  const startDemo = useCallback(() => {
    setState(s => ({
      ...s,
      isDemoActive: true,
      isPaused: false,
      currentStepIndex: 0,
      elapsedTime: 0,
      countdown: s.stepDelay,
    }));
    navigate(DEMO_STEPS[0].route);
  }, [navigate]);

  const stopDemo = useCallback(() => {
    setState(s => ({
      ...s,
      isDemoActive: false,
      isPaused: false,
      currentStepIndex: 0,
      countdown: 0,
      elapsedTime: 0,
    }));
  }, []);

  const pauseDemo = useCallback(() => {
    setState(s => ({ ...s, isPaused: true }));
  }, []);

  const resumeDemo = useCallback(() => {
    setState(s => ({ ...s, isPaused: false }));
  }, []);

  const advanceStep = useCallback(() => {
    setState(s => {
      const next = s.currentStepIndex + 1;
      if (next >= s.steps.length) {
        return { ...s, isDemoActive: false, isPaused: false, countdown: 0 };
      }
      navigate(s.steps[next].route);
      return { ...s, currentStepIndex: next, countdown: s.stepDelay };
    });
  }, [navigate]);

  const nextStep = useCallback(() => {
    advanceStep();
  }, [advanceStep]);

  const prevStep = useCallback(() => {
    setState(s => {
      const prev = Math.max(0, s.currentStepIndex - 1);
      navigate(s.steps[prev].route);
      return { ...s, currentStepIndex: prev, countdown: s.stepDelay };
    });
  }, [navigate]);

  const setStepDelay = useCallback((delay: number) => {
    setState(s => ({ ...s, stepDelay: delay }));
  }, []);

  const setScrollSpeed = useCallback((speed: number) => {
    setState(s => ({ ...s, scrollSpeed: speed }));
  }, []);

  const setShowSettings = useCallback((show: boolean) => {
    setState(s => ({ ...s, showSettings: show }));
  }, []);

  const setCountdown = useCallback((c: number) => {
    setState(s => ({ ...s, countdown: c }));
  }, []);

  const currentStep = state.isDemoActive ? state.steps[state.currentStepIndex] ?? null : null;

  return (
    <DemoContext.Provider value={{
      ...state,
      currentStep,
      totalSteps: state.steps.length,
      startDemo,
      pauseDemo,
      resumeDemo,
      stopDemo,
      nextStep,
      prevStep,
      setStepDelay,
      setScrollSpeed,
      setShowSettings,
      setCountdown,
      advanceStep,
    }}>
      {children}
    </DemoContext.Provider>
  );
}

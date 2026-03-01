import { useEffect, useRef, useState, useCallback } from 'react';
import { useDemo } from './DemoContext';
import { DemoCursor } from './DemoCursor';
import type { DemoAction } from './demo-steps';

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function setNativeValue(el: HTMLInputElement, value: string) {
  const proto = Object.getPrototypeOf(el);
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) {
    setter.call(el, value);
  } else {
    el.value = value;
  }
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

export function DemoEngine() {
  const {
    isDemoActive,
    isPaused,
    currentStepIndex,
    currentStep,
    stepDelay,
    scrollSpeed,
    mode,
    setCountdown,
    advanceStep,
    stopDemo,
    totalSteps,
  } = useDemo();

  const [cursorPos, setCursorPos] = useState({ x: -50, y: -50 });
  const [isClicking, setIsClicking] = useState(false);
  const [cursorVisible, setCursorVisible] = useState(false);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const processingRef = useRef(false);
  const pausedRef = useRef(isPaused);
  const modeRef = useRef(mode);

  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { modeRef.current = mode; }, [mode]);

  const waitWhilePaused = useCallback(async () => {
    while (pausedRef.current) await sleep(100);
  }, []);

  const executeAction = useCallback(async (action: DemoAction) => {
    // In manual mode, skip auto-actions (user controls)
    if (modeRef.current === 'manual') return;

    await waitWhilePaused();

    const selectors = action.target.split(',').map(s => s.trim());
    let el: Element | null = null;
    for (const sel of selectors) {
      el = document.querySelector(sel);
      if (el) break;
    }

    if (!el) return;

    const rect = el.getBoundingClientRect();
    setCursorPos({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    setCursorVisible(true);
    await sleep(400);

    switch (action.type) {
      case 'fill':
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          el.focus();
          setIsClicking(true);
          await sleep(150);
          setIsClicking(false);
          setNativeValue(el as HTMLInputElement, action.value || '');
        }
        break;
      case 'click':
        setIsClicking(true);
        await sleep(150);
        setIsClicking(false);
        (el as HTMLElement).click();
        break;
      case 'wait':
        await sleep(action.delay || 1000);
        break;
      case 'navigate-tab':
        (el as HTMLElement).click();
        break;
    }

    await sleep(action.delay || 200);
  }, [waitWhilePaused]);

  const executeScroll = useCallback(async (behavior: 'short' | 'long') => {
    // In manual mode, skip auto-scroll
    if (modeRef.current === 'manual') return;

    await waitWhilePaused();
    const docHeight = document.documentElement.scrollHeight;
    const viewHeight = window.innerHeight;

    if (behavior === 'short') {
      window.scrollTo({ top: (docHeight - viewHeight) / 2, behavior: 'smooth' });
      await sleep(800);
    } else {
      const third = (docHeight - viewHeight) / 3;
      window.scrollTo({ top: third, behavior: 'smooth' });
      await sleep(400);
      window.scrollTo({ top: third * 2, behavior: 'smooth' });
      await sleep(400);
      window.scrollTo({ top: docHeight, behavior: 'smooth' });
      await sleep(300);
    }
  }, [waitWhilePaused]);

  const waitForProcess = useCallback(async (timeout: number) => {
    if (modeRef.current === 'manual') return;
    const start = Date.now();
    while (Date.now() - start < timeout) {
      await waitWhilePaused();
      const result = document.querySelector('[data-testid="valuation-result"], .valuation-result, [class*="result"]');
      if (result) return;
      await sleep(500);
    }
  }, [waitWhilePaused]);

  // Process current step
  useEffect(() => {
    if (!isDemoActive || !currentStep || processingRef.current) return;

    processingRef.current = true;

    const processStep = async () => {
      await sleep(600);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      await sleep(300);

      // Execute actions (skipped in manual mode)
      for (const action of currentStep.actions) {
        await waitWhilePaused();
        await executeAction(action);
      }

      // Scroll (skipped in manual mode)
      await waitWhilePaused();
      await executeScroll(currentStep.scrollBehavior);

      // Wait for process (skipped in manual mode)
      if (currentStep.waitForProcess) {
        await waitForProcess(currentStep.waitTimeout || 10000);
      }

      setCursorVisible(false);

      // In manual mode: no countdown, user clicks next
      if (modeRef.current === 'manual') {
        setCountdown(0);
        processingRef.current = false;
        return;
      }

      // Automatic mode: start countdown
      let remaining = stepDelay;
      setCountdown(remaining);

      countdownRef.current = setInterval(() => {
        if (pausedRef.current) return;
        remaining -= 1;
        setCountdown(remaining);
        if (remaining <= 0) {
          if (countdownRef.current) clearInterval(countdownRef.current);
          processingRef.current = false;
          advanceStep();
        }
      }, 1000);
    };

    processStep();

    return () => {
      if (countdownRef.current) clearInterval(countdownRef.current);
    };
  }, [isDemoActive, currentStepIndex, currentStep]);

  useEffect(() => {
    if (!isDemoActive) {
      processingRef.current = false;
      setCursorVisible(false);
      if (countdownRef.current) clearInterval(countdownRef.current);
    }
  }, [isDemoActive]);

  useEffect(() => {
    if (isDemoActive && currentStepIndex >= totalSteps) {
      stopDemo();
    }
  }, [isDemoActive, currentStepIndex, totalSteps, stopDemo]);

  return (
    <DemoCursor
      targetPosition={cursorPos}
      isClicking={isClicking}
      visible={cursorVisible && isDemoActive && mode === 'automatic'}
    />
  );
}

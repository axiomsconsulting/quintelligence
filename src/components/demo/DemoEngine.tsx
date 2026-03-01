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

/** Sleep that rejects when abort is signalled */
function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
    const timer = setTimeout(resolve, ms);
    const onAbort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
    signal.addEventListener('abort', onAbort, { once: true });
  });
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
  const stepDelayRef = useRef(stepDelay);
  const scrollSpeedRef = useRef(scrollSpeed);
  const activeRef = useRef(isDemoActive);

  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { stepDelayRef.current = stepDelay; }, [stepDelay]);
  useEffect(() => { scrollSpeedRef.current = scrollSpeed; }, [scrollSpeed]);
  useEffect(() => { activeRef.current = isDemoActive; }, [isDemoActive]);

  const waitWhilePaused = useCallback(async (signal: AbortSignal) => {
    while (pausedRef.current) {
      await abortableSleep(100, signal);
    }
  }, []);

  const executeAction = useCallback(async (action: DemoAction, signal: AbortSignal) => {
    if (modeRef.current === 'manual') return;

    await waitWhilePaused(signal);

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
    await abortableSleep(400, signal);

    switch (action.type) {
      case 'fill':
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          el.focus();
          setIsClicking(true);
          await abortableSleep(150, signal);
          setIsClicking(false);
          setNativeValue(el as HTMLInputElement, action.value || '');
        }
        break;
      case 'click':
        setIsClicking(true);
        await abortableSleep(150, signal);
        setIsClicking(false);
        (el as HTMLElement).click();
        break;
      case 'wait':
        await abortableSleep(action.delay || 1000, signal);
        break;
      case 'navigate-tab':
        (el as HTMLElement).click();
        break;
    }

    await abortableSleep(action.delay || 200, signal);
  }, [waitWhilePaused]);

  const executeScroll = useCallback(async (behavior: 'short' | 'long', signal: AbortSignal) => {
    if (modeRef.current === 'manual') return;

    await waitWhilePaused(signal);
    const docHeight = document.documentElement.scrollHeight;
    const viewHeight = window.innerHeight;
    // Derive pause duration from scroll speed — higher speed = shorter waits
    const speedFactor = Math.max(100, Math.min(800, scrollSpeedRef.current));
    const scrollPause = Math.round(1200 - speedFactor); // 400–1100ms

    if (behavior === 'short') {
      window.scrollTo({ top: (docHeight - viewHeight) / 2, behavior: 'smooth' });
      await abortableSleep(scrollPause, signal);
    } else {
      const third = (docHeight - viewHeight) / 3;
      window.scrollTo({ top: third, behavior: 'smooth' });
      await abortableSleep(Math.round(scrollPause * 0.5), signal);
      window.scrollTo({ top: third * 2, behavior: 'smooth' });
      await abortableSleep(Math.round(scrollPause * 0.5), signal);
      window.scrollTo({ top: docHeight, behavior: 'smooth' });
      await abortableSleep(Math.round(scrollPause * 0.3), signal);
    }
  }, [waitWhilePaused]);

  const waitForProcess = useCallback(async (timeout: number, signal: AbortSignal) => {
    if (modeRef.current === 'manual') return;
    const start = Date.now();
    while (Date.now() - start < timeout) {
      await waitWhilePaused(signal);
      const result = document.querySelector('[data-testid="valuation-result"], .valuation-result, [class*="result"]');
      if (result) return;
      await abortableSleep(500, signal);
    }
  }, [waitWhilePaused]);

  // Process current step
  useEffect(() => {
    if (!isDemoActive || !currentStep || processingRef.current) return;

    processingRef.current = true;
    const abortController = new AbortController();
    const signal = abortController.signal;

    const processStep = async () => {
      try {
        await abortableSleep(600, signal);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        await abortableSleep(300, signal);

        for (const action of currentStep.actions) {
          await waitWhilePaused(signal);
          await executeAction(action, signal);
        }

        await waitWhilePaused(signal);
        await executeScroll(currentStep.scrollBehavior, signal);

        if (currentStep.waitForProcess) {
          await waitForProcess(currentStep.waitTimeout || 10000, signal);
        }

        setCursorVisible(false);

        if (modeRef.current === 'manual') {
          setCountdown(0);
          processingRef.current = false;
          return;
        }

        // Automatic mode: start countdown using current stepDelay
        let remaining = stepDelayRef.current;
        setCountdown(remaining);

        countdownRef.current = setInterval(() => {
          if (signal.aborted) {
            if (countdownRef.current) clearInterval(countdownRef.current);
            return;
          }
          if (pausedRef.current) return;
          remaining -= 1;
          setCountdown(remaining);
          if (remaining <= 0) {
            if (countdownRef.current) clearInterval(countdownRef.current);
            processingRef.current = false;
            advanceStep();
          }
        }, 1000);
      } catch (e: any) {
        if (e?.name === 'AbortError') {
          // Demo was stopped — clean exit
          return;
        }
        console.error('Demo engine error:', e);
      }
    };

    processStep();

    return () => {
      abortController.abort();
      processingRef.current = false;
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
    };
  }, [isDemoActive, currentStepIndex, currentStep]);

  useEffect(() => {
    if (!isDemoActive) {
      processingRef.current = false;
      setCursorVisible(false);
      if (countdownRef.current) {
        clearInterval(countdownRef.current);
        countdownRef.current = null;
      }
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

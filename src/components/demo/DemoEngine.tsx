import { useEffect, useRef, useState, useCallback } from 'react';
import { useDemo } from './DemoContext';
import { DemoCursor } from './DemoCursor';
import { DemoTouchRipple } from './DemoTouchRipple';
import type { DemoAction } from './demo-steps';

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

function abortableSleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
    const timer = setTimeout(resolve, ms);
    const onAbort = () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** Smooth eased scroll: slow start, fast middle, slow end */
function easedScrollTo(targetY: number, durationMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(new DOMException('Aborted', 'AbortError')); return; }
    const startY = window.scrollY;
    const diff = targetY - startY;
    if (Math.abs(diff) < 5) { resolve(); return; }
    const startTime = performance.now();

    function easeInOutCubic(t: number) {
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    let rafId: number;
    const onAbort = () => { cancelAnimationFrame(rafId); reject(new DOMException('Aborted', 'AbortError')); };
    signal.addEventListener('abort', onAbort, { once: true });

    function step(now: number) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / durationMs, 1);
      const eased = easeInOutCubic(progress);
      window.scrollTo(0, startY + diff * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        signal.removeEventListener('abort', onAbort);
        resolve();
      }
    }
    rafId = requestAnimationFrame(step);
  });
}

export function DemoEngine() {
  const {
    isDemoActive, isPaused, currentStepIndex, currentStep,
    stepDelay, scrollSpeed, mode,
    setCountdown, advanceStep, stopDemo, totalSteps,
  } = useDemo();

  const [cursorPos, setCursorPos] = useState({ x: -50, y: -50 });
  const [isClicking, setIsClicking] = useState(false);
  const [cursorVisible, setCursorVisible] = useState(false);
  const [rippleTrigger, setRippleTrigger] = useState(0);
  const [ripplePos, setRipplePos] = useState({ x: -50, y: -50 });
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const processingRef = useRef(false);
  const pausedRef = useRef(isPaused);
  const modeRef = useRef(mode);
  const stepDelayRef = useRef(stepDelay);
  const scrollSpeedRef = useRef(scrollSpeed);

  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { stepDelayRef.current = stepDelay; }, [stepDelay]);
  useEffect(() => { scrollSpeedRef.current = scrollSpeed; }, [scrollSpeed]);

  const waitWhilePaused = useCallback(async (signal: AbortSignal) => {
    while (pausedRef.current) {
      await abortableSleep(100, signal);
    }
  }, []);

  const showRipple = useCallback((el: Element) => {
    const rect = el.getBoundingClientRect();
    setRipplePos({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
    setRippleTrigger(t => t + 1);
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

    // Show touch ripple on interactive elements
    showRipple(el);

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
  }, [waitWhilePaused, showRipple]);

  const executeScroll = useCallback(async (behavior: 'short' | 'long', signal: AbortSignal, speedOverride?: number | null) => {
    if (modeRef.current === 'manual') return;
    await waitWhilePaused(signal);
    const docHeight = document.documentElement.scrollHeight;
    const viewHeight = window.innerHeight;
    const scrollable = docHeight - viewHeight;
    if (scrollable <= 10) return;

    const speed = speedOverride ?? scrollSpeedRef.current;
    // Duration based on speed: higher speed = shorter duration
    const baseDuration = Math.round((scrollable / Math.max(100, speed)) * 1000);
    const duration = Math.max(800, Math.min(baseDuration, 6000));

    if (behavior === 'short') {
      await easedScrollTo(scrollable / 2, duration * 0.6, signal);
      await abortableSleep(300, signal);
    } else {
      await easedScrollTo(scrollable * 0.33, duration * 0.3, signal);
      await abortableSleep(200, signal);
      await easedScrollTo(scrollable * 0.66, duration * 0.3, signal);
      await abortableSleep(200, signal);
      await easedScrollTo(scrollable, duration * 0.3, signal);
      await abortableSleep(200, signal);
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

  // Also show ripple on the page's nav/tab targets when step starts
  const showStepTargetRipple = useCallback(async (signal: AbortSignal) => {
    if (modeRef.current === 'manual') return;
    // Try to find the active nav item or tab for this route
    await abortableSleep(500, signal);
    const activeNav = document.querySelector('[data-active="true"], [aria-selected="true"], .active-nav-link, nav a[aria-current="page"]');
    if (activeNav) showRipple(activeNav);
  }, [showRipple]);

  // Process current step
  useEffect(() => {
    if (!isDemoActive || !currentStep || processingRef.current) return;
    processingRef.current = true;
    const ac = new AbortController();
    const signal = ac.signal;

    const processStep = async () => {
      try {
        await abortableSleep(600, signal);
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
        await abortableSleep(300, signal);

        // Show ripple on active nav element
        await showStepTargetRipple(signal);

        for (const action of currentStep.actions) {
          await waitWhilePaused(signal);
          await executeAction(action, signal);
        }

        await waitWhilePaused(signal);
        // Use per-step scroll speed if set
        const stepSpeed = (currentStep as any).stepScrollSpeed ?? null;
        await executeScroll(currentStep.scrollBehavior, signal, stepSpeed);

        if (currentStep.waitForProcess) {
          await waitForProcess(currentStep.waitTimeout || 10000, signal);
        }

        setCursorVisible(false);

        if (modeRef.current === 'manual') {
          setCountdown(0);
          processingRef.current = false;
          return;
        }

        // Use per-step delay if set, otherwise global
        const delay = (currentStep as any).stepDelay ?? stepDelayRef.current;
        let remaining = delay;
        setCountdown(remaining);

        countdownRef.current = setInterval(() => {
          if (signal.aborted) { if (countdownRef.current) clearInterval(countdownRef.current); return; }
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
        if (e?.name === 'AbortError') return;
        console.error('Demo engine error:', e);
      }
    };

    processStep();
    return () => {
      ac.abort();
      processingRef.current = false;
      if (countdownRef.current) { clearInterval(countdownRef.current); countdownRef.current = null; }
    };
  }, [isDemoActive, currentStepIndex, currentStep]);

  useEffect(() => {
    if (!isDemoActive) {
      processingRef.current = false;
      setCursorVisible(false);
      if (countdownRef.current) { clearInterval(countdownRef.current); countdownRef.current = null; }
    }
  }, [isDemoActive]);

  useEffect(() => {
    if (isDemoActive && currentStepIndex >= totalSteps) stopDemo();
  }, [isDemoActive, currentStepIndex, totalSteps, stopDemo]);

  return (
    <>
      <DemoCursor
        targetPosition={cursorPos}
        isClicking={isClicking}
        visible={cursorVisible && isDemoActive && mode === 'automatic'}
      />
      <DemoTouchRipple position={ripplePos} trigger={rippleTrigger} />
    </>
  );
}

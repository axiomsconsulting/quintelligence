import { useEffect, useRef, useState, useCallback } from 'react';
import { useDemo } from './DemoContext';
import { DemoCursor } from './DemoCursor';
import { DemoTouchRipple } from './DemoTouchRipple';
import type { DemoAction } from './demo-steps';

/** Header height to offset scrolling so sticky nav doesn't overlap */
const HEADER_OFFSET = 80;

function setNativeValue(el: HTMLInputElement, value: string) {
  // Use the HTMLInputElement prototype setter to trigger React's onChange
  const nativeSetter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype, 'value'
  )?.set;
  if (nativeSetter) {
    nativeSetter.call(el, value);
  } else {
    el.value = value;
  }
  // React 18 listens on the root for these — must bubble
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

/** Dismiss any open dialogs, sheets, modals, popovers */
function dismissAllModals() {
  // Press Escape multiple times to close nested modals
  for (let i = 0; i < 3; i++) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    // Also dispatch on active element in case focus is trapped
    const active = document.activeElement;
    if (active && active !== document.body) {
      active.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    }
  }

  // Click overlay to dismiss
  const overlaySelectors = [
    '[data-radix-dialog-overlay]',
    '[data-radix-alert-dialog-overlay]',
    '[vaul-overlay]',
  ];
  for (const sel of overlaySelectors) {
    const el = document.querySelector(sel);
    if (el instanceof HTMLElement) el.click();
  }

  // Click close buttons
  const closeSelectors = [
    'div[role="dialog"] button[aria-label*="close" i]',
    'div[role="dialog"] button[aria-label*="Close" i]',
  ];
  for (const sel of closeSelectors) {
    const el = document.querySelector(sel);
    if (el instanceof HTMLElement) el.click();
  }
}

/** Scroll to a specific element with header offset */
function scrollToElement(selector: string, signal: AbortSignal): Promise<void> {
  const el = document.querySelector(selector);
  if (!el) return Promise.resolve();
  const rect = el.getBoundingClientRect();
  const targetY = window.scrollY + rect.top - HEADER_OFFSET;
  return easedScrollTo(Math.max(0, targetY), 600, signal);
}

export function DemoEngine() {
  const {
    isDemoActive, isPaused, currentStepIndex, currentStep,
    stepDelay, scrollSpeed, mode,
    setCountdown, advanceStep, stopDemo, totalSteps,
    pauseByUserInteraction, adminSettings,
  } = useDemo();

  const [cursorPos, setCursorPos] = useState({ x: -50, y: -50 });
  const [isClicking, setIsClicking] = useState(false);
  const [cursorVisible, setCursorVisible] = useState(false);
  const [rippleTrigger, setRippleTrigger] = useState(0);
  const [ripplePos, setRipplePos] = useState({ x: -50, y: -50 });
  const engineClickingRef = useRef(false);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const processingRef = useRef(false);
  const pausedRef = useRef(isPaused);
  const modeRef = useRef(mode);
  const stepDelayRef = useRef(stepDelay);
  const scrollSpeedRef = useRef(scrollSpeed);
  const isDemoActiveRef = useRef(isDemoActive);

  useEffect(() => { pausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { stepDelayRef.current = stepDelay; }, [stepDelay]);
  useEffect(() => { scrollSpeedRef.current = scrollSpeed; }, [scrollSpeed]);
  useEffect(() => { isDemoActiveRef.current = isDemoActive; }, [isDemoActive]);

  // Pause on user interaction (click or scroll)
  useEffect(() => {
    if (!isDemoActive) return;

    let userScrollTimeout: ReturnType<typeof setTimeout> | null = null;
    let ignoreScroll = true;
    // Ignore scroll events briefly after step changes (engine scrolls)
    const ignoreTimer = setTimeout(() => { ignoreScroll = false; }, 2000);

    const handleUserClick = (e: MouseEvent) => {
      // Ignore clicks dispatched by the demo engine
      if (engineClickingRef.current) return;
      const target = e.target as HTMLElement;
      if (target.closest('[data-demo-controls]') || target.closest('[data-demo-play]')) return;
      if (processingRef.current && isDemoActiveRef.current && !pausedRef.current) {
        pauseByUserInteraction();
      }
    };

    const handleUserScroll = () => {
      if (ignoreScroll) return;
      if (userScrollTimeout) clearTimeout(userScrollTimeout);
      userScrollTimeout = setTimeout(() => {
        if (processingRef.current && isDemoActiveRef.current && !pausedRef.current) {
          pauseByUserInteraction();
        }
      }, 150);
    };

    window.addEventListener('click', handleUserClick, true);
    window.addEventListener('wheel', handleUserScroll, { passive: true });
    window.addEventListener('touchstart', handleUserClick, { passive: true });

    return () => {
      clearTimeout(ignoreTimer);
      if (userScrollTimeout) clearTimeout(userScrollTimeout);
      window.removeEventListener('click', handleUserClick, true);
      window.removeEventListener('wheel', handleUserScroll);
      window.removeEventListener('touchstart', handleUserClick);
    };
  }, [isDemoActive, currentStepIndex, pauseByUserInteraction]);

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

    // Handle special action types
    if (action.type === 'dismiss-modals') {
      dismissAllModals();
      await abortableSleep(action.delay || 300, signal);
      return;
    }

    if (action.type === 'scroll-to') {
      await scrollToElement(action.target, signal);
      await abortableSleep(action.delay || 300, signal);
      return;
    }

    // Replace placeholder values with actual settings
    let actionValue = action.value;
    if (actionValue === '__DEMO_FETCH_URL__') {
      actionValue = adminSettings.demoFetchUrl || 'https://fleequid.com/en/auctions/dp/mercedes-benz-citaro-628-02-euro-6-220-kw-12140-mt-58022ce0-21d2-4633-b613-9dbac9d7ffbe';
    }

    const selectors = action.target.split(',').map(s => s.trim());
    let el: Element | null = null;
    for (const sel of selectors) {
      el = document.querySelector(sel);
      if (el) break;
    }
    if (!el) return;

    // Scroll element into view with header offset if it's not visible
    const rect = el.getBoundingClientRect();
    if (rect.top < HEADER_OFFSET || rect.bottom > window.innerHeight - 100) {
      const targetY = window.scrollY + rect.top - HEADER_OFFSET - 20;
      await easedScrollTo(Math.max(0, targetY), 400, signal);
      await abortableSleep(200, signal);
    }

    const updatedRect = el.getBoundingClientRect();
    setCursorPos({ x: updatedRect.left + updatedRect.width / 2, y: updatedRect.top + updatedRect.height / 2 });
    setCursorVisible(true);
    await abortableSleep(400, signal);

    showRipple(el);

    switch (action.type) {
      case 'fill':
        if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
          engineClickingRef.current = true;
          el.focus();
          setIsClicking(true);
          await abortableSleep(150, signal);
          setIsClicking(false);
          setNativeValue(el as HTMLInputElement, actionValue || '');
          engineClickingRef.current = false;
        }
        break;
      case 'click':
      case 'click-list-item':
        setIsClicking(true);
        await abortableSleep(150, signal);
        setIsClicking(false);
        engineClickingRef.current = true;
        (el as HTMLElement).click();
        engineClickingRef.current = false;
        break;
      case 'wait':
        await abortableSleep(action.delay || 1000, signal);
        break;
      case 'navigate-tab':
        engineClickingRef.current = true;
        (el as HTMLElement).click();
        engineClickingRef.current = false;
        break;
      case 'open-dropdown':
        setIsClicking(true);
        await abortableSleep(150, signal);
        setIsClicking(false);
        engineClickingRef.current = true;
        (el as HTMLElement).click();
        engineClickingRef.current = false;
        // Brief pause to show dropdown content
        await abortableSleep(action.delay || 1500, signal);
        // Close it
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await abortableSleep(300, signal);
        break;
    }
    await abortableSleep(action.delay || 200, signal);
  }, [waitWhilePaused, showRipple, adminSettings.demoFetchUrl]);

  const executeScroll = useCallback(async (behavior: 'short' | 'long' | 'none' | 'slow', signal: AbortSignal, speedOverride?: number | null) => {
    if (modeRef.current === 'manual') return;
    if (behavior === 'none') return;
    await waitWhilePaused(signal);
    const docHeight = document.documentElement.scrollHeight;
    const viewHeight = window.innerHeight;
    const scrollable = docHeight - viewHeight;
    if (scrollable <= 10) return;

    const speed = speedOverride ?? scrollSpeedRef.current;

    if (behavior === 'slow') {
      // Slow showcase scroll — multi-pass to handle dynamically loaded content.
      // Recalculates document height between segments so newly-rendered
      // content (e.g. valuation results) is fully scrolled through.
      const totalDuration = 10000;
      const passes = 5;
      const segmentDuration = totalDuration / passes;
      for (let i = 1; i <= passes; i++) {
        await waitWhilePaused(signal);
        const freshDocHeight = document.documentElement.scrollHeight;
        const freshViewHeight = window.innerHeight;
        const freshScrollable = freshDocHeight - freshViewHeight;
        if (freshScrollable <= 10) break;
        const target = Math.round(freshScrollable * (i / passes));
        await easedScrollTo(target, segmentDuration, signal);
        // Brief pause between segments
        if (i < passes) await abortableSleep(100, signal);
      }
      return;
    }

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
      // Check if fetch dialog has closed (fetch complete) and valuation result is visible
      const fetchDialog = document.querySelector('[role="dialog"]');
      const result = document.querySelector('[data-testid="valuation-result"], .valuation-result, [class*="result"]');
      const summaryCard = document.querySelector('[data-testid="bus-summary-card"], .bus-details-summary');
      // Fetch complete when dialog is gone and either result or summary is visible
      if (!fetchDialog && (result || summaryCard)) return;
      await abortableSleep(1000, signal);
    }
  }, [waitWhilePaused]);

  const showStepTargetRipple = useCallback(async (signal: AbortSignal) => {
    if (modeRef.current === 'manual') return;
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
        // Dismiss leftover modals unless the step route auto-opens one (e.g. ?tab=fetch)
        const autoOpensModal = currentStep.route.includes('tab=fetch');
        if (!autoOpensModal) {
          dismissAllModals();
        }
        await abortableSleep(400, signal);

        // Check if this step and previous step share the same base route
        // If so, don't scroll to top — just continue from current position
        const prevStep = currentStepIndex > 0 ? (isDemoActiveRef.current ? undefined : undefined) : undefined;
        const skipTop = (currentStep as any).skipScrollToTop === true;

        if (!skipTop) {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
          await abortableSleep(300, signal);
        }

        // Show ripple on active nav element
        await showStepTargetRipple(signal);

        // If step has a scrollTarget, scroll to it immediately
        if ((currentStep as any).scrollTarget) {
          await abortableSleep(400, signal);
          await scrollToElement((currentStep as any).scrollTarget, signal);
          await abortableSleep(300, signal);
        }

        for (const action of currentStep.actions) {
          await waitWhilePaused(signal);
          await executeAction(action, signal);
        }

        await waitWhilePaused(signal);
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

        const delay = (currentStep as any).stepDelay ?? stepDelayRef.current;
        let remaining = delay;
        setCountdown(remaining);

        let lastTick = Date.now();
        // Use a shorter interval (100ms) for more resilient background-tab operation
        countdownRef.current = setInterval(() => {
          if (signal.aborted) { if (countdownRef.current) clearInterval(countdownRef.current); return; }
          const now = Date.now();
          if (pausedRef.current) {
            // Keep lastTick current while paused so we don't jump when unpaused
            lastTick = now;
            return;
          }
          const elapsed = (now - lastTick) / 1000;
          lastTick = now;
          // Cap delta to avoid huge jumps if tab was suspended for a long time
          const cappedElapsed = Math.min(elapsed, 2);
          remaining = Math.max(0, remaining - cappedElapsed);
          setCountdown(Math.ceil(remaining));
          if (remaining <= 0) {
            if (countdownRef.current) clearInterval(countdownRef.current);
            processingRef.current = false;
            advanceStep();
          }
        }, 100);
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

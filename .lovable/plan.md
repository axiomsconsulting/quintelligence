

# Demo Mode Implementation Plan

## Overview
Build a comprehensive automated demo walkthrough system with 25 steps covering every screen/tab, featuring auto-navigation, form filling, smart scrolling, animated cursor, and a compact draggable control bar. Total runtime ~5 min at default 3s delay.

## New Files to Create

### 1. `src/components/demo/demo-steps.ts`
Define 25 `DemoStep` objects, each with:
- `id`, `title`, `route` (with query params for tabs/subtabs)
- `explanation` (3-4 sentences grounded in capstone doc)
- `scrollBehavior`: `'short'` (half-page smooth) or `'long'` (two quick scrolls + rapid to end)
- `actions[]`: array of `{ type: 'fill' | 'click' | 'wait' | 'navigate-tab', target, value, delay }`
- `waitForProcess`: boolean + max timeout (10s)

Step sequence:
1. Dashboard (scroll short, highlight stats)
2. Valuation — auto-fill Mercedes-Benz Tourismo 2019 mock data
3. Valuation Results — wait for compute, scroll long through results
4. Comparables Browse tab
5. Comparables MSRP tab
6. Comparables Scraper tab
7. Comparables History tab
8. Documentation — Reason Codes
9. Documentation — API Docs
10. Documentation — Architecture
11. Documentation — Walkthrough
12. Reports — Valuations
13. Reports — Analytics
14. Reports — ML Performance
15. Reports — Algorithm
16. Reports — Scheduled
17. Reports — Capstone
18. Model Hub — Training
19. Model Hub — Analytics
20. Model Hub — Import
21. Model Hub — Recalculate
22. Settings — Branding
23. Settings — General
24. Settings — Storage/About
25. Profile

### 2. `src/components/demo/DemoContext.tsx`
React Context providing:
- State: `isDemoActive`, `isPaused`, `currentStepIndex`, `stepDelay` (default 3s, range 2-10s), `scrollSpeed` (100-800px/s), `countdown` (seconds remaining before next step), `elapsedTime` (continuous mm:ss from start, ignores pause), `showSettings`
- Actions: `startDemo()`, `pauseDemo()`, `resumeDemo()`, `stopDemo()`, `nextStep()`, `prevStep()`, `setStepDelay()`, `setScrollSpeed()`
- Wraps children, placed inside `BrowserRouter` but outside `Routes` (alongside `GuidedTourProvider`)
- Uses `useNavigate` for step transitions
- Elapsed timer runs via `setInterval` from start, never pauses

### 3. `src/components/demo/DemoControlBar.tsx`
Compact draggable glass-effect floating bar:
- `max-w-sm`, 9-10px text, tight padding, `backdrop-blur-lg bg-white/10 border border-white/20`
- Controls: play/pause, stop, prev, next buttons (tiny icons)
- Step progress: "5/25"
- Countdown timer display
- Elapsed time (mm:ss continuous)
- Settings gear icon → expandable panel with sliders for delay and scroll speed
- Auto-expanding tooltip showing current step explanation
- Draggable via pointer events (reuse pattern from `GuidedTourOverlay`)
- Only visible when `isDemoActive`

### 4. `src/components/demo/DemoPlayButton.tsx`
Fixed `bottom-6 right-6` floating button:
- Glass effect with sparkle icon: "Demo ✨"
- Visible to all users when demo is NOT active
- On click: calls `startDemo()` from context
- Subtle pulse animation to attract attention

### 5. `src/components/demo/DemoEngine.tsx`
Headless component (renders null or just the animated cursor):
- Subscribes to `DemoContext` state
- On each step transition:
  1. Navigate to step's route
  2. Wait 500ms for render
  3. Execute `actions[]` sequentially (fill inputs via DOM + React event dispatch, click buttons)
  4. Execute scroll behavior (short: `scrollTo` halfway; long: two quick scrolls at 200ms interval, then rapid to bottom)
  5. If `waitForProcess`: poll DOM for completion indicators (up to 10s)
  6. Start countdown (stepDelay seconds), display in control bar
  7. On countdown end: advance to next step
- Pause/resume freezes countdown
- Animated SVG cursor: absolutely positioned div with a pointer SVG, CSS `transition` to glide toward targets, click ripple effect (expanding circle animation)
- Mock data injection for valuation step: programmatically set form values for Mercedes-Benz Tourismo 2019 (VIN: WDB9076572P123456, year: 2019, mileage: 185000, Euro 6, condition: 7, etc.)

### 6. `src/components/demo/DemoCursor.tsx`
Animated SVG mouse pointer component:
- Receives `targetPosition: {x, y}` and `isClicking` props
- Renders an SVG arrow cursor with smooth CSS transition (500ms ease-in-out)
- On click: renders expanding ripple circle at position
- `pointer-events: none` so it doesn't interfere with actual DOM

## Files to Modify

### `src/App.tsx`
- Import `DemoProvider` from `DemoContext`
- Wrap inside `GuidedTourProvider` (or alongside it)
- Import and render `DemoEngine`, `DemoControlBar`, `DemoPlayButton` inside the provider

### `src/components/layout/MainLayout.tsx`
- Import and render `DemoPlayButton` and `DemoControlBar` in all three layout branches (sidebar, topnav, bottomnav)
- Alternatively, render them once at the App level (preferred — less duplication)

## Technical Approach

- **Form filling**: Use `element.focus()`, set `nativeInputValueSetter` for React-controlled inputs, dispatch `input` and `change` events
- **Tab navigation**: Navigate via URL query params (e.g., `/comparables?tab=msrp`) which all tab pages already support via `useSearchParams`
- **Scrolling**: `window.scrollTo()` with `behavior: 'smooth'` for short pages; programmatic incremental scrolling for long pages
- **Process waiting**: Use `MutationObserver` or polling `querySelector` for result elements
- **Admin routes**: The demo assumes admin access. If non-admin, skip admin-only steps (Model Hub steps 18-21) automatically, reducing to ~21 steps

## Step Count & Timing
- 25 steps × 3s default delay = ~75s base + scroll time + action time + process waits ≈ ~5 minutes total
- Configurable 2-10s delay adjusts total from ~3 to ~12 minutes


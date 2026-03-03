

# Speaker View for Demo Control Bar

## Overview
Pop out the demo control bar into a separate browser window that acts as a "Speaker View" — similar to PowerPoint presenter mode. The speaker controls the demo from a second display while the audience sees the app without the overlay. The speaker window features enlarged text, detailed speaker notes, step-jump buttons, and can be collapsed back into the inline overlay on demand.

## Architecture

Communication between the main app window and the speaker window uses `BroadcastChannel` API, which works across same-origin windows without needing refs or postMessage plumbing.

```text
┌──────────────────────┐    BroadcastChannel     ┌──────────────────────────┐
│   Main App Window    │◄──── "demo-speaker" ────►│   Speaker Window         │
│                      │                          │                          │
│  DemoContext (state)  │  ── state sync ──►      │  SpeakerView.tsx         │
│  DemoEngine (actions) │  ◄── commands ───       │  (enlarged controls,     │
│  DemoControlBar       │                          │   step grid, notes,      │
│   (hidden when        │                          │   detailed descriptions) │
│    speaker is open)   │                          │                          │
└──────────────────────┘                          └──────────────────────────┘
```

## Key Components

### 1. New: `SpeakerWindow.tsx` — Pop-out launcher
- Adds a "Pop Out" button (Monitor icon) to the existing `DemoControlBar`
- Uses `window.open()` to launch `/speaker-view` route in a new window (sized ~800×600)
- Sets `isSpeakerMode: true` in DemoContext, which hides the inline control bar
- Listens for the speaker window closing (`beforeunload`) to restore inline mode

### 2. New: `SpeakerView.tsx` — Full speaker page
- Standalone page at route `/speaker-view`, rendered outside MainLayout (no sidebar/nav)
- Divided into three sections:

**Top — Transport controls (large)**
- Prev / Play-Pause / Next / Stop buttons at ~2× size
- Progress indicator: `Step 4 / 38`
- Elapsed timer, countdown (auto mode)
- "Dock Back" button to close speaker window and return to inline mode

**Middle — Step grid**
- Scrollable grid of mini step buttons (numbered 1–N)
- Each button shows step number + short title on hover
- Steps already shown: dimmed/muted colour
- Current step: highlighted with primary ring
- Future steps: dark background
- Click any step to jump directly to it

**Bottom — Speaker notes panel**
- Step title in large font (~20px)
- `explanation` text in ~16px
- New `speakerNotes` field (stored in `demo_steps` DB table) displayed below — this is the detailed presenter script text, larger and more verbose than the audience-facing explanation
- Auto-scrolls to current step's notes

### 3. Modified: `DemoContext.tsx`
- Add `isSpeakerMode: boolean` and `setSpeakerMode` to state/context
- Add `jumpToStep(index: number)` action that navigates directly to any step
- Add `visitedSteps: Set<number>` to track which steps have been shown (for dimming in grid)

### 4. Modified: `DemoControlBar.tsx`
- Add "Pop Out" icon button next to the Settings gear
- When `isSpeakerMode` is true, return `null` (hide inline bar entirely)

### 5. BroadcastChannel sync layer — `useDemoChannel.ts`
- Main window broadcasts state on every change: `{ type: 'state', payload: { currentStepIndex, isPaused, totalSteps, steps, ... } }`
- Speaker window sends commands back: `{ type: 'command', action: 'next' | 'prev' | 'pause' | 'resume' | 'stop' | 'jumpTo', index?: number }`
- Main window's DemoContext listens for commands and dispatches accordingly
- Handles channel cleanup on unmount

### 6. Database change
- Add `speaker_notes TEXT` column to `demo_steps` table — longer, presenter-oriented descriptions
- Populate with richer content for each step (can be done via migration with default text derived from existing `description`)

### 7. Route addition
- Add `/speaker-view` to `App.tsx` — renders `SpeakerView` without `MainLayout` wrapper
- Page includes its own `DemoProvider` wrapper that syncs state via BroadcastChannel rather than owning it

## Speaker View UI Details

- Dark background (`bg-zinc-950`) for stage readability
- Step grid uses ~48px square buttons with step numbers
- Colour coding: shown steps → `bg-zinc-700/50 text-zinc-400`, current → `bg-primary text-primary-foreground ring-2`, future → `bg-zinc-800 text-zinc-300`
- Font sizes: title 24px, notes 18px, controls 20px
- Responsive: works at 800×600 minimum but expands to fill larger monitors
- "Dock Back" button closes the window and sends a `dock` command via BroadcastChannel

## Files to create/modify

| File | Action |
|------|--------|
| `src/hooks/useDemoChannel.ts` | Create — BroadcastChannel sync hook |
| `src/pages/SpeakerView.tsx` | Create — Full speaker view page |
| `src/components/demo/DemoContext.tsx` | Modify — Add speakerMode, jumpToStep, visitedSteps |
| `src/components/demo/DemoControlBar.tsx` | Modify — Add pop-out button, hide when speaker mode |
| `src/App.tsx` | Modify — Add `/speaker-view` route |
| DB migration | Add `speaker_notes` column to `demo_steps` |


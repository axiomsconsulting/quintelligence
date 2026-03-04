import { useState, useEffect, useCallback, useRef } from 'react';
import { useDemoChannelReceiver, type DemoChannelMessage, type DemoStatePayload } from '@/hooks/useDemoChannel';
import { SkipBack, SkipForward, Play, Pause, Square, Monitor, ChevronDown, ChevronUp, Timer, RotateCcw, FastForward, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';

const DEFAULT_TARGET_MINUTES = 7;

function formatTime(seconds: number) {
  const m = Math.floor(Math.abs(seconds) / 60);
  const s = Math.abs(seconds) % 60;
  const sign = seconds < 0 ? '-' : '';
  return `${sign}${m}:${s.toString().padStart(2, '0')}`;
}

function getTimingColor(elapsedSeconds: number, targetSeconds: number) {
  const remaining = targetSeconds - elapsedSeconds;
  if (remaining <= 0) return 'red-flash';
  if (remaining <= 60) return 'red';
  if (remaining <= 120) return 'yellow';
  return 'green';
}

const timingStyles: Record<string, string> = {
  green: 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50',
  yellow: 'bg-amber-900/40 text-amber-300 border-amber-700/50',
  red: 'bg-red-900/40 text-red-300 border-red-700/50',
  'red-flash': 'bg-red-900/60 text-red-200 border-red-500/70 animate-pulse',
};

export default function SpeakerView() {
  const [state, setState] = useState<DemoStatePayload | null>(null);
  const [notesExpanded, setNotesExpanded] = useState(true);
  const [stepsExpanded, setStepsExpanded] = useState(false);
  const [targetMinutes, setTargetMinutes] = useState(DEFAULT_TARGET_MINUTES);
  const activeStepRef = useRef<HTMLButtonElement>(null);

  const handleMessage = useCallback((msg: DemoChannelMessage) => {
    if (msg.type === 'state') setState(msg.payload);
  }, []);

  const { send } = useDemoChannelReceiver(handleMessage);

  const cmd = useCallback((action: string, index?: number, seconds?: number) => {
    send({ type: 'command', action: action as any, index, seconds });
  }, [send]);

  useEffect(() => {
    activeStepRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [state?.currentStepIndex]);

  useEffect(() => {
    const handleBeforeUnload = () => {
      send({ type: 'command', action: 'dock' });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [send]);

  if (!state) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4">
        <p className="text-zinc-400 text-lg sm:text-xl text-center">Waiting for demo to start…</p>
      </div>
    );
  }

  const currentStep = state.steps[state.currentStepIndex];
  const isManual = state.mode === 'manual';
  const isAuto = !isManual;
  const visited = new Set(state.visitedSteps);
  const targetSeconds = targetMinutes * 60;
  const remaining = targetSeconds - state.elapsedTime;
  const timingColor = getTimingColor(state.elapsedTime, targetSeconds);
  const progressPct = Math.min(100, (state.elapsedTime / targetSeconds) * 100);
  const effectiveStepDelay = currentStep?.stepDelay ?? state.defaultDelay ?? 3;

  return (
    <div className="h-screen bg-zinc-950 text-zinc-100 flex flex-col select-none overflow-hidden">
      {/* Top — Transport controls */}
      <div className="flex-shrink-0 border-b border-zinc-800 px-3 sm:px-5 py-2 sm:py-3">
        <div className="flex items-center justify-between gap-2 sm:gap-4 max-w-5xl mx-auto">
          {/* Transport buttons */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button onClick={() => cmd('prev')} disabled={state.currentStepIndex === 0}
              className="p-2 sm:p-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 transition-colors">
              <SkipBack className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            {isAuto && (
              <button onClick={() => cmd(state.isPaused ? 'resume' : 'pause')}
                className="p-2.5 sm:p-3 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-colors">
                {state.isPaused ? <Play className="h-4 w-4 sm:h-5 sm:w-5" /> : <Pause className="h-4 w-4 sm:h-5 sm:w-5" />}
              </button>
            )}

            <button onClick={() => cmd('next')} disabled={state.currentStepIndex >= state.totalSteps - 1}
              className="p-2 sm:p-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 transition-colors">
              <SkipForward className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <button onClick={() => cmd('stop')}
              className="p-2 sm:p-2.5 rounded-lg bg-zinc-800 hover:bg-red-900/60 text-red-400 transition-colors">
              <Square className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>

            <button onClick={() => cmd('restart')} title="Restart from beginning"
              className="hidden sm:block p-2.5 rounded-lg bg-zinc-800 hover:bg-amber-900/60 text-amber-400 transition-colors">
              <RefreshCw className="h-5 w-5" />
            </button>
          </div>

          {/* Status info */}
          <div className="flex items-center gap-1.5 sm:gap-3">
            <span className={cn(
              "text-[10px] sm:text-xs font-bold uppercase px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full",
              isManual ? "bg-amber-900/50 text-amber-300" : "bg-primary/20 text-primary"
            )}>
              {isManual ? 'M' : 'A'}
            </span>
            <span className="text-sm sm:text-lg font-mono font-bold">
              {state.currentStepIndex + 1}/{state.totalSteps}
            </span>

            {/* Elapsed / Target — compact on mobile */}
            <div className={cn("flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-lg border text-xs sm:text-sm font-mono", timingStyles[timingColor])}>
              <Timer className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{formatTime(state.elapsedTime)}</span>
              <span className="hidden sm:inline opacity-50">/</span>
              <input
                type="number"
                min={1}
                max={120}
                value={targetMinutes}
                onChange={(e) => setTargetMinutes(Math.max(1, parseInt(e.target.value) || 1))}
                className="hidden sm:block w-8 bg-transparent text-center outline-none font-mono"
                title="Target minutes"
              />
              <span className="hidden sm:inline text-xs opacity-60">min</span>
            </div>
          </div>

          <button onClick={() => { cmd('dock'); window.close(); }}
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs sm:text-sm transition-colors">
            <Monitor className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">Dock</span>
          </button>
        </div>

        <div className="max-w-5xl mx-auto mt-1.5 sm:mt-2">
          <Progress value={progressPct} className="h-1 sm:h-1.5 bg-zinc-800" />
        </div>
      </div>

      {/* Main content — stacked on mobile, two columns on desktop */}
      <div className="flex-1 flex flex-col sm:flex-row overflow-hidden min-h-0">
        {/* Step list — collapsible on mobile */}
        <div className={cn(
          "flex-shrink-0 border-b sm:border-b-0 sm:border-r border-zinc-800 overflow-hidden flex flex-col",
          "sm:w-[340px]",
          stepsExpanded ? "max-h-[40vh] sm:max-h-none" : "max-h-0 sm:max-h-none"
        )}>
          <div className="hidden sm:block px-4 py-2 border-b border-zinc-800">
            <span className="text-xs font-semibold uppercase text-zinc-500">Steps</span>
          </div>
          <ScrollArea className="flex-1">
            <div className="py-1">
              {state.steps.map((step, i) => {
                const isCurrent = i === state.currentStepIndex;
                const isVisited = visited.has(i);
                return (
                  <button
                    key={step.id + i}
                    ref={isCurrent ? activeStepRef : undefined}
                    onClick={() => { cmd('jumpTo', i); setStepsExpanded(false); }}
                    className={cn(
                      "w-full text-left px-3 sm:px-4 py-2 sm:py-2.5 transition-colors border-l-3",
                      isCurrent && "bg-primary/10 border-l-primary",
                      isVisited && !isCurrent && "border-l-zinc-600 hover:bg-zinc-800/50",
                      !isVisited && !isCurrent && "border-l-transparent hover:bg-zinc-800/50"
                    )}
                  >
                    <div className="flex items-center sm:items-start gap-2 sm:gap-2.5">
                      <span className={cn(
                        "flex-shrink-0 w-6 h-6 sm:w-7 sm:h-7 rounded-md text-xs font-mono font-bold flex items-center justify-center",
                        isCurrent && "bg-primary text-primary-foreground",
                        isVisited && !isCurrent && "bg-zinc-700 text-zinc-400",
                        !isVisited && !isCurrent && "bg-zinc-800 text-zinc-500"
                      )}>
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={cn(
                          "text-xs sm:text-sm font-medium truncate",
                          isCurrent ? "text-zinc-100" : "text-zinc-300"
                        )}>
                          {step.title}
                        </p>
                        <p className="hidden sm:block text-xs text-zinc-500 line-clamp-2 mt-0.5 leading-relaxed">
                          {step.explanation}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </ScrollArea>
        </div>

        {/* Right — Speaker notes + step countdown */}
        <div className="flex-1 overflow-hidden flex flex-col min-w-0">
          {/* Mobile: steps toggle + step countdown combined */}
          <div className="sm:hidden flex items-center gap-2 px-3 py-2 border-b border-zinc-800">
            <button
              onClick={() => setStepsExpanded(!stepsExpanded)}
              className="flex items-center gap-1 text-xs font-semibold uppercase text-zinc-400 hover:text-zinc-200 transition-colors"
            >
              {stepsExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              Steps
            </button>

            {isAuto && (
              <div className="flex items-center gap-1.5 ml-auto">
                <div className={cn(
                  "px-2 py-0.5 rounded border font-mono text-sm font-bold",
                  state.countdown <= 0 ? "border-red-600/50 bg-red-900/30 text-red-300 animate-pulse"
                    : state.countdown <= 3 ? "border-amber-600/50 bg-amber-900/30 text-amber-300"
                    : "border-zinc-700 bg-zinc-800 text-zinc-200"
                )}>
                  {state.countdown}s
                </div>
                {[5, 10].map(s => (
                  <button key={s} onClick={() => cmd('addTime', undefined, s)}
                    className="px-1.5 py-0.5 rounded bg-zinc-800 text-[10px] font-mono font-bold text-zinc-400">
                    +{s}
                  </button>
                ))}
                <button onClick={() => cmd('next')}
                  className="px-1.5 py-0.5 rounded bg-zinc-800 text-emerald-400 text-[10px] font-bold flex items-center gap-0.5">
                  <FastForward className="h-2.5 w-2.5" /> Go
                </button>
              </div>
            )}
          </div>

          {/* Desktop: Step countdown bar (auto mode only) */}
          {isAuto && (
            <div className={cn(
              "hidden sm:flex flex-shrink-0 px-6 py-3 border-b border-zinc-800 items-center gap-3 flex-wrap",
              state.countdown <= 3 && state.countdown > 0 ? "bg-amber-950/30" : "",
              state.countdown === 0 && !state.isPaused ? "bg-red-950/30" : ""
            )}>
              <span className="text-xs text-zinc-500 uppercase font-semibold">Step timer</span>

              <div className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-lg font-bold min-w-[80px] justify-center",
                state.countdown <= 0 ? "border-red-600/50 bg-red-900/30 text-red-300 animate-pulse"
                  : state.countdown <= 3 ? "border-amber-600/50 bg-amber-900/30 text-amber-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-200"
              )}>
                {state.countdown}s
              </div>

              {currentStep?.stepDelay != null && (
                <span className="text-xs text-zinc-500 font-mono" title="Per-step override">
                  ({effectiveStepDelay}s override)
                </span>
              )}

              <div className="flex items-center gap-1.5 ml-auto">
                {[3, 5, 7, 10].map(s => (
                  <button key={s} onClick={() => cmd('addTime', undefined, s)}
                    className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-xs font-mono font-bold text-zinc-300 transition-colors">
                    +{s}
                  </button>
                ))}

                <button onClick={() => cmd('pause')} title="Wait on this step indefinitely"
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-bold transition-colors flex items-center gap-1",
                    state.isPaused ? "bg-amber-800/60 text-amber-200" : "bg-zinc-800 hover:bg-amber-900/60 text-amber-400"
                  )}>
                  <Pause className="h-3 w-3" />
                  Wait
                </button>

                <button onClick={() => cmd('next')} title="Advance to next step now"
                  className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-emerald-900/60 text-emerald-400 text-xs font-bold transition-colors flex items-center gap-1">
                  <FastForward className="h-3 w-3" />
                  Go
                </button>

                {state.isPaused && (
                  <button onClick={() => cmd('resume')} title="Resume auto-advance"
                    className="px-2.5 py-1 rounded-md bg-primary/20 hover:bg-primary/30 text-primary text-xs font-bold transition-colors flex items-center gap-1">
                    <Play className="h-3 w-3" />
                    Resume
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Notes toggle */}
          <button
            onClick={() => setNotesExpanded(!notesExpanded)}
            className="flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-2.5 text-zinc-400 hover:text-zinc-200 transition-colors border-b border-zinc-800 flex-shrink-0"
          >
            {notesExpanded ? <ChevronUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> : <ChevronDown className="h-3.5 w-3.5 sm:h-4 sm:w-4" />}
            <span className="text-xs font-semibold uppercase">Speaker Notes</span>
          </button>

          {notesExpanded && currentStep && (
            <ScrollArea className="flex-1">
              <div className="px-4 sm:px-6 py-4 sm:py-5 max-w-3xl space-y-3 sm:space-y-4">
                <h2 className="text-lg sm:text-xl font-bold text-zinc-100">{currentStep.title}</h2>
                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">{currentStep.explanation}</p>
                {currentStep.speakerNotes && (
                  <div className="mt-3 sm:mt-4 p-3 sm:p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                    <p className="text-[10px] sm:text-xs font-semibold uppercase text-zinc-500 mb-1.5 sm:mb-2">Presenter Script</p>
                    <p className="text-sm sm:text-base text-zinc-200 leading-relaxed whitespace-pre-wrap">
                      {currentStep.speakerNotes}
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>

      {/* Bottom — Toastmasters timing bar */}
      <div className={cn(
        "flex-shrink-0 px-3 sm:px-5 py-1.5 sm:py-2 border-t border-zinc-800 flex items-center justify-center gap-2 sm:gap-3 text-[10px] sm:text-xs font-mono",
        timingStyles[timingColor]
      )}>
        <span className="font-bold">{remaining > 0 ? `${formatTime(remaining)} left` : `${formatTime(Math.abs(remaining))} over`}</span>
        <span className="opacity-50">•</span>
        <span className="hidden sm:inline">Target: {targetMinutes}m</span>
        <span className="hidden sm:inline opacity-50">•</span>
        <span>{formatTime(state.elapsedTime)}</span>
      </div>
    </div>
  );
}

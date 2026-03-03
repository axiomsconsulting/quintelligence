import { useState, useEffect, useCallback, useRef } from 'react';
import { useDemoChannelReceiver, type DemoChannelMessage, type DemoStatePayload } from '@/hooks/useDemoChannel';
import { SkipBack, SkipForward, Play, Pause, Square, Monitor, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

export default function SpeakerView() {
  const [state, setState] = useState<DemoStatePayload | null>(null);
  const [notesExpanded, setNotesExpanded] = useState(true);
  const activeStepRef = useRef<HTMLButtonElement>(null);

  const handleMessage = useCallback((msg: DemoChannelMessage) => {
    if (msg.type === 'state') setState(msg.payload);
  }, []);

  const { send } = useDemoChannelReceiver(handleMessage);

  const cmd = useCallback((action: string, index?: number) => {
    send({ type: 'command', action: action as any, index });
  }, [send]);

  // Auto-scroll active step into view
  useEffect(() => {
    activeStepRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [state?.currentStepIndex]);

  // Notify main window when this closes
  useEffect(() => {
    const handleBeforeUnload = () => {
      send({ type: 'command', action: 'dock' });
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [send]);

  if (!state) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <p className="text-zinc-400 text-xl">Waiting for demo to start…</p>
      </div>
    );
  }

  const currentStep = state.steps[state.currentStepIndex];
  const isManual = state.mode === 'manual';
  const visited = new Set(state.visitedSteps);

  return (
    <div className="h-screen bg-zinc-950 text-zinc-100 flex flex-col select-none overflow-hidden">
      {/* Top — Transport controls */}
      <div className="flex-shrink-0 border-b border-zinc-800 px-5 py-3">
        <div className="flex items-center justify-between gap-4 max-w-5xl mx-auto">
          <div className="flex items-center gap-2">
            <button onClick={() => cmd('prev')} disabled={state.currentStepIndex === 0}
              className="p-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 transition-colors">
              <SkipBack className="h-5 w-5" />
            </button>

            {!isManual && (
              <button onClick={() => cmd(state.isPaused ? 'resume' : 'pause')}
                className="p-3 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-colors">
                {state.isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
              </button>
            )}

            <button onClick={() => cmd('next')} disabled={state.currentStepIndex >= state.totalSteps - 1}
              className="p-2.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 transition-colors">
              <SkipForward className="h-5 w-5" />
            </button>

            <button onClick={() => cmd('stop')}
              className="p-2.5 rounded-lg bg-zinc-800 hover:bg-red-900/60 text-red-400 transition-colors">
              <Square className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <span className={cn(
              "text-xs font-bold uppercase px-2.5 py-1 rounded-full",
              isManual ? "bg-amber-900/50 text-amber-300" : "bg-primary/20 text-primary"
            )}>
              {isManual ? 'Manual' : 'Auto'}
            </span>
            <span className="text-lg font-mono font-bold">
              {state.currentStepIndex + 1}/{state.totalSteps}
            </span>
            {!isManual && (
              <span className="text-base font-mono text-primary">{state.countdown}s</span>
            )}
            <span className="text-sm font-mono text-zinc-500">
              {Math.floor(state.elapsedTime / 60)}:{(state.elapsedTime % 60).toString().padStart(2, '0')}
            </span>
          </div>

          <button onClick={() => { cmd('dock'); window.close(); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm transition-colors">
            <Monitor className="h-4 w-4" />
            Dock
          </button>
        </div>
      </div>

      {/* Main content — two columns: step list + speaker notes */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Left — Scrollable step list */}
        <div className="w-[340px] flex-shrink-0 border-r border-zinc-800 overflow-hidden flex flex-col">
          <div className="px-4 py-2 border-b border-zinc-800">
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
                    onClick={() => cmd('jumpTo', i)}
                    className={cn(
                      "w-full text-left px-4 py-2.5 transition-colors border-l-3",
                      isCurrent && "bg-primary/10 border-l-primary",
                      isVisited && !isCurrent && "border-l-zinc-600 hover:bg-zinc-800/50",
                      !isVisited && !isCurrent && "border-l-transparent hover:bg-zinc-800/50"
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <span className={cn(
                        "flex-shrink-0 w-7 h-7 rounded-md text-xs font-mono font-bold flex items-center justify-center mt-0.5",
                        isCurrent && "bg-primary text-primary-foreground",
                        isVisited && !isCurrent && "bg-zinc-700 text-zinc-400",
                        !isVisited && !isCurrent && "bg-zinc-800 text-zinc-500"
                      )}>
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={cn(
                          "text-sm font-medium truncate",
                          isCurrent ? "text-zinc-100" : "text-zinc-300"
                        )}>
                          {step.title}
                        </p>
                        <p className="text-xs text-zinc-500 line-clamp-2 mt-0.5 leading-relaxed">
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

        {/* Right — Speaker notes */}
        <div className="flex-1 overflow-hidden flex flex-col min-w-0">
          <button
            onClick={() => setNotesExpanded(!notesExpanded)}
            className="flex items-center gap-2 px-6 py-2.5 text-zinc-400 hover:text-zinc-200 transition-colors border-b border-zinc-800 flex-shrink-0"
          >
            {notesExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            <span className="text-xs font-semibold uppercase">Speaker Notes</span>
          </button>

          {notesExpanded && currentStep && (
            <ScrollArea className="flex-1">
              <div className="px-6 py-5 max-w-3xl space-y-4">
                <h2 className="text-xl font-bold text-zinc-100">{currentStep.title}</h2>
                <p className="text-base text-zinc-300 leading-relaxed">{currentStep.explanation}</p>
                {currentStep.speakerNotes && (
                  <div className="mt-4 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                    <p className="text-xs font-semibold uppercase text-zinc-500 mb-2">Presenter Script</p>
                    <p className="text-base text-zinc-200 leading-relaxed whitespace-pre-wrap">
                      {currentStep.speakerNotes}
                    </p>
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback, useRef } from 'react';
import { useDemoChannelReceiver, type DemoChannelMessage, type DemoStatePayload } from '@/hooks/useDemoChannel';
import { SkipBack, SkipForward, Play, Pause, Square, Monitor, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

export default function SpeakerView() {
  const [state, setState] = useState<DemoStatePayload | null>(null);
  const [notesExpanded, setNotesExpanded] = useState(true);
  const notesRef = useRef<HTMLDivElement>(null);

  const handleMessage = useCallback((msg: DemoChannelMessage) => {
    if (msg.type === 'state') setState(msg.payload);
  }, []);

  const { send } = useDemoChannelReceiver(handleMessage);

  const cmd = useCallback((action: DemoChannelMessage['type'] extends 'command' ? never : string, index?: number) => {
    send({ type: 'command', action: action as any, index });
  }, [send]);

  // Auto-scroll notes when step changes
  useEffect(() => {
    notesRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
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
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col select-none">
      {/* Top — Transport controls */}
      <div className="flex-shrink-0 border-b border-zinc-800 px-6 py-4">
        <div className="flex items-center justify-between gap-4 max-w-5xl mx-auto">
          <div className="flex items-center gap-3">
            <button onClick={() => cmd('prev')} disabled={state.currentStepIndex === 0}
              className="p-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 transition-colors">
              <SkipBack className="h-6 w-6" />
            </button>

            {!isManual && (
              <button onClick={() => cmd(state.isPaused ? 'resume' : 'pause')}
                className="p-4 rounded-xl bg-primary text-primary-foreground hover:opacity-90 transition-colors">
                {state.isPaused ? <Play className="h-7 w-7" /> : <Pause className="h-7 w-7" />}
              </button>
            )}

            <button onClick={() => cmd('next')} disabled={state.currentStepIndex >= state.totalSteps - 1}
              className="p-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 transition-colors">
              <SkipForward className="h-6 w-6" />
            </button>

            <button onClick={() => cmd('stop')}
              className="p-3 rounded-xl bg-zinc-800 hover:bg-red-900/60 text-red-400 transition-colors">
              <Square className="h-6 w-6" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <span className={cn(
              "text-xs font-bold uppercase px-3 py-1.5 rounded-full",
              isManual ? "bg-amber-900/50 text-amber-300" : "bg-primary/20 text-primary"
            )}>
              {isManual ? 'Manual' : 'Auto'}
            </span>
            <span className="text-xl font-mono font-bold">
              {state.currentStepIndex + 1} / {state.totalSteps}
            </span>
            {!isManual && (
              <span className="text-lg font-mono text-primary">{state.countdown}s</span>
            )}
            <span className="text-sm font-mono text-zinc-500">
              {Math.floor(state.elapsedTime / 60)}:{(state.elapsedTime % 60).toString().padStart(2, '0')}
            </span>
          </div>

          <button onClick={() => { cmd('dock'); window.close(); }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-sm transition-colors">
            <Monitor className="h-4 w-4" />
            Dock Back
          </button>
        </div>
      </div>

      {/* Middle — Step grid */}
      <div className="flex-shrink-0 border-b border-zinc-800 px-6 py-4">
        <ScrollArea className="max-w-5xl mx-auto">
          <div className="flex flex-wrap gap-1.5">
            {state.steps.map((step, i) => {
              const isCurrent = i === state.currentStepIndex;
              const isVisited = visited.has(i);
              return (
                <button
                  key={step.id + i}
                  onClick={() => cmd('jumpTo', i)}
                  title={step.title}
                  className={cn(
                    "w-12 h-12 rounded-lg text-sm font-mono font-bold transition-all flex items-center justify-center",
                    isCurrent && "bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-zinc-950 scale-110",
                    isVisited && !isCurrent && "bg-zinc-700/50 text-zinc-500",
                    !isVisited && !isCurrent && "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                  )}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        </ScrollArea>
      </div>

      {/* Bottom — Speaker notes */}
      <div className="flex-1 overflow-hidden flex flex-col">
        <button
          onClick={() => setNotesExpanded(!notesExpanded)}
          className="flex items-center gap-2 px-6 py-3 text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          {notesExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          <span className="text-sm font-medium">Speaker Notes</span>
        </button>

        {notesExpanded && currentStep && (
          <div ref={notesRef} className="flex-1 overflow-y-auto px-6 pb-8">
            <div className="max-w-4xl mx-auto space-y-4">
              <h2 className="text-2xl font-bold text-zinc-100">{currentStep.title}</h2>
              <p className="text-lg text-zinc-300 leading-relaxed">{currentStep.explanation}</p>
              {currentStep.speakerNotes && (
                <div className="mt-6 p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                  <p className="text-xs font-semibold uppercase text-zinc-500 mb-2">Presenter Script</p>
                  <p className="text-lg text-zinc-200 leading-relaxed whitespace-pre-wrap">
                    {currentStep.speakerNotes}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAirViewClient, type AirStatePayload } from '@/hooks/useAirControl';
import { Timer, Wifi, WifiOff, Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';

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

export default function AirView() {
  const { connected, state, error, inLobby, connect, disconnect } = useAirViewClient();
  const [pinValue, setPinValue] = useState('');
  const [connecting, setConnecting] = useState(false);
  const activeStepRef = useRef<HTMLDivElement>(null);

  const handleConnect = useCallback(async (pin: string) => {
    if (pin.length !== 4) return;
    setConnecting(true);
    await connect(pin);
    setConnecting(false);
  }, [connect]);

  useEffect(() => {
    if (pinValue.length === 4) handleConnect(pinValue);
  }, [pinValue, handleConnect]);

  useEffect(() => {
    activeStepRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [state?.currentStepIndex]);

  // PIN entry screen
  if (!connected) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center px-4">
        <div className="w-full max-w-sm space-y-8 text-center">
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
                <Eye className="h-5 w-5 text-blue-400" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-zinc-100">Presentation Viewer</h1>
            <p className="text-sm text-zinc-400">Enter the 4-digit code to follow along</p>
          </div>

          <div className="flex justify-center">
            <InputOTP maxLength={4} value={pinValue} onChange={setPinValue}>
              <InputOTPGroup>
                <InputOTPSlot index={0} className="w-14 h-16 text-2xl bg-zinc-900 border-zinc-700 text-zinc-100" />
                <InputOTPSlot index={1} className="w-14 h-16 text-2xl bg-zinc-900 border-zinc-700 text-zinc-100" />
                <InputOTPSlot index={2} className="w-14 h-16 text-2xl bg-zinc-900 border-zinc-700 text-zinc-100" />
                <InputOTPSlot index={3} className="w-14 h-16 text-2xl bg-zinc-900 border-zinc-700 text-zinc-100" />
              </InputOTPGroup>
            </InputOTP>
          </div>

          {connecting && <p className="text-sm text-zinc-400 animate-pulse">Connecting…</p>}
          {error && (
            <div className="p-3 rounded-lg bg-red-900/30 border border-red-700/50">
              <p className="text-sm text-red-300">{error}</p>
              <button onClick={() => setPinValue('')} className="mt-2 text-xs text-red-400 underline">Try again</button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Lobby — waiting for controller to start
  if (inLobby || !state) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="relative mx-auto w-16 h-16">
            <div className="absolute inset-0 rounded-full bg-blue-500/20 animate-ping" />
            <div className="relative w-16 h-16 rounded-full bg-zinc-900 border border-blue-500/30 flex items-center justify-center">
              <Eye className="h-7 w-7 text-blue-400" />
            </div>
          </div>
          <p className="text-zinc-300 font-medium">Waiting in lobby…</p>
          <p className="text-sm text-zinc-500">The presentation will appear when the speaker starts</p>
          <button onClick={disconnect} className="text-xs text-zinc-500 underline">Leave</button>
        </div>
      </div>
    );
  }

  // Read-only view
  const currentStep = state.steps[state.currentStepIndex];
  const visited = new Set(state.visitedSteps);
  const targetSeconds = DEFAULT_TARGET_MINUTES * 60;
  const remaining = targetSeconds - state.elapsedTime;
  const timingColor = getTimingColor(state.elapsedTime, targetSeconds);
  const progressPct = Math.min(100, (state.elapsedTime / targetSeconds) * 100);

  return (
    <div className="h-screen bg-zinc-950 text-zinc-100 flex flex-col select-none overflow-hidden">
      {/* Top bar — read-only info */}
      <div className="flex-shrink-0 border-b border-zinc-800 px-3 sm:px-5 py-2 sm:py-3">
        <div className="flex items-center justify-between gap-2 max-w-5xl mx-auto">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <Eye className="h-3.5 w-3.5 text-blue-400" />
              <span className="text-xs font-medium text-blue-300">View Only</span>
            </div>
            <span className="text-sm sm:text-lg font-mono font-bold">
              {state.currentStepIndex + 1}/{state.totalSteps}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className={cn("flex items-center gap-1 px-2 py-1 rounded-lg border text-xs sm:text-sm font-mono", timingStyles[timingColor])}>
              <Timer className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{formatTime(state.elapsedTime)}</span>
            </div>

            <button onClick={disconnect}
              className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-red-900/40 text-red-400 text-xs sm:text-sm transition-colors">
              <WifiOff className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="hidden sm:inline">Leave</span>
            </button>
          </div>
        </div>

        <div className="max-w-5xl mx-auto mt-1.5 sm:mt-2">
          <Progress value={progressPct} className="h-1 sm:h-1.5 bg-zinc-800" />
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col sm:flex-row overflow-hidden min-h-0">
        {/* Step list (read-only, no click handlers) */}
        <div className="sm:w-[300px] flex-shrink-0 border-b sm:border-b-0 sm:border-r border-zinc-800 overflow-hidden flex flex-col max-h-[35vh] sm:max-h-none">
          <ScrollArea className="flex-1">
            <div className="py-1">
              {state.steps.map((step, i) => {
                const isCurrent = i === state.currentStepIndex;
                const isVisited = visited.has(i);
                return (
                  <div
                    key={step.id + i}
                    ref={isCurrent ? activeStepRef : undefined}
                    className={cn(
                      "w-full text-left px-3 sm:px-4 py-2 border-l-3",
                      isCurrent && "bg-blue-500/10 border-l-blue-400",
                      isVisited && !isCurrent && "border-l-zinc-600",
                      !isVisited && !isCurrent && "border-l-transparent"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className={cn(
                        "flex-shrink-0 w-6 h-6 rounded text-xs font-mono font-bold flex items-center justify-center",
                        isCurrent && "bg-blue-500 text-white",
                        !isCurrent && "bg-zinc-800 text-zinc-500"
                      )}>
                        {i + 1}
                      </span>
                      <p className={cn(
                        "text-xs sm:text-sm font-medium truncate",
                        isCurrent ? "text-zinc-100" : "text-zinc-400"
                      )}>
                        {step.title}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        </div>

        {/* Content — speaker notes (read-only) */}
        <div className="flex-1 overflow-hidden flex flex-col min-w-0">
          {/* Step countdown (read-only display) */}
          {state.mode !== 'manual' && (
            <div className="flex-shrink-0 px-4 sm:px-6 py-2 sm:py-3 border-b border-zinc-800 flex items-center gap-2">
              <div className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-base sm:text-lg font-bold",
                state.countdown <= 0 ? "border-red-600/50 bg-red-900/30 text-red-300 animate-pulse"
                  : state.countdown <= 3 ? "border-amber-600/50 bg-amber-900/30 text-amber-300"
                  : "border-zinc-700 bg-zinc-800 text-zinc-200"
              )}>
                {state.countdown}s
              </div>
            </div>
          )}

          {currentStep && (
            <ScrollArea className="flex-1">
              <div className="px-4 sm:px-6 py-4 sm:py-5 max-w-3xl space-y-3 sm:space-y-4">
                <h2 className="text-lg sm:text-xl font-bold text-zinc-100">{currentStep.title}</h2>
                <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">{currentStep.explanation}</p>
                {currentStep.speakerNotes && (
                  <div className="p-3 sm:p-4 rounded-xl bg-zinc-900 border border-zinc-800">
                    <p className="text-xs font-semibold uppercase text-zinc-500 mb-2">Presenter Script</p>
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

      {/* Bottom timing bar */}
      <div className={cn(
        "flex-shrink-0 px-3 sm:px-5 py-1.5 sm:py-2 border-t border-zinc-800 flex items-center justify-center gap-2 sm:gap-3 text-xs font-mono",
        timingStyles[timingColor]
      )}>
        <span className="font-bold">{remaining > 0 ? `${formatTime(remaining)} left` : `${formatTime(Math.abs(remaining))} over`}</span>
        <span className="opacity-50">•</span>
        <span>{formatTime(state.elapsedTime)} elapsed</span>
      </div>
    </div>
  );
}

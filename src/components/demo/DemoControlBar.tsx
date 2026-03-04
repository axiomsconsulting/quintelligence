import { useState, useRef, useCallback } from 'react';
import { useDemo } from './DemoContext';
import { Play, Pause, Square, SkipBack, SkipForward, Settings, ChevronDown, ChevronUp, MonitorUp, Wifi } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Slider } from '@/components/ui/slider';
import { useIsMobile } from '@/hooks/use-mobile';

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function DemoControlBar() {
  const {
    isDemoActive, isPaused, currentStepIndex, totalSteps, currentStep,
    countdown, elapsedTime, stepDelay, scrollSpeed, showSettings, mode,
    isSpeakerMode, airPin, isRemoteControlled, stopRemoteControl,
    pauseDemo, resumeDemo, stopDemo, nextStep, prevStep,
    setStepDelay, setScrollSpeed, setShowSettings, openSpeakerWindow,
  } = useDemo();

  const isMobile = useIsMobile();
  const [expanded, setExpanded] = useState(true);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    setIsDragging(true);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: position.x, origY: position.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, [position]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!isDragging || !dragRef.current) return;
    setPosition({
      x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
      y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
    });
  }, [isDragging]);

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
    dragRef.current = null;
  }, []);

  if (!isDemoActive || isSpeakerMode) return null;

  const isManual = mode === 'manual';

  // Remote controlled: show a minimal floating icon
  if (isRemoteControlled) {
    return (
      <div
        data-demo-controls
        className="fixed z-[150] bottom-20 right-4 sm:right-6"
      >
        <div className="relative group">
          {/* Radiating rings */}
          <div className="absolute inset-0 rounded-full bg-red-500/20 animate-ping" />
          <div className="absolute -inset-1 rounded-full bg-red-500/10 animate-pulse" />
          <button
            onClick={stopRemoteControl}
            title="Stop remote control"
            className={cn(
              "relative w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center",
              "bg-card/90 backdrop-blur-xl border border-red-500/40 shadow-2xl shadow-red-500/20",
              "hover:bg-red-500/20 hover:border-red-500/60 transition-all duration-300",
              "cursor-pointer"
            )}
          >
            <Square className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-red-400 group-hover:text-red-300" />
          </button>
          {/* Air label */}
          <div className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-red-500 flex items-center justify-center">
            <Wifi className="h-2 w-2 text-white" />
          </div>
        </div>
      </div>
    );
  }

  // Mobile compact layout
  if (isMobile) {
    return (
      <div
        data-demo-controls
        className="fixed z-[150] bottom-16 left-2 right-2"
      >
        <div className={cn(
          'w-full rounded-2xl border border-border/30 shadow-2xl',
          'backdrop-blur-2xl bg-background/60',
          'animate-fade-in'
        )}>
          {/* PIN badge */}
          {airPin && (
            <div className="flex items-center justify-center pt-2">
              <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/15 border border-primary/25">
                <Wifi className="h-3 w-3 text-primary" />
                <span className="text-xs font-mono font-bold text-primary tracking-widest">{airPin}</span>
              </div>
            </div>
          )}

          {/* Controls row */}
          <div className="px-3 py-2 flex items-center gap-1.5">
            <button onClick={prevStep} disabled={currentStepIndex === 0}
              className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-30 text-foreground transition-colors">
              <SkipBack className="h-3.5 w-3.5" />
            </button>

            {!isManual && (
              <button onClick={isPaused ? resumeDemo : pauseDemo}
                className="p-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
                {isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              </button>
            )}

            <button onClick={nextStep} disabled={currentStepIndex >= totalSteps - 1}
              className="p-1.5 rounded-lg hover:bg-muted disabled:opacity-30 text-foreground transition-colors">
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <button onClick={stopDemo}
              className="p-1.5 rounded-lg hover:bg-destructive/10 text-destructive transition-colors">
              <Square className="h-3.5 w-3.5" />
            </button>

            <div className="flex-1 flex items-center justify-end gap-1.5">
              <span className={cn(
                "text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded-full",
                isManual ? "bg-accent text-accent-foreground" : "bg-primary/10 text-primary"
              )}>
                {isManual ? 'M' : 'A'}
              </span>

              <span className="text-xs font-mono text-muted-foreground">
                {currentStepIndex + 1}/{totalSteps}
              </span>

              {!isManual && (
                <span className="text-xs font-mono text-primary">{countdown}s</span>
              )}

              <span className="text-[10px] font-mono text-muted-foreground">
                {formatTime(elapsedTime)}
              </span>

              <button onClick={() => setExpanded(!expanded)}
                className="p-1 rounded text-muted-foreground">
                {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
              </button>
            </div>
          </div>

          {/* Step info (collapsible) */}
          {expanded && currentStep && (
            <div className="px-3 pb-2 border-t border-border/20 pt-2">
              <p className="text-xs font-semibold text-foreground truncate">{currentStep.title}</p>
              <p className="text-[10px] text-muted-foreground line-clamp-2 leading-relaxed mt-0.5">{currentStep.explanation}</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Desktop layout
  return (
    <div
      data-demo-controls
      className="fixed z-[150] bottom-16 left-1/2"
      style={{
        transform: `translate(calc(-50% + ${position.x}px), ${position.y}px)`,
        width: 'min(50vw, 640px)',
        minWidth: '360px',
      }}
    >
      <div className={cn(
        'w-full rounded-2xl border border-border/30 shadow-2xl',
        'backdrop-blur-2xl bg-background/60',
        'animate-fade-in',
        isDragging && 'ring-2 ring-primary/20'
      )}>
        {/* Drag handle */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="flex items-center justify-center pt-2 pb-0 cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <div className="w-10 h-1.5 rounded-full bg-muted-foreground/30" />
        </div>

        {/* PIN + Main controls */}
        <div className="px-5 py-3 flex items-center gap-3">
          {/* PIN badge */}
          {airPin && (
            <>
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20">
                <Wifi className="h-3.5 w-3.5 text-primary" />
                <span className="text-sm font-mono font-bold text-primary tracking-widest">{airPin}</span>
              </div>
              <div className="w-px h-6 bg-border/50" />
            </>
          )}

          <button onClick={prevStep} disabled={currentStepIndex === 0}
            className="p-2 rounded-lg hover:bg-muted disabled:opacity-30 text-foreground transition-colors">
            <SkipBack className="h-4 w-4" />
          </button>

          {!isManual && (
            <button onClick={isPaused ? resumeDemo : pauseDemo}
              className="p-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
              {isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
            </button>
          )}

          <button onClick={nextStep} disabled={currentStepIndex >= totalSteps - 1}
            className="p-2 rounded-lg hover:bg-muted disabled:opacity-30 text-foreground transition-colors">
            <SkipForward className="h-4 w-4" />
          </button>

          <button onClick={stopDemo}
            className="p-2 rounded-lg hover:bg-destructive/10 text-destructive transition-colors">
            <Square className="h-4 w-4" />
          </button>

          <div className="w-px h-6 bg-border/50" />

          <span className={cn(
            "text-[10px] font-semibold uppercase px-2 py-1 rounded-full",
            isManual ? "bg-accent text-accent-foreground" : "bg-primary/10 text-primary"
          )}>
            {isManual ? 'Manual' : 'Auto'}
          </span>

          <span className="text-sm font-mono text-muted-foreground whitespace-nowrap">
            {currentStepIndex + 1}/{totalSteps}
          </span>

          {!isManual && (
            <span className="text-sm font-mono text-primary whitespace-nowrap">
              {countdown}s
            </span>
          )}

          <span className="text-xs font-mono text-muted-foreground whitespace-nowrap ml-auto">
            {formatTime(elapsedTime)}
          </span>

          <button onClick={openSpeakerWindow} title="Open Speaker View"
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
            <MonitorUp className="h-4 w-4" />
          </button>

          {!isManual && (
            <button onClick={() => setShowSettings(!showSettings)}
              className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
              <Settings className="h-4 w-4" />
            </button>
          )}

          <button onClick={() => setExpanded(!expanded)}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>

        {/* Settings panel */}
        {showSettings && !isManual && (
          <div className="px-5 pb-3 border-t border-border/30 pt-3 space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-12">Delay</span>
              <Slider value={[stepDelay]} min={2} max={10} step={1} onValueChange={([v]) => setStepDelay(v)} className="flex-1" />
              <span className="text-xs font-mono text-foreground w-6">{stepDelay}s</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-12">Scroll</span>
              <Slider value={[scrollSpeed]} min={100} max={800} step={50} onValueChange={([v]) => setScrollSpeed(v)} className="flex-1" />
              <span className="text-xs font-mono text-foreground w-10">{scrollSpeed}</span>
            </div>
          </div>
        )}

        {/* Step explanation */}
        {expanded && currentStep && (
          <div className="px-5 pb-4 border-t border-border/30 pt-3">
            <p className="text-base font-semibold text-foreground mb-1">{currentStep.title}</p>
            <p className="text-sm text-muted-foreground leading-relaxed">{currentStep.explanation}</p>
          </div>
        )}
      </div>
    </div>
  );
}

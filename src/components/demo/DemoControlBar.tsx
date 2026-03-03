import { useState, useRef, useCallback } from 'react';
import { useDemo } from './DemoContext';
import { Play, Pause, Square, SkipBack, SkipForward, Settings, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Slider } from '@/components/ui/slider';

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export function DemoControlBar() {
  const {
    isDemoActive,
    isPaused,
    currentStepIndex,
    totalSteps,
    currentStep,
    countdown,
    elapsedTime,
    stepDelay,
    scrollSpeed,
    showSettings,
    mode,
    pauseDemo,
    resumeDemo,
    stopDemo,
    nextStep,
    prevStep,
    setStepDelay,
    setScrollSpeed,
    setShowSettings,
  } = useDemo();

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

  if (!isDemoActive) return null;

  const isManual = mode === 'manual';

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
        'w-full rounded-2xl border border-border/40 shadow-2xl',
        'backdrop-blur-xl bg-card/90',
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

        {/* Main controls */}
        <div className="px-5 py-3 flex items-center gap-3">
          {/* Prev */}
          <button onClick={prevStep} disabled={currentStepIndex === 0}
            className="p-2 rounded-lg hover:bg-muted disabled:opacity-30 text-foreground transition-colors">
            <SkipBack className="h-4 w-4" />
          </button>

          {/* Play/Pause — only in automatic mode */}
          {!isManual && (
            <button onClick={isPaused ? resumeDemo : pauseDemo}
              className="p-2.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
              {isPaused ? <Play className="h-5 w-5" /> : <Pause className="h-5 w-5" />}
            </button>
          )}

          {/* Next */}
          <button onClick={nextStep} disabled={currentStepIndex >= totalSteps - 1}
            className="p-2 rounded-lg hover:bg-muted disabled:opacity-30 text-foreground transition-colors">
            <SkipForward className="h-4 w-4" />
          </button>

          {/* Stop */}
          <button onClick={stopDemo}
            className="p-2 rounded-lg hover:bg-destructive/10 text-destructive transition-colors">
            <Square className="h-4 w-4" />
          </button>

          {/* Divider */}
          <div className="w-px h-6 bg-border/50" />

          {/* Mode badge */}
          <span className={cn(
            "text-[10px] font-semibold uppercase px-2 py-1 rounded-full",
            isManual ? "bg-accent text-accent-foreground" : "bg-primary/10 text-primary"
          )}>
            {isManual ? 'Manual' : 'Auto'}
          </span>

          {/* Progress */}
          <span className="text-sm font-mono text-muted-foreground whitespace-nowrap">
            {currentStepIndex + 1}/{totalSteps}
          </span>

          {/* Countdown — only in auto */}
          {!isManual && (
            <span className="text-sm font-mono text-primary whitespace-nowrap">
              {countdown}s
            </span>
          )}

          {/* Elapsed */}
          <span className="text-xs font-mono text-muted-foreground whitespace-nowrap ml-auto">
            {formatTime(elapsedTime)}
          </span>

          {/* Settings — only in auto */}
          {!isManual && (
            <button onClick={() => setShowSettings(!showSettings)}
              className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
              <Settings className="h-4 w-4" />
            </button>
          )}

          {/* Expand/collapse explanation */}
          <button onClick={() => setExpanded(!expanded)}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors">
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>

        {/* Settings panel — auto only */}
        {showSettings && !isManual && (
          <div className="px-5 pb-3 border-t border-border/30 pt-3 space-y-2">
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-12">Delay</span>
              <Slider
                value={[stepDelay]}
                min={2}
                max={10}
                step={1}
                onValueChange={([v]) => setStepDelay(v)}
                className="flex-1"
              />
              <span className="text-xs font-mono text-foreground w-6">{stepDelay}s</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-muted-foreground w-12">Scroll</span>
              <Slider
                value={[scrollSpeed]}
                min={100}
                max={800}
                step={50}
                onValueChange={([v]) => setScrollSpeed(v)}
                className="flex-1"
              />
              <span className="text-xs font-mono text-foreground w-10">{scrollSpeed}</span>
            </div>
          </div>
        )}

        {/* Step explanation */}
        {expanded && currentStep && (
          <div className="px-5 pb-4 border-t border-border/30 pt-3">
            <p className="text-base font-semibold text-foreground mb-1">{currentStep.title}</p>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {currentStep.explanation}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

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
      className="fixed z-[150] bottom-20 left-1/2"
      style={{
        transform: `translate(calc(-50% + ${position.x}px), ${position.y}px)`,
      }}
    >
      <div className={cn(
        'max-w-sm rounded-xl border border-border/30 shadow-2xl',
        'backdrop-blur-xl bg-card/80',
        'animate-fade-in',
        isDragging && 'ring-2 ring-primary/20'
      )}>
        {/* Drag handle */}
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="flex items-center justify-center pt-1.5 pb-0 cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <div className="w-8 h-1 rounded-full bg-muted-foreground/30" />
        </div>

        {/* Main controls */}
        <div className="px-3 py-2 flex items-center gap-2">
          {/* Prev */}
          <button onClick={prevStep} disabled={currentStepIndex === 0}
            className="p-1 rounded hover:bg-muted disabled:opacity-30 text-foreground transition-colors">
            <SkipBack className="h-3 w-3" />
          </button>

          {/* Play/Pause — only in automatic mode */}
          {!isManual && (
            <button onClick={isPaused ? resumeDemo : pauseDemo}
              className="p-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors">
              {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            </button>
          )}

          {/* Next */}
          <button onClick={nextStep} disabled={currentStepIndex >= totalSteps - 1}
            className="p-1 rounded hover:bg-muted disabled:opacity-30 text-foreground transition-colors">
            <SkipForward className="h-3 w-3" />
          </button>

          {/* Stop */}
          <button onClick={stopDemo}
            className="p-1 rounded hover:bg-destructive/10 text-destructive transition-colors">
            <Square className="h-3 w-3" />
          </button>

          {/* Divider */}
          <div className="w-px h-4 bg-border/50" />

          {/* Mode badge */}
          <span className={cn(
            "text-[8px] font-semibold uppercase px-1.5 py-0.5 rounded-full",
            isManual ? "bg-accent text-accent-foreground" : "bg-primary/10 text-primary"
          )}>
            {isManual ? 'Manual' : 'Auto'}
          </span>

          {/* Progress */}
          <span className="text-[10px] font-mono text-muted-foreground whitespace-nowrap">
            {currentStepIndex + 1}/{totalSteps}
          </span>

          {/* Countdown — only in auto */}
          {!isManual && (
            <span className="text-[10px] font-mono text-primary whitespace-nowrap">
              {countdown}s
            </span>
          )}

          {/* Elapsed */}
          <span className="text-[10px] font-mono text-muted-foreground whitespace-nowrap">
            {formatTime(elapsedTime)}
          </span>

          {/* Settings — only in auto */}
          {!isManual && (
            <button onClick={() => setShowSettings(!showSettings)}
              className="p-1 rounded hover:bg-muted text-muted-foreground transition-colors">
              <Settings className="h-3 w-3" />
            </button>
          )}

          {/* Expand/collapse explanation */}
          <button onClick={() => setExpanded(!expanded)}
            className="p-1 rounded hover:bg-muted text-muted-foreground transition-colors">
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </button>
        </div>

        {/* Settings panel — auto only */}
        {showSettings && !isManual && (
          <div className="px-3 pb-2 border-t border-border/30 pt-2 space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-[9px] text-muted-foreground w-10">Delay</span>
              <Slider
                value={[stepDelay]}
                min={2}
                max={10}
                step={1}
                onValueChange={([v]) => setStepDelay(v)}
                className="flex-1"
              />
              <span className="text-[9px] font-mono text-foreground w-5">{stepDelay}s</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[9px] text-muted-foreground w-10">Scroll</span>
              <Slider
                value={[scrollSpeed]}
                min={100}
                max={800}
                step={50}
                onValueChange={([v]) => setScrollSpeed(v)}
                className="flex-1"
              />
              <span className="text-[9px] font-mono text-foreground w-8">{scrollSpeed}</span>
            </div>
          </div>
        )}

        {/* Step explanation */}
        {expanded && currentStep && (
          <div className="px-3 pb-2.5 border-t border-border/30 pt-2">
            <p className="text-[10px] font-semibold text-foreground mb-0.5">{currentStep.title}</p>
            <p className="text-[9px] text-muted-foreground leading-relaxed line-clamp-3">
              {currentStep.explanation}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

import { useGuidedTour } from '@/contexts/GuidedTourContext';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { ChevronLeft, ChevronRight, X, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export function GuidedTourOverlay() {
  const {
    isTourActive,
    tourMode,
    currentStep,
    currentStepIndex,
    totalSteps,
    nextStep,
    prevStep,
    exitTour,
  } = useGuidedTour();

  if (!isTourActive || !currentStep) return null;

  const isLast = currentStepIndex === totalSteps - 1;
  const isFirst = currentStepIndex === 0;
  const progress = ((currentStepIndex + 1) / totalSteps) * 100;
  const StepIcon = currentStep.icon;

  return (
    <>
      {/* Backdrop overlay that dims everything */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90] transition-all duration-500"
        onClick={exitTour}
      />

      {/* Tour card - centered on screen */}
      <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 pointer-events-none">
        <div
          className={cn(
            'pointer-events-auto w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl',
            'animate-fade-in'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 pt-5 pb-3">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Sparkles className="h-3.5 w-3.5 text-primary" />
              <span>
                Guided Tour — Step {currentStepIndex + 1} of {totalSteps}
              </span>
            </div>
            <button
              onClick={exitTour}
              className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
              aria-label="Exit tour"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Progress */}
          <div className="px-6">
            <Progress value={progress} className="h-1.5" />
          </div>

          {/* Content */}
          <div className="px-6 py-6">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 p-3 rounded-xl bg-primary/10">
                <StepIcon className="h-7 w-7 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="text-xl font-bold text-foreground mb-2">
                  {currentStep.title}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {tourMode === 'detailed'
                    ? currentStep.detailedDescription
                    : currentStep.shortDescription}
                </p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="flex items-center justify-between px-6 pb-5">
            <Button
              variant="ghost"
              size="sm"
              onClick={prevStep}
              disabled={isFirst}
              className="gap-1.5"
            >
              <ChevronLeft className="h-4 w-4" />
              Back
            </Button>

            <div className="flex items-center gap-1.5">
              {Array.from({ length: totalSteps }).map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    'h-1.5 rounded-full transition-all duration-300',
                    i === currentStepIndex
                      ? 'w-6 bg-primary'
                      : i < currentStepIndex
                      ? 'w-1.5 bg-primary/40'
                      : 'w-1.5 bg-muted-foreground/20'
                  )}
                />
              ))}
            </div>

            <Button size="sm" onClick={nextStep} className="gap-1.5">
              {isLast ? 'Finish' : 'Next'}
              {!isLast && <ChevronRight className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

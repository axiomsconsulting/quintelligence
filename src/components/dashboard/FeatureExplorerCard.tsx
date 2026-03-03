import { useFeatureExploration, getBadgeForPercent } from '@/hooks/useFeatureExploration';
import { useDemo } from '@/components/demo/DemoContext';
import { useTranslation } from '@/contexts/TranslationContext';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  Compass,
  Play,
  RotateCcw,
  Trophy,
  Rocket,
  Star,
  PartyPopper,
  ChevronRight,
  Presentation,
} from 'lucide-react';

const LEVEL_ICONS: Record<string, React.ElementType> = {
  newcomer: Rocket,
  explorer: Compass,
  power_user: Star,
  expert: Trophy,
  master: PartyPopper,
};

function StepPreviewStrip({
  demoSteps,
  exploredIds,
  lastExploredStepIndex,
}: {
  demoSteps: { step_key: string; title: string; description: string }[];
  exploredIds: Set<string>;
  lastExploredStepIndex: number;
}) {
  if (demoSteps.length === 0) return null;

  const currentIdx = lastExploredStepIndex >= 0 ? lastExploredStepIndex + 1 : 0;
  const safeIdx = Math.min(currentIdx, demoSteps.length - 1);

  const prevStep = safeIdx > 0 ? demoSteps[safeIdx - 1] : null;
  const currentStep = demoSteps[safeIdx];
  const nextStep = safeIdx < demoSteps.length - 1 ? demoSteps[safeIdx + 1] : null;

  return (
    <div className="flex flex-col gap-0 overflow-hidden flex-1 min-h-0 relative">
      <div className="absolute top-0 left-0 right-0 h-6 bg-gradient-to-b from-card to-transparent z-10 pointer-events-none" />
      <div className="absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-card to-transparent z-10 pointer-events-none" />

      {prevStep ? (
        <div className="px-2 py-1.5 opacity-30" style={{ maskImage: 'linear-gradient(to bottom, transparent 0%, black 100%)' }}>
          <div className="flex items-center gap-1.5">
            <ChevronRight className="w-2.5 h-2.5 text-muted-foreground shrink-0" />
            <span className="text-[10px] text-muted-foreground truncate font-medium">{prevStep.title}</span>
            {exploredIds.has(prevStep.step_key) && (
              <span className="text-[8px] text-primary font-semibold shrink-0">✓</span>
            )}
          </div>
        </div>
      ) : (
        <div className="h-6" />
      )}

      <div className="px-2 py-2 rounded-md bg-primary/8 border border-primary/20 mx-1">
        <div className="flex items-center gap-1.5">
          <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0 animate-pulse" />
          <span className="text-[11px] font-semibold text-foreground truncate">{currentStep.title}</span>
        </div>
        <p className="text-[9px] text-muted-foreground mt-0.5 line-clamp-2 pl-3">{currentStep.description}</p>
      </div>

      {nextStep ? (
        <div className="px-2 py-1.5 opacity-30" style={{ maskImage: 'linear-gradient(to top, transparent 0%, black 100%)' }}>
          <div className="flex items-center gap-1.5">
            <ChevronRight className="w-2.5 h-2.5 text-muted-foreground shrink-0" />
            <span className="text-[10px] text-muted-foreground truncate font-medium">{nextStep.title}</span>
          </div>
        </div>
      ) : (
        <div className="h-6" />
      )}
    </div>
  );
}

export function FeatureExplorerCard() {
  const {
    explorationPercent,
    totalFeatures,
    exploredCount,
    lastExploredStepIndex,
    exploredIds,
    demoSteps,
    resetExploration,
  } = useFeatureExploration();

  const { startDemo, isDemoActive, adminSettings, settingsLoaded, openSpeakerWindow } = useDemo();
  const { t } = useTranslation();

  if (settingsLoaded && !adminSettings.enabled) return null;

  const level = getBadgeForPercent(explorationPercent);
  const LevelIcon = LEVEL_ICONS[level.key] || Compass;

  const handleStartExplore = () => {
    const resumeIndex = lastExploredStepIndex >= 0 ? lastExploredStepIndex + 1 : 0;
    startDemo(undefined, resumeIndex < totalFeatures ? resumeIndex : 0, true);
  };

  const handlePresent = () => {
    const resumeIndex = lastExploredStepIndex >= 0 ? lastExploredStepIndex + 1 : 0;
    startDemo(undefined, resumeIndex < totalFeatures ? resumeIndex : 0, true);
    // Small delay to let state initialize before speaker window requests it
    setTimeout(() => openSpeakerWindow(), 300);
  };

  const handleRestart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await resetExploration();
  };

  return (
    <div className="stat-card relative overflow-hidden h-full flex flex-col">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent pointer-events-none" />

      <div className="relative flex flex-col flex-1 gap-2">
        {/* Header */}
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-primary/10">
            <Compass className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">{t('feature.explorer', 'Feature Explorer')}</h3>
            <p className="text-[11px] text-muted-foreground">
              {exploredCount}/{totalFeatures} {t('feature.explored', 'discovered')}
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-1.5">
          <Progress value={explorationPercent} className="h-1.5" />
          <div className="flex items-center justify-between">
            <Badge variant="outline" className="gap-1 text-[11px] py-0.5 px-2">
              <LevelIcon className={`w-3 h-3 ${level.color}`} />
              {level.label}
            </Badge>
            <span className="text-[10px] text-muted-foreground">{explorationPercent}%</span>
          </div>
        </div>

        {/* Scrolling step preview */}
        <StepPreviewStrip
          demoSteps={demoSteps}
          exploredIds={exploredIds}
          lastExploredStepIndex={lastExploredStepIndex}
        />

        {/* Explore / Resume button */}
        <div className="flex items-center gap-2 mt-auto">
          <button
            onClick={handleStartExplore}
            disabled={isDemoActive}
            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg
              bg-primary text-primary-foreground text-xs font-medium
              hover:bg-primary/90 disabled:opacity-50 transition-all"
          >
            <Play className="w-3.5 h-3.5" />
            {lastExploredStepIndex >= 0 && lastExploredStepIndex < totalFeatures - 1
              ? t('dashboard.resume', 'Resume')
              : t('dashboard.explore', 'Explore')}
          </button>
          <button
            onClick={handlePresent}
            disabled={isDemoActive}
            className="p-2 rounded-lg bg-primary/10 text-primary
              hover:bg-primary/20 disabled:opacity-50 transition-all"
            title={t('dashboard.present', 'Present with speaker view')}
          >
            <Presentation className="w-3.5 h-3.5" />
          </button>
          {exploredCount > 0 && (
            <button
              onClick={handleRestart}
              disabled={isDemoActive}
              className="p-2 rounded-lg border border-border text-muted-foreground
                hover:text-foreground hover:bg-muted/50 disabled:opacity-50 transition-all"
              title={t('dashboard.restartFromBeginning', 'Restart from beginning')}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

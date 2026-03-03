import { useFeatureExploration, getBadgeForPercent } from '@/hooks/useFeatureExploration';
import { useDemo } from '@/components/demo/DemoContext';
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
} from 'lucide-react';

const LEVEL_ICONS: Record<string, React.ElementType> = {
  newcomer: Rocket,
  explorer: Compass,
  power_user: Star,
  expert: Trophy,
  master: PartyPopper,
};

export function FeatureExplorerCard() {
  const {
    explorationPercent,
    totalFeatures,
    exploredCount,
    lastExploredStepIndex,
    resetExploration,
  } = useFeatureExploration();

  const { startDemo, isDemoActive, adminSettings, settingsLoaded } = useDemo();

  if (settingsLoaded && !adminSettings.enabled) return null;

  const level = getBadgeForPercent(explorationPercent);
  const LevelIcon = LEVEL_ICONS[level.key] || Compass;

  const handleStartExplore = () => {
    // Resume from the step AFTER the last explored one
    const resumeIndex = lastExploredStepIndex >= 0 ? lastExploredStepIndex + 1 : 0;
    startDemo(undefined, resumeIndex < totalFeatures ? resumeIndex : 0);
  };

  const handleRestart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    // Clear all exploration progress in DB first, then start from beginning
    await resetExploration();
    startDemo(undefined, 0);
  };

  return (
    <div className="stat-card relative overflow-hidden h-full flex flex-col">
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent pointer-events-none" />

      <div className="relative flex flex-col flex-1 gap-3">
        {/* Header */}
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-primary/10">
            <Compass className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold text-sm">Feature Explorer</h3>
            <p className="text-[11px] text-muted-foreground">
              {exploredCount}/{totalFeatures} discovered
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
              ? 'Resume'
              : 'Explore'}
          </button>
          {exploredCount > 0 && (
            <button
              onClick={handleRestart}
              disabled={isDemoActive}
              className="p-2 rounded-lg border border-border text-muted-foreground
                hover:text-foreground hover:bg-muted/50 disabled:opacity-50 transition-all"
              title="Restart from beginning"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
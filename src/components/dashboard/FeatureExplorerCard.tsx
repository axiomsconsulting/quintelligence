import { useNavigate } from 'react-router-dom';
import { useFeatureExploration } from '@/hooks/useFeatureExploration';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import {
  Compass,
  Sparkles,
  ChevronRight,
  Trophy,
  Rocket,
  Star,
  PartyPopper,
} from 'lucide-react';

const LEVEL_CONFIG = [
  { min: 0, label: 'Newcomer', icon: Rocket, color: 'text-muted-foreground' },
  { min: 25, label: 'Explorer', icon: Compass, color: 'text-blue-500' },
  { min: 50, label: 'Power User', icon: Star, color: 'text-amber-500' },
  { min: 75, label: 'Expert', icon: Trophy, color: 'text-emerald-500' },
  { min: 100, label: 'Master', icon: PartyPopper, color: 'text-primary' },
];

function getLevel(percent: number) {
  return [...LEVEL_CONFIG].reverse().find(l => percent >= l.min) || LEVEL_CONFIG[0];
}

export function FeatureExplorerCard() {
  const navigate = useNavigate();
  const {
    explorationPercent,
    totalFeatures,
    exploredCount,
    nextSuggestion,
  } = useFeatureExploration();

  const level = getLevel(explorationPercent);
  const LevelIcon = level.icon;

  return (
    <div className="stat-card relative overflow-hidden">
      {/* Subtle background glow */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/5 via-transparent to-transparent pointer-events-none" />

      <div className="relative space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Compass className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-sm">Feature Explorer</h3>
              <p className="text-xs text-muted-foreground">
                {exploredCount} of {totalFeatures} features discovered
              </p>
            </div>
          </div>
          <Badge variant="outline" className="gap-1.5">
            <LevelIcon className={`w-3.5 h-3.5 ${level.color}`} />
            {level.label}
          </Badge>
        </div>

        {/* Progress bar */}
        <div className="space-y-1.5">
          <Progress value={explorationPercent} className="h-2" />
          <p className="text-xs text-muted-foreground text-right">{explorationPercent}% explored</p>
        </div>

        {/* Suggestion */}
        {nextSuggestion ? (
          <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
            <div className="flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-amber-500 mt-0.5 flex-shrink-0" />
              <p className="text-sm text-foreground leading-relaxed">
                {nextSuggestion.tip}
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              className="w-full gap-2"
              onClick={() => navigate(nextSuggestion.route)}
            >
              {nextSuggestion.cta}
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="rounded-lg border bg-muted/30 p-3 text-center">
            <PartyPopper className="w-8 h-8 mx-auto mb-2 text-primary" />
            <p className="text-sm font-medium">You've explored everything!</p>
            <p className="text-xs text-muted-foreground">You're a platform master. 🎉</p>
          </div>
        )}
      </div>
    </div>
  );
}

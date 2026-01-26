import { useState, useEffect, useMemo } from 'react';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { 
  Loader2, 
  CheckCircle2, 
  Globe, 
  FileSearch, 
  Sparkles,
  Clock,
  AlertCircle
} from 'lucide-react';

export type FetchStage = 
  | 'idle' 
  | 'connecting' 
  | 'downloading' 
  | 'parsing' 
  | 'ai_enhancing' 
  | 'complete' 
  | 'error';

interface FetchProgressTrackerProps {
  stage: FetchStage;
  startTime?: Date;
  error?: string;
}

const STAGE_CONFIG: Record<FetchStage, { 
  label: string; 
  description: string; 
  progress: number; 
  estimatedSeconds: number;
  icon: React.ElementType;
}> = {
  idle: {
    label: 'Ready',
    description: 'Enter a URL to start fetching',
    progress: 0,
    estimatedSeconds: 0,
    icon: Globe,
  },
  connecting: {
    label: 'Connecting',
    description: 'Establishing connection to listing...',
    progress: 15,
    estimatedSeconds: 2,
    icon: Globe,
  },
  downloading: {
    label: 'Downloading',
    description: 'Fetching page content via Firecrawl...',
    progress: 40,
    estimatedSeconds: 5,
    icon: FileSearch,
  },
  parsing: {
    label: 'Parsing',
    description: 'Extracting bus attributes with pattern matching...',
    progress: 70,
    estimatedSeconds: 2,
    icon: FileSearch,
  },
  ai_enhancing: {
    label: 'AI Enhancement',
    description: 'Using AI to extract missing fields...',
    progress: 85,
    estimatedSeconds: 4,
    icon: Sparkles,
  },
  complete: {
    label: 'Complete',
    description: 'Data extracted successfully!',
    progress: 100,
    estimatedSeconds: 0,
    icon: CheckCircle2,
  },
  error: {
    label: 'Error',
    description: 'Failed to extract data',
    progress: 0,
    estimatedSeconds: 0,
    icon: AlertCircle,
  },
};

export function FetchProgressTracker({ stage, startTime, error }: FetchProgressTrackerProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [animatedProgress, setAnimatedProgress] = useState(0);

  const config = STAGE_CONFIG[stage];
  const Icon = config.icon;

  // Timer effect
  useEffect(() => {
    if (!startTime || stage === 'idle' || stage === 'complete' || stage === 'error') {
      return;
    }

    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTime.getTime()) / 1000));
    }, 100);

    return () => clearInterval(interval);
  }, [startTime, stage]);

  // Smooth progress animation
  useEffect(() => {
    const targetProgress = config.progress;
    
    if (stage === 'idle') {
      setAnimatedProgress(0);
      return;
    }

    // Animate towards target
    const step = () => {
      setAnimatedProgress(prev => {
        if (prev < targetProgress) {
          return Math.min(prev + 2, targetProgress);
        }
        return prev;
      });
    };

    const interval = setInterval(step, 50);
    return () => clearInterval(interval);
  }, [stage, config.progress]);

  // Estimate remaining time based on typical processing
  const estimatedRemaining = useMemo(() => {
    if (stage === 'idle' || stage === 'complete' || stage === 'error') return null;
    
    // Total estimated time for all stages
    const totalEstimate = 
      STAGE_CONFIG.connecting.estimatedSeconds +
      STAGE_CONFIG.downloading.estimatedSeconds +
      STAGE_CONFIG.parsing.estimatedSeconds +
      STAGE_CONFIG.ai_enhancing.estimatedSeconds;
    
    const remaining = Math.max(0, totalEstimate - elapsedSeconds);
    return remaining;
  }, [stage, elapsedSeconds]);

  const formatTime = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}m ${secs}s`;
  };

  if (stage === 'idle') {
    return null;
  }

  return (
    <div className="space-y-3 py-3">
      {/* Stage indicator */}
      <div className="flex items-center gap-3">
        {stage === 'error' ? (
          <AlertCircle className="w-5 h-5 text-destructive" />
        ) : stage === 'complete' ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-500" />
        ) : (
          <Loader2 className="w-5 h-5 animate-spin text-primary" />
        )}
        <div className="flex-1">
          <div className="flex items-center justify-between">
            <span className="font-medium text-sm">{config.label}</span>
            <Badge 
              variant={stage === 'error' ? 'destructive' : stage === 'complete' ? 'secondary' : 'default'}
              className="text-xs"
            >
              {stage === 'ai_enhancing' && <Sparkles className="w-3 h-3 mr-1" />}
              {stage === 'error' ? 'Failed' : stage === 'complete' ? 'Done' : 'Processing'}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            {error || config.description}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      {stage !== 'error' && (
        <Progress value={animatedProgress} className="h-2" />
      )}

      {/* Time info */}
      {stage !== 'complete' && stage !== 'error' && (
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>Elapsed: {formatTime(elapsedSeconds)}</span>
          </div>
          {estimatedRemaining !== null && estimatedRemaining > 0 && (
            <span>Est. remaining: ~{formatTime(estimatedRemaining)}</span>
          )}
        </div>
      )}

      {/* Stage steps indicator */}
      {stage !== 'error' && (
        <div className="flex items-center gap-1 mt-2">
          {(['connecting', 'downloading', 'parsing', 'ai_enhancing', 'complete'] as const).map((s, idx) => {
            const isActive = s === stage;
            const isPast = STAGE_CONFIG[s].progress < STAGE_CONFIG[stage].progress;
            const StageIcon = STAGE_CONFIG[s].icon;
            
            return (
              <div key={s} className="flex items-center">
                <div 
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs transition-colors ${
                    isPast || isActive
                      ? 'bg-primary text-primary-foreground' 
                      : 'bg-muted text-muted-foreground'
                  }`}
                >
                  {isPast ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <StageIcon className={`w-3.5 h-3.5 ${isActive ? 'animate-pulse' : ''}`} />
                  )}
                </div>
                {idx < 4 && (
                  <div 
                    className={`w-4 h-0.5 ${
                      isPast ? 'bg-primary' : 'bg-muted'
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

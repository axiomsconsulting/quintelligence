import { Sparkles, Play } from 'lucide-react';
import { useDemo } from './DemoContext';
import { cn } from '@/lib/utils';

export function DemoPlayButton() {
  const { isDemoActive, isPaused, pausedByUser, startDemo, resumeDemo, adminSettings, settingsLoaded } = useDemo();

  // Show heartbeat resume button when paused by user interaction
  if (isDemoActive && pausedByUser) {
    return (
      <button
        data-demo-play
        onClick={resumeDemo}
        className={cn(
          "fixed bottom-6 right-6 z-[100] flex items-center gap-2 px-5 py-3 rounded-full",
          "backdrop-blur-xl bg-primary/90 text-primary-foreground border border-primary-foreground/10",
          "shadow-lg hover:bg-primary hover:shadow-xl hover:scale-105",
          "transition-all duration-300 group"
        )}
      >
        <Play className="h-5 w-5 animate-pulse" />
        <span className="text-sm font-medium">Resume Tour</span>
        {/* Heartbeat ring */}
        <span className="absolute inset-0 rounded-full border-2 border-primary animate-[heartbeat_2s_ease-in-out_infinite] opacity-30" />
        <style>{`
          @keyframes heartbeat {
            0%, 100% { transform: scale(1); opacity: 0.3; }
            50% { transform: scale(1.08); opacity: 0.15; }
          }
        `}</style>
      </button>
    );
  }

  // Hidden if not loaded yet, admin disabled demo, or demo is active
  if (!settingsLoaded || !adminSettings.enabled || isDemoActive) return null;

  return (
    <button
      data-demo-play
      onClick={() => startDemo()}
      className="fixed bottom-6 right-6 z-[100] flex items-center gap-1.5 px-4 py-2.5 rounded-full
        backdrop-blur-xl bg-primary/90 text-primary-foreground border border-primary-foreground/10
        shadow-lg hover:bg-primary hover:shadow-xl hover:scale-105
        transition-all duration-300 animate-fade-in group"
    >
      <Sparkles className="h-4 w-4 group-hover:animate-spin" />
      <span className="text-sm font-medium">Demo</span>
      <span className="absolute inset-0 rounded-full border-2 border-primary animate-ping opacity-20" />
    </button>
  );
}

import { Sparkles } from 'lucide-react';
import { useDemo, loadDemoSettings } from './DemoContext';

export function DemoPlayButton() {
  const { isDemoActive, startDemo } = useDemo();
  const settings = loadDemoSettings();

  // Hidden if admin disabled demo
  if (!settings.enabled || isDemoActive) return null;

  return (
    <button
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

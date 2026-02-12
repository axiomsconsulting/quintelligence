import { useGuidedTour, TourMode } from '@/contexts/GuidedTourContext';
import { useRolePermissions } from '@/hooks/useRolePermissions';
import { Button } from '@/components/ui/button';
import { Zap, BookOpen, X, Sparkles, Shield, ShieldCheck, User } from 'lucide-react';

export function TourWelcomeDialog() {
  const { showWelcome, beginTour, dismissWelcome } = useGuidedTour();
  const { role, isAdmin, isSuperuser } = useRolePermissions();

  if (!showWelcome) return null;

  const getRoleLabel = () => {
    if (isAdmin) return 'Administrator';
    if (isSuperuser) return 'Superuser';
    return 'User';
  };

  const getRoleIcon = () => {
    if (isAdmin) return Shield;
    if (isSuperuser) return ShieldCheck;
    return User;
  };

  const getRoleDescription = () => {
    if (isAdmin)
      return 'You have full access to all features including Model Hub, User Management, and Branding.';
    if (isSuperuser)
      return 'You can view admin features like Model Hub and User Management, but cannot perform destructive actions.';
    return 'You have access to core features: Dashboard, Valuation, Comparables, Reports, and Documentation.';
  };

  const RoleIcon = getRoleIcon();

  return (
    <>
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[90]"
        onClick={dismissWelcome}
      />
      <div className="fixed inset-0 z-[95] flex items-center justify-center p-4 pointer-events-none">
        <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-border bg-card shadow-2xl animate-fade-in">
          {/* Close */}
          <div className="flex justify-end px-4 pt-4">
            <button
              onClick={dismissWelcome}
              className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Content */}
          <div className="px-6 pb-6 text-center">
            <div className="mx-auto mb-4 flex items-center justify-center h-14 w-14 rounded-2xl bg-primary/10">
              <Sparkles className="h-7 w-7 text-primary" />
            </div>
            <h2 className="text-2xl font-bold mb-2">Welcome!</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Let us show you around the platform.
            </p>

            {/* Role badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-muted text-sm font-medium mb-4">
              <RoleIcon className="h-4 w-4 text-primary" />
              <span>Signed in as <strong>{getRoleLabel()}</strong></span>
            </div>
            <p className="text-xs text-muted-foreground mb-6">
              {getRoleDescription()}
            </p>

            {/* Tour mode selection */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => beginTour('quick')}
                className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-border hover:border-primary hover:bg-primary/5 transition-all"
              >
                <Zap className="h-6 w-6 text-primary" />
                <span className="text-sm font-semibold">Quick Tour</span>
                <span className="text-xs text-muted-foreground">
                  ~1 min overview
                </span>
              </button>
              <button
                onClick={() => beginTour('detailed')}
                className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-border hover:border-primary hover:bg-primary/5 transition-all"
              >
                <BookOpen className="h-6 w-6 text-primary" />
                <span className="text-sm font-semibold">Detailed Tour</span>
                <span className="text-xs text-muted-foreground">
                  ~3 min deep dive
                </span>
              </button>
            </div>

            <button
              onClick={dismissWelcome}
              className="mt-4 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Skip for now
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

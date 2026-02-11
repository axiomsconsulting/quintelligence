import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useDashboardConfig } from "@/hooks/useDashboardConfig";
import { DashboardGrid } from "@/components/home/DashboardGrid";
import { OnboardingWizard } from "@/components/home/OnboardingWizard";
import { DashboardLayoutItem } from "@/lib/card-registry";
import { useAuth } from "@/contexts/AuthContext";

export default function Home() {
  const { user } = useAuth();
  const {
    layout,
    isLoading,
    onboardingCompleted,
    saveLayout,
    isSaving,
    completeOnboarding,
  } = useDashboardConfig();

  const handleLayoutChange = (newLayout: DashboardLayoutItem[]) => {
    saveLayout(newLayout);
  };

  const handleOnboardingComplete = (selectedLayout: DashboardLayoutItem[]) => {
    completeOnboarding(selectedLayout);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Home</h1>
        <p className="page-description">
          Your personalised dashboard — add, remove, and rearrange cards to suit your workflow
        </p>
      </header>

      {/* Onboarding wizard for new users */}
      {!onboardingCompleted && (
        <OnboardingWizard open={!onboardingCompleted} onComplete={handleOnboardingComplete} />
      )}

      <DashboardGrid
        layout={layout}
        onLayoutChange={handleLayoutChange}
        isSaving={isSaving}
      />
    </div>
  );
}

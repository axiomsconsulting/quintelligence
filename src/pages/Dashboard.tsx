import { Loader2 } from "lucide-react";
import { useDashboardConfig } from "@/hooks/useDashboardConfig";
import { DashboardGrid } from "@/components/home/DashboardGrid";
import { DashboardLayoutItem } from "@/lib/card-registry";

export default function Dashboard() {
  const {
    layout,
    isLoading,
    saveLayout,
    isSaving,
  } = useDashboardConfig("dashboard");

  const handleLayoutChange = (newLayout: DashboardLayoutItem[]) => {
    saveLayout(newLayout);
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
        <h1 className="page-title">Dashboard</h1>
        <p className="page-description">
          Overview of your bus valuation operations — customise this page with the cards you need
        </p>
      </header>

      <DashboardGrid
        layout={layout}
        onLayoutChange={handleLayoutChange}
        isSaving={isSaving}
        section="dashboard"
      />
    </div>
  );
}

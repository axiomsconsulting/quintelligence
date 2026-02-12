import { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { TopNavigation } from "./TopNavigation";
import { UserProfileDropdown } from "./UserProfileDropdown";
import { MobileMenuTrigger } from "./MobileMenuTrigger";
import { RouteProgressBar } from "./RouteProgressBar";
import { useLayout } from "@/contexts/LayoutContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { GuidedTourOverlay } from "@/components/tour/GuidedTourOverlay";
import { TourWelcomeDialog } from "@/components/tour/TourWelcomeDialog";

export function MainLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { layoutMode, setIsMobileMenuOpen } = useLayout();
  const isMobile = useIsMobile();
  const location = useLocation();

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname, setIsMobileMenuOpen]);

  // Force top nav on mobile
  const effectiveLayout = isMobile ? "topnav" : layoutMode;

  if (effectiveLayout === "topnav") {
    return (
      <div className="min-h-screen bg-background">
        <RouteProgressBar />
        <TopNavigation />
        <main className="min-h-screen pt-16">
          <div className="p-4 md:p-8">
            <Outlet />
          </div>
        </main>
        <GuidedTourOverlay />
        <TourWelcomeDialog />
      </div>
    );
  }

  // Sidebar layout (desktop only)
  return (
    <div className="min-h-screen bg-background">
      <RouteProgressBar />
      <AppSidebar 
        collapsed={sidebarCollapsed} 
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} 
      />
      
      {/* Top Header Bar */}
      <header 
        className={cn(
          "fixed top-0 right-0 h-16 bg-card/80 backdrop-blur-md border-b border-border z-40 flex items-center justify-end px-6 transition-all duration-300",
          sidebarCollapsed ? "left-16" : "left-64"
        )}
      >
        <UserProfileDropdown />
      </header>

      <main 
        className={cn(
          "min-h-screen pt-16 transition-all duration-300",
          sidebarCollapsed ? "ml-16" : "ml-64"
        )}
      >
        <div className="p-8">
          <Outlet />
        </div>
      </main>
      <GuidedTourOverlay />
      <TourWelcomeDialog />
    </div>
  );
}

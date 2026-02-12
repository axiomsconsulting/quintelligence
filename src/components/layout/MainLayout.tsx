import { useState, useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AppSidebar } from "./AppSidebar";
import { TopNavigation } from "./TopNavigation";
import { BottomNavigation } from "./BottomNavigation";
import { UserProfileDropdown } from "./UserProfileDropdown";
import { MobileMenuTrigger } from "./MobileMenuTrigger";
import { RouteProgressBar } from "./RouteProgressBar";
import { useLayout } from "@/contexts/LayoutContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { GuidedTourOverlay } from "@/components/tour/GuidedTourOverlay";
import { TourWelcomeDialog } from "@/components/tour/TourWelcomeDialog";
import { useBranding } from "@/contexts/BrandingContext";

export function MainLayout() {
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(false);
  const { layoutMode, setIsMobileMenuOpen } = useLayout();
  const isMobile = useIsMobile();
  const location = useLocation();
  const { branding } = useBranding();

  // Close mobile menu on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname, setIsMobileMenuOpen]);

  // Mobile always uses bottom nav
  const effectiveLayout = isMobile ? "bottomnav" : layoutMode;

  // Sidebar is expanded when hovered OR pinned
  const sidebarExpanded = sidebarHovered || sidebarPinned;

  if (effectiveLayout === "bottomnav") {
    return (
      <div className="min-h-screen bg-background">
        <RouteProgressBar />
        {/* Minimal top header for mobile */}
        <header className="fixed top-0 left-0 right-0 h-14 bg-card/95 backdrop-blur-md border-b border-border z-40 flex items-center justify-between px-4">
          <div className="flex items-center gap-2.5">
            {branding?.logo_url && (
              <img src={branding.logo_url} alt={branding.app_name || 'Logo'} className="h-7 w-auto object-contain" />
            )}
            <span className="text-sm font-semibold text-foreground">{branding?.app_name || 'BusValue'}</span>
          </div>
          <UserProfileDropdown />
        </header>
        <main className="min-h-screen pt-14 pb-20">
          <div className="p-4">
            <Outlet />
          </div>
        </main>
        <BottomNavigation />
        <GuidedTourOverlay />
        <TourWelcomeDialog />
      </div>
    );
  }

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
  // When pinned: main pane shifts. When just hovered: sidebar overlays.
  return (
    <div className="min-h-screen bg-background">
      <RouteProgressBar />
      <div
        onMouseEnter={() => !sidebarPinned && setSidebarHovered(true)}
        onMouseLeave={() => !sidebarPinned && setSidebarHovered(false)}
      >
        <AppSidebar
          collapsed={!sidebarExpanded}
          pinned={sidebarPinned}
          onToggle={() => {
            if (sidebarPinned) {
              setSidebarPinned(false);
              setSidebarHovered(false);
            } else {
              setSidebarHovered(!sidebarHovered);
            }
          }}
          onPinToggle={() => {
            setSidebarPinned(!sidebarPinned);
            if (!sidebarPinned) {
              setSidebarHovered(false); // pinning takes over
            }
          }}
        />
      </div>

      {/* Top Header Bar - only shifts when pinned */}
      <header
        className={cn(
          "fixed top-0 right-0 h-16 bg-card/80 backdrop-blur-md border-b border-border z-40 flex items-center justify-end px-6 transition-all duration-300",
          sidebarPinned ? "left-64" : "left-16"
        )}
      >
        <UserProfileDropdown />
      </header>

      {/* Main content - only shifts when pinned */}
      <main
        className={cn(
          "min-h-screen pt-16 transition-all duration-300",
          sidebarPinned ? "ml-64" : "ml-16"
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
import { NavLink, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, 
  Settings, 
  Bus,
  Brain,
  ListPlus,
  Database,
  FileText,
  Layers,
  Menu,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useBranding } from "@/contexts/BrandingContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { useLayout } from "@/contexts/LayoutContext";
import { UserProfileDropdown } from "./UserProfileDropdown";

interface NavItem {
  titleKey: string;
  fallback: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { titleKey: "nav.home", fallback: "Home", url: "/", icon: LayoutDashboard },
  { titleKey: "nav.dashboard", fallback: "Fleet", url: "/dashboard", icon: Bus },
  { titleKey: "nav.valuation", fallback: "Value", url: "/valuation", icon: ListPlus },
  { titleKey: "nav.comparables", fallback: "Comps", url: "/comparables", icon: Database },
  { titleKey: "nav.docs", fallback: "Docs", url: "/documentation", icon: FileText },
  { titleKey: "nav.reports", fallback: "Reports", url: "/reports", icon: Layers },
  { titleKey: "nav.model", fallback: "Model", url: "/model-hub", icon: Brain, adminOnly: true },
  { titleKey: "nav.settings", fallback: "Settings", url: "/settings", icon: Settings },
];

export function TopNavigation() {
  const location = useLocation();
  const { isAdmin } = useAuth();
  const { branding } = useBranding();
  const { t } = useTranslation();
  const { isMobileMenuOpen, setIsMobileMenuOpen } = useLayout();

  const visibleNavItems = navItems.filter(item => !item.adminOnly || isAdmin);

  const isActive = (item: NavItem) => {
    return location.pathname === item.url || 
      (item.url === '/documentation' && (location.pathname === '/reason-codes' || location.pathname === '/api-docs')) ||
      (item.url === '/model-hub' && (location.pathname === '/model-training' || location.pathname === '/ml-dashboard' || location.pathname === '/import'));
  };

  return (
    <>
      {/* Top Navigation Bar */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-card/95 backdrop-blur-md border-b border-border z-50">
        <div className="h-full px-4 md:px-6 flex items-center justify-between">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            {branding?.logo_url ? (
              <img 
                src={branding.logo_url} 
                alt="Logo" 
                className="w-8 h-8 object-contain rounded-lg"
              />
            ) : (
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary text-primary-foreground">
                <Bus className="w-5 h-5" />
              </div>
            )}
            <span className="text-sm font-semibold text-foreground hidden sm:block">
              {branding?.app_name || 'BusValue'}
            </span>
          </div>

          {/* Desktop Navigation - compact with responsive labels */}
          <nav className="hidden md:flex items-center gap-0.5">
            {visibleNavItems.map((item) => (
              <NavLink
                key={item.fallback}
                to={item.url}
                className={cn(
                  "flex items-center gap-1.5 px-2 lg:px-3 py-2 rounded-lg text-sm font-medium transition-all duration-150",
                  "text-muted-foreground hover:bg-accent hover:text-foreground",
                  isActive(item) && "bg-primary/10 text-primary"
                )}
                title={t(item.titleKey, item.fallback)}
              >
                <item.icon className="w-4 h-4 flex-shrink-0" />
                <span className="hidden lg:inline">{t(item.titleKey, item.fallback)}</span>
              </NavLink>
            ))}
          </nav>

          {/* Right Section */}
          <div className="flex items-center gap-3">
            <div className="hidden md:block">
              <UserProfileDropdown />
            </div>
            
            {/* Mobile Menu Toggle */}
            <button
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-accent transition-colors"
              aria-label="Toggle menu"
            >
              {isMobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Menu Drawer */}
      <div
        className={cn(
          "fixed top-16 right-0 bottom-0 w-72 bg-card border-l border-border z-40 transform transition-transform duration-300 md:hidden",
          isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        <nav className="p-4 space-y-1">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.fallback}
              to={item.url}
              onClick={() => setIsMobileMenuOpen(false)}
              className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-150",
                "text-muted-foreground hover:bg-accent hover:text-foreground",
                isActive(item) && "bg-primary/10 text-primary"
              )}
            >
              <item.icon className="w-5 h-5" />
              <span>{t(item.titleKey, item.fallback)}</span>
            </NavLink>
          ))}
        </nav>

        {/* Mobile User Profile */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-border">
          <UserProfileDropdown />
        </div>
      </div>
    </>
  );
}

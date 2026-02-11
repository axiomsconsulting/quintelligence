import { NavLink, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, 
  Settings, 
  ChevronLeft,
  ChevronRight,
  Bus,
  Brain,
  ListPlus,
  Database,
  FileText,
  Layers
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useBranding } from "@/contexts/BrandingContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { useRolePermissions } from "@/hooks/useRolePermissions";


interface NavItem {
  titleKey: string;
  fallback: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
  separator?: boolean;
}

// Reorganized navigation:
// - Dashboard, Valuation, Comparables (Core)
// - Documentation (Reason Codes + API merged conceptually, but separate links in docs section)
// - Model Hub (Training + Analytics + Import merged for admins)
// - Settings (includes User Management as tab)
const navItems: NavItem[] = [
  // Core Features
  { titleKey: "nav.home", fallback: "Home", url: "/", icon: LayoutDashboard },
  { titleKey: "nav.dashboard", fallback: "Fleet Dashboard", url: "/dashboard", icon: Bus },
  { titleKey: "nav.valuation", fallback: "Valuation", url: "/valuation", icon: ListPlus },
  { titleKey: "nav.comparables", fallback: "Comparables", url: "/comparables", icon: Database },
  
  // Documentation
  { titleKey: "nav.docs", fallback: "Documentation", url: "/documentation", icon: FileText, separator: true },
  
  // Reports
  { titleKey: "nav.reports", fallback: "Reports", url: "/reports", icon: Layers },
  
  // Model Hub (Admin + Superuser)
  { titleKey: "nav.model", fallback: "Model Hub", url: "/model-hub", icon: Brain, adminOnly: true, separator: true },
  
  // Settings
  { titleKey: "nav.settings", fallback: "Settings", url: "/settings", icon: Settings, separator: true },
];

interface AppSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function AppSidebar({ collapsed, onToggle }: AppSidebarProps) {
  const location = useLocation();
  const { isAdmin } = useAuth();
  const { branding } = useBranding();
  const { t } = useTranslation();
  const { canViewAdminFeatures } = useRolePermissions();

  // Show admin items for both admins and superusers
  const visibleNavItems = navItems.filter(item => !item.adminOnly || canViewAdminFeatures);

  return (
    <aside 
      className={cn(
        "fixed left-0 top-0 h-screen flex flex-col transition-all duration-300 z-50",
        "bg-[hsl(var(--sidebar-background))] border-r border-[hsl(var(--sidebar-border))]",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Logo & Branding */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-[hsl(var(--sidebar-border))]">
        {branding?.logo_url ? (
          <img 
            src={branding.logo_url} 
            alt="Logo" 
            className="w-8 h-8 object-contain rounded-lg"
          />
        ) : (
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[hsl(var(--sidebar-primary))] text-[hsl(var(--sidebar-primary-foreground))]">
            <Bus className="w-5 h-5" />
          </div>
        )}
        {!collapsed && (
          <div className="flex flex-col animate-fade-in min-w-0">
            <span className="text-sm font-semibold text-[hsl(var(--sidebar-foreground))] truncate">
              {branding?.app_name || 'BusValue'}
            </span>
            {branding?.client_name && (
              <span className="text-[10px] text-[hsl(var(--sidebar-muted))] truncate">
                {t('auth.licensedTo', 'Licensed to')} {branding.client_name}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {visibleNavItems.map((item, index) => {
          const isActive = location.pathname === item.url || 
            (item.url === '/documentation' && (location.pathname === '/reason-codes' || location.pathname === '/api-docs')) ||
            (item.url === '/model-hub' && (location.pathname === '/model-training' || location.pathname === '/ml-dashboard' || location.pathname === '/import'));
          return (
            <div key={item.fallback}>
              {item.separator && index > 0 && !collapsed && (
                <div className="h-px bg-[hsl(var(--sidebar-border))] my-2" />
              )}
              <NavLink
                to={item.url}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150",
                  "text-[hsl(var(--sidebar-foreground))]/70 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-foreground))]",
                  isActive && "bg-[hsl(var(--sidebar-primary))]/10 text-[hsl(var(--sidebar-primary))] font-medium"
                )}
                title={collapsed ? t(item.titleKey, item.fallback) : undefined}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {!collapsed && (
                  <span className="animate-fade-in truncate">{t(item.titleKey, item.fallback)}</span>
                )}
              </NavLink>
            </div>
          );
        })}
      </nav>

      {/* Collapse Toggle */}
      <div className="p-3 border-t border-[hsl(var(--sidebar-border))]">
        <button
          onClick={onToggle}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-lg w-full transition-all duration-150",
            "text-[hsl(var(--sidebar-foreground))]/70 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-foreground))]",
            collapsed && "justify-center"
          )}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="w-5 h-5" />
          ) : (
            <>
              <ChevronLeft className="w-5 h-5" />
              <span className="animate-fade-in">{t('common.collapse', 'Collapse')}</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

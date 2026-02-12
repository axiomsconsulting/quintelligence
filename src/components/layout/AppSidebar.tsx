import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { 
  ChevronLeft,
  ChevronRight,
  Bus,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useBranding } from "@/contexts/BrandingContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { useLayout } from "@/contexts/LayoutContext";
import { useRolePermissions } from "@/hooks/useRolePermissions";
import { navItemsConfig } from "@/lib/nav-config";
import { useState } from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface AppSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function AppSidebar({ collapsed, onToggle }: AppSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { branding } = useBranding();
  const { t } = useTranslation();
  const { canViewAdminFeatures } = useRolePermissions();
  const { enableSubMenus } = useLayout();
  const [openMenus, setOpenMenus] = useState<Set<string>>(new Set());

  const visibleNavItems = navItemsConfig.filter(item => !item.adminOnly || canViewAdminFeatures);

  const isActive = (item: typeof navItemsConfig[0]) => {
    return location.pathname === item.url || 
      (item.url === '/documentation' && (location.pathname === '/reason-codes' || location.pathname === '/api-docs')) ||
      (item.url === '/model-hub' && (location.pathname === '/model-training' || location.pathname === '/ml-dashboard' || location.pathname === '/import'));
  };

  const toggleMenu = (id: string) => {
    setOpenMenus(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubItemClick = (item: typeof navItemsConfig[0], tabValue: string) => {
    navigate(`${item.url}?tab=${tabValue}`);
  };

  const visibleSubItems = (item: typeof navItemsConfig[0]) => {
    return item.subItems?.filter(sub => !sub.adminOnly || canViewAdminFeatures) || [];
  };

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
          const active = isActive(item);
          const hasSubItems = enableSubMenus && !collapsed && visibleSubItems(item).length > 0;
          const isOpen = openMenus.has(item.fallback) || (active && hasSubItems);

          return (
            <div key={item.fallback}>
              {item.separator && index > 0 && !collapsed && (
                <div className="h-px bg-[hsl(var(--sidebar-border))] my-2" />
              )}

              {hasSubItems ? (
                <Collapsible open={isOpen} onOpenChange={() => toggleMenu(item.fallback)}>
                  <CollapsibleTrigger asChild>
                    <button
                      className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150 w-full text-left",
                        "text-[hsl(var(--sidebar-foreground))]/70 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-foreground))]",
                        active && "bg-[hsl(var(--sidebar-primary))]/10 text-[hsl(var(--sidebar-primary))] font-medium"
                      )}
                    >
                      <item.icon className="w-5 h-5 flex-shrink-0" />
                      <span className="animate-fade-in truncate flex-1">{t(item.titleKey, item.fallback)}</span>
                      <ChevronDown className={cn("w-4 h-4 transition-transform", isOpen && "rotate-180")} />
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pl-5 mt-0.5 space-y-0.5">
                    {/* Main page link */}
                    <NavLink
                      to={item.url}
                      className={cn(
                        "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-150",
                        "text-[hsl(var(--sidebar-foreground))]/60 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-foreground))]",
                        active && !location.search && "text-[hsl(var(--sidebar-primary))] font-medium"
                      )}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-current opacity-40" />
                      <span>Overview</span>
                    </NavLink>
                    {visibleSubItems(item).map(sub => (
                      <button
                        key={sub.tabValue}
                        onClick={() => handleSubItemClick(item, sub.tabValue)}
                        className={cn(
                          "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-150 w-full text-left",
                          "text-[hsl(var(--sidebar-foreground))]/60 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-foreground))]",
                          location.pathname === item.url && location.search === `?tab=${sub.tabValue}` && "text-[hsl(var(--sidebar-primary))] font-medium"
                        )}
                      >
                        <sub.icon className="w-3.5 h-3.5 flex-shrink-0" />
                        <span>{sub.label}</span>
                      </button>
                    ))}
                  </CollapsibleContent>
                </Collapsible>
              ) : (
                <NavLink
                  to={item.url}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150",
                    "text-[hsl(var(--sidebar-foreground))]/70 hover:bg-[hsl(var(--sidebar-accent))] hover:text-[hsl(var(--sidebar-foreground))]",
                    active && "bg-[hsl(var(--sidebar-primary))]/10 text-[hsl(var(--sidebar-primary))] font-medium"
                  )}
                  title={collapsed ? t(item.titleKey, item.fallback) : undefined}
                >
                  <item.icon className="w-5 h-5 flex-shrink-0" />
                  {!collapsed && (
                    <span className="animate-fade-in truncate">{t(item.titleKey, item.fallback)}</span>
                  )}
                </NavLink>
              )}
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

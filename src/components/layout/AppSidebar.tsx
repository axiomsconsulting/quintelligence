import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { 
  ChevronLeft,
  ChevronRight,
  Bus,
  ChevronDown,
  Pin,
  PinOff,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useBranding } from "@/contexts/BrandingContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { useLayout } from "@/contexts/LayoutContext";
import { useRolePermissions } from "@/hooks/useRolePermissions";
import { navItemsConfig, groupSubItems } from "@/lib/nav-config";
import { useState } from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface AppSidebarProps {
  collapsed: boolean;
  pinned: boolean;
  onToggle: () => void;
  onPinToggle: () => void;
}

export function AppSidebar({ collapsed, pinned, onToggle, onPinToggle }: AppSidebarProps) {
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

  const handleSubItemClick = (item: typeof navItemsConfig[0], sub: { tabValue: string; subTab?: string }) => {
    const params = new URLSearchParams();
    params.set('tab', sub.tabValue);
    if (sub.subTab) params.set('subtab', sub.subTab);
    navigate(`${item.url}?${params.toString()}`);
  };

  const visibleSubItems = (item: typeof navItemsConfig[0]) => {
    return item.subItems?.filter(sub => !sub.adminOnly || canViewAdminFeatures) || [];
  };

  return (
    <aside 
      className={cn(
        "fixed left-0 top-0 h-screen flex flex-col transition-all duration-300 z-50",
        "backdrop-blur-xl border-r border-primary/10",
        // Transparent background with primary accent tint
        "bg-primary/5 dark:bg-primary/10",
        collapsed ? "w-16" : "w-64",
        // Shadow when expanded & not pinned (overlay mode)
        !collapsed && !pinned && "shadow-[4px_0_24px_hsl(var(--primary)/0.08)]"
      )}
    >
      {/* Logo & Branding */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-primary/10">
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
        {!collapsed && (
          <div className="flex flex-col animate-fade-in min-w-0 flex-1">
            <span className="text-sm font-semibold text-foreground truncate">
              {branding?.app_name || 'BusValue'}
            </span>
            {branding?.client_name && (
              <span className="text-[10px] text-muted-foreground truncate">
                {t('auth.licensedTo', 'Licensed to')} {branding.client_name}
              </span>
            )}
          </div>
        )}
        {/* Pin button - visible only when expanded */}
        {!collapsed && (
          <button
            onClick={onPinToggle}
            className={cn(
              "p-1.5 rounded-md transition-colors flex-shrink-0",
              pinned 
                ? "text-primary bg-primary/10 hover:bg-primary/20" 
                : "text-muted-foreground hover:text-foreground hover:bg-accent"
            )}
            title={pinned ? "Unpin sidebar" : "Pin sidebar open"}
          >
            {pinned ? <Pin className="w-4 h-4" /> : <PinOff className="w-4 h-4" />}
          </button>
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
                <div className="h-px bg-primary/10 my-2" />
              )}

              {hasSubItems ? (
                <Collapsible open={isOpen} onOpenChange={() => toggleMenu(item.fallback)}>
                  <CollapsibleTrigger asChild>
                    <button
                      className={cn(
                        "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150 w-full text-left",
                        "text-foreground/70 hover:bg-primary/10 hover:text-foreground",
                        active && "bg-primary/15 text-primary font-medium"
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
                        "text-foreground/60 hover:bg-primary/10 hover:text-foreground",
                        active && !location.search && "text-primary font-medium"
                      )}
                    >
                      <div className="w-1.5 h-1.5 rounded-full bg-current opacity-40" />
                      <span>Overview</span>
                    </NavLink>
                    {groupSubItems(visibleSubItems(item)).map(group => {
                      const hasChildren = group.children.length > 0;
                      return (
                        <div key={group.parent.tabValue + (group.parent.subTab || '')}>
                          <button
                            onClick={() => handleSubItemClick(item, group.parent)}
                            className={cn(
                              "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-all duration-150 w-full text-left",
                              "text-foreground/60 hover:bg-primary/10 hover:text-foreground",
                              location.pathname === item.url && location.search.includes(`tab=${group.parent.tabValue}`) && (!group.parent.subTab || location.search.includes(`subtab=${group.parent.subTab}`)) && "text-primary font-medium",
                              hasChildren && "font-medium text-foreground/70"
                            )}
                          >
                            <group.parent.icon className="w-3.5 h-3.5 flex-shrink-0" />
                            <span>{t(group.parent.labelKey || '', group.parent.label)}</span>
                          </button>
                          {hasChildren && (
                            <div className="pl-4 space-y-0.5">
                              {group.children.map(child => (
                                <button
                                  key={`${child.tabValue}-${child.subTab}`}
                                  onClick={() => handleSubItemClick(item, child)}
                                  className={cn(
                                    "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all duration-150 w-full text-left",
                                    "text-foreground/50 hover:bg-primary/10 hover:text-foreground",
                                    location.pathname === item.url && location.search.includes(`tab=${child.tabValue}`) && location.search.includes(`subtab=${child.subTab}`) && "text-primary font-medium"
                                  )}
                                >
                                  <child.icon className="w-3 h-3 flex-shrink-0" />
                                  <span>{t(child.labelKey || '', child.label)}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </CollapsibleContent>
                </Collapsible>
              ) : (
                <NavLink
                  to={item.url}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150",
                    "text-foreground/70 hover:bg-primary/10 hover:text-foreground",
                    active && "bg-primary/15 text-primary font-medium"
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
      <div className="p-3 border-t border-primary/10">
        <button
          onClick={onToggle}
          className={cn(
            "flex items-center gap-3 px-3 py-2.5 rounded-lg w-full transition-all duration-150",
            "text-foreground/70 hover:bg-primary/10 hover:text-foreground",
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
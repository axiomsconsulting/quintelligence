import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/contexts/TranslationContext";
import { useLayout } from "@/contexts/LayoutContext";
import { useRolePermissions } from "@/hooks/useRolePermissions";
import { navItemsConfig, groupSubItems } from "@/lib/nav-config";
import { useState, useRef, useEffect } from "react";

export function BottomNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { enableSubMenus } = useLayout();
  const { canViewAdminFeatures } = useRolePermissions();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  const visibleNavItems = navItemsConfig.filter(item => !item.adminOnly || canViewAdminFeatures);

  const isActive = (item: typeof navItemsConfig[0]) => {
    return location.pathname === item.url ||
      (item.url === '/documentation' && (location.pathname === '/reason-codes' || location.pathname === '/api-docs')) ||
      (item.url === '/model-hub' && (location.pathname === '/model-training' || location.pathname === '/ml-dashboard' || location.pathname === '/import'));
  };

  const visibleSubItems = (item: typeof navItemsConfig[0]) => {
    return item.subItems?.filter(sub => !sub.adminOnly || canViewAdminFeatures) || [];
  };

  const handleSubItemClick = (item: typeof navItemsConfig[0], sub: { tabValue: string; subTab?: string }) => {
    const params = new URLSearchParams();
    params.set('tab', sub.tabValue);
    if (sub.subTab) params.set('subtab', sub.subTab);
    navigate(`${item.url}?${params.toString()}`);
    setOpenDropdown(null);
  };

  // Close dropdown on route change
  useEffect(() => {
    setOpenDropdown(null);
  }, [location.pathname, location.search]);

  // Close on outside click
  useEffect(() => {
    if (!openDropdown) return;
    const handler = () => setOpenDropdown(null);
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [openDropdown]);

  return (
    <>
      {/* Upward sub-menu popup */}
      {openDropdown && (() => {
        const item = visibleNavItems.find(i => i.fallback === openDropdown);
        if (!item || !enableSubMenus) return null;
        const subs = visibleSubItems(item);
        if (subs.length === 0) return null;
        const idx = visibleNavItems.indexOf(item);
        const totalItems = visibleNavItems.length;
        // Position relative to index
        const leftPercent = ((idx + 0.5) / totalItems) * 100;
        return (
          <div
            className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom)+0.5rem)] z-50 animate-fade-in"
            style={{ left: `${leftPercent}%`, transform: 'translateX(-50%)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-card border border-border rounded-lg shadow-lg py-1.5 min-w-[160px] max-h-[60vh] overflow-y-auto">
              {groupSubItems(subs).map((group, gi) => (
                <div key={group.parent.tabValue + (group.parent.subTab || '')}>
                  {gi > 0 && <div className="h-px bg-border mx-2 my-1" />}
                  <button
                    onClick={() => handleSubItemClick(item, group.parent)}
                    className={cn(
                      "flex items-center gap-2.5 px-3 py-2 text-sm w-full text-left transition-colors",
                      "text-foreground hover:bg-accent",
                      group.children.length > 0 && "font-medium",
                      location.pathname === item.url && location.search.includes(`tab=${group.parent.tabValue}`) && (!group.parent.subTab || location.search.includes(`subtab=${group.parent.subTab}`)) && "text-primary"
                    )}
                  >
                    <group.parent.icon className="w-3.5 h-3.5" />
                    {t(group.parent.labelKey || '', group.parent.label)}
                  </button>
                  {group.children.map(child => (
                    <button
                      key={`${child.tabValue}-${child.subTab}`}
                      onClick={() => handleSubItemClick(item, child)}
                      className={cn(
                        "flex items-center gap-2 pl-8 pr-3 py-1.5 text-xs w-full text-left transition-colors",
                        "text-muted-foreground hover:bg-accent hover:text-foreground",
                        location.pathname === item.url && location.search.includes(`tab=${child.tabValue}`) && location.search.includes(`subtab=${child.subTab}`) && "text-primary font-medium"
                      )}
                    >
                      <child.icon className="w-3 h-3" />
                      {t(child.labelKey || '', child.label)}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Bottom bar */}
      <nav className="fixed bottom-0 left-0 right-0 z-50 bg-card/95 backdrop-blur-md border-t border-border pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-around h-16 px-1">
          {visibleNavItems.map((item) => {
            const active = isActive(item);
            const hasSubItems = enableSubMenus && visibleSubItems(item).length > 0;
            const isOpen = openDropdown === item.fallback;

            return (
              <div key={item.fallback} className="relative flex-1 flex justify-center">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    if (hasSubItems && active) {
                      setOpenDropdown(isOpen ? null : item.fallback);
                    } else {
                      setOpenDropdown(null);
                      navigate(item.url);
                    }
                  }}
                  onDoubleClick={() => {
                    if (hasSubItems) {
                      setOpenDropdown(isOpen ? null : item.fallback);
                    }
                  }}
                  className={cn(
                    "flex flex-col items-center gap-0.5 py-1 px-2 rounded-lg transition-colors min-w-[48px]",
                    active ? "text-primary" : "text-muted-foreground"
                  )}
                >
                  <item.icon className={cn("w-6 h-6", active && "drop-shadow-sm")} />
                  <span className="text-[10px] font-medium leading-tight truncate max-w-[56px]">
                    {t(item.titleKey, item.fallback)}
                  </span>
                  {hasSubItems && active && (
                    <ChevronDown className={cn("w-2.5 h-2.5 -mt-0.5 transition-transform rotate-180", isOpen && "rotate-0")} />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </nav>
    </>
  );
}
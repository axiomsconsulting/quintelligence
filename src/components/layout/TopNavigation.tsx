import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { 
  Bus,
  Menu,
  X,
  ChevronDown,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useBranding } from "@/contexts/BrandingContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { useLayout } from "@/contexts/LayoutContext";
import { useRolePermissions } from "@/hooks/useRolePermissions";
import { UserProfileDropdown } from "./UserProfileDropdown";
import { navItemsConfig, groupSubItems } from "@/lib/nav-config";
import { useState, useRef, useEffect } from "react";

export function TopNavigation() {
  const location = useLocation();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();
  const { branding } = useBranding();
  const { t } = useTranslation();
  const { isMobileMenuOpen, setIsMobileMenuOpen, enableSubMenus } = useLayout();
  const { canViewAdminFeatures } = useRolePermissions();
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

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
    setIsMobileMenuOpen(false);
  };

  const handleMouseEnter = (id: string) => {
    if (dropdownTimeoutRef.current) clearTimeout(dropdownTimeoutRef.current);
    setOpenDropdown(id);
  };

  const handleMouseLeave = () => {
    dropdownTimeoutRef.current = setTimeout(() => setOpenDropdown(null), 150);
  };

  // Close dropdown on route change
  useEffect(() => {
    setOpenDropdown(null);
  }, [location.pathname, location.search]);

  return (
    <>
      {/* Top Navigation Bar */}
      <header className="fixed top-0 left-0 right-0 h-16 bg-card/95 backdrop-blur-md border-b border-border z-50">
        <div className="h-full px-4 md:px-6 flex items-center justify-between">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            {branding?.logo_url ? (
              <img src={branding.logo_url} alt="Logo" className="w-8 h-8 object-contain rounded-lg" />
            ) : (
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-primary text-primary-foreground">
                <Bus className="w-5 h-5" />
              </div>
            )}
            <span className="text-sm font-semibold text-foreground hidden sm:block">
              {branding?.app_name || 'BusValue'}
            </span>
          </div>

          {/* Desktop Navigation - Always show labels on large screens */}
          <nav className="hidden md:flex items-center gap-0.5">
            {visibleNavItems.map((item) => {
              const hasSubItems = enableSubMenus && visibleSubItems(item).length > 0;
              const active = isActive(item);
              const isHovered = openDropdown === item.fallback;

              return (
                <div
                  key={item.fallback}
                  className="relative"
                  onMouseEnter={() => handleMouseEnter(item.fallback)}
                  onMouseLeave={handleMouseLeave}
                >
                  <NavLink
                    to={item.url}
                    className={cn(
                      "flex items-center gap-1.5 px-2.5 py-2 rounded-full text-sm font-medium transition-all duration-200 whitespace-nowrap",
                      "text-muted-foreground hover:bg-accent hover:text-foreground",
                      active && "bg-primary/10 text-primary",
                      isHovered && "bg-accent text-foreground"
                    )}
                    title={t(item.titleKey, item.fallback)}
                  >
                    <item.icon className="w-4 h-4 flex-shrink-0" />
                    <span
                      className={cn(
                        "overflow-hidden transition-all duration-200",
                        "hidden lg:inline max-w-[120px] opacity-100 ml-0.5",
                        !isHovered && "md:hidden lg:inline"
                      )}
                    >
                      {t(item.titleKey, item.fallback)}
                    </span>
                    {/* Show on hover for md-only screens */}
                    <span
                      className={cn(
                        "overflow-hidden transition-all duration-200 lg:hidden",
                        isHovered ? "max-w-[120px] opacity-100 ml-0.5" : "max-w-0 opacity-0"
                      )}
                    >
                      {t(item.titleKey, item.fallback)}
                    </span>
                    {hasSubItems && (isHovered || active) && <ChevronDown className="w-3 h-3" />}
                  </NavLink>

                  {/* Grouped Dropdown */}
                  {hasSubItems && isHovered && (
                    <div className="absolute top-full left-0 mt-1 w-52 rounded-lg border border-border bg-card shadow-lg py-1.5 animate-fade-in z-50">
                      {groupSubItems(visibleSubItems(item)).map((group, gi) => (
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
                  )}
                </div>
              );
            })}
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
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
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
          "fixed top-16 right-0 bottom-0 w-72 bg-card border-l border-border z-40 transform transition-transform duration-300 md:hidden overflow-y-auto",
          isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        <nav className="p-4 space-y-1">
          {visibleNavItems.map((item) => {
            const hasSubItems = enableSubMenus && visibleSubItems(item).length > 0;
            const active = isActive(item);

            return (
              <div key={item.fallback}>
                <div className="flex items-center">
                  <NavLink
                    to={item.url}
                    onClick={() => !hasSubItems && setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-150 flex-1",
                      "text-muted-foreground hover:bg-accent hover:text-foreground",
                      active && "bg-primary/10 text-primary"
                    )}
                  >
                    <item.icon className="w-5 h-5" />
                    <span className="flex-1">{t(item.titleKey, item.fallback)}</span>
                  </NavLink>
                  {hasSubItems && (
                    <button
                      onClick={() => setOpenDropdown(openDropdown === item.fallback ? null : item.fallback)}
                      className="p-3 rounded-lg hover:bg-accent transition-colors"
                    >
                      <ChevronDown className={cn("w-4 h-4 transition-transform", (active || openDropdown === item.fallback) && "rotate-180")} />
                    </button>
                  )}
                </div>

                {/* Mobile sub-items - grouped */}
                {hasSubItems && (active || openDropdown === item.fallback) && (
                  <div className="pl-8 mt-0.5 space-y-0.5">
                    {groupSubItems(visibleSubItems(item)).map((group, gi) => (
                      <div key={group.parent.tabValue + (group.parent.subTab || '')}>
                        {gi > 0 && <div className="h-px bg-border mx-2 my-1" />}
                        <button
                          onClick={() => handleSubItemClick(item, group.parent)}
                          className={cn(
                            "flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm w-full text-left transition-colors",
                            "text-foreground hover:bg-accent",
                            group.children.length > 0 && "font-medium",
                            location.search.includes(`tab=${group.parent.tabValue}`) && (!group.parent.subTab || location.search.includes(`subtab=${group.parent.subTab}`)) && "text-primary"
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
                              "flex items-center gap-2 pl-8 pr-3 py-1.5 rounded-lg text-xs w-full text-left transition-colors",
                              "text-muted-foreground hover:bg-accent hover:text-foreground",
                              location.search.includes(`tab=${child.tabValue}`) && location.search.includes(`subtab=${child.subTab}`) && "text-primary font-medium"
                            )}
                          >
                            <child.icon className="w-3 h-3" />
                            {t(child.labelKey || '', child.label)}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Mobile User Profile */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t border-border">
          <UserProfileDropdown />
        </div>
      </div>
    </>
  );
}

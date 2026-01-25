import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { 
  LayoutDashboard, 
  Upload, 
  Settings, 
  ChevronLeft,
  ChevronRight,
  Bus,
  Brain,
  LogOut,
  Users,
  ListPlus,
  BarChart3,
  Code,
  BookOpen,
  LineChart,
  Database,
  Globe
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useBranding } from "@/contexts/BrandingContext";
import { useTranslation } from "@/contexts/TranslationContext";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface NavItem {
  titleKey: string;
  fallback: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { titleKey: "nav.dashboard", fallback: "Dashboard", url: "/", icon: LayoutDashboard },
  { titleKey: "nav.listBus", fallback: "List My Bus", url: "/list-my-bus", icon: ListPlus },
  { titleKey: "nav.scenarios", fallback: "Scenario Analysis", url: "/scenario-analysis", icon: LineChart },
  { titleKey: "nav.comparables", fallback: "Comparables", url: "/comparables", icon: Database },
  { titleKey: "nav.import", fallback: "Import Data", url: "/import", icon: Upload },
  { titleKey: "nav.reasonCodes", fallback: "Reason Codes", url: "/reason-codes", icon: BookOpen },
  { titleKey: "nav.api", fallback: "API Docs", url: "/api-docs", icon: Code },
  { titleKey: "nav.training", fallback: "Model Training", url: "/model-training", icon: Brain, adminOnly: true },
  { titleKey: "nav.ml", fallback: "ML Dashboard", url: "/ml-dashboard", icon: BarChart3, adminOnly: true },
  { titleKey: "nav.users", fallback: "User Management", url: "/user-management", icon: Users, adminOnly: true },
  { titleKey: "nav.settings", fallback: "Settings", url: "/settings", icon: Settings },
];

interface AppSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function AppSidebar({ collapsed, onToggle }: AppSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, isAdmin, user } = useAuth();
  const { branding } = useBranding();
  const { t, language, setLanguage, availableLanguages } = useTranslation();
  const { toast } = useToast();

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: t('auth.signedOut', 'Signed out'),
      description: t('auth.signedOutDescription', 'You have been signed out successfully.'),
    });
    navigate('/auth');
  };

  const visibleNavItems = navItems.filter(item => !item.adminOnly || isAdmin);

  return (
    <aside 
      className={cn(
        "fixed left-0 top-0 h-screen bg-sidebar border-r border-sidebar-border flex flex-col transition-all duration-300 z-50",
        collapsed ? "w-16" : "w-64"
      )}
    >
      {/* Logo & Branding */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-sidebar-border">
        {branding?.logo_url ? (
          <img 
            src={branding.logo_url} 
            alt="Logo" 
            className="w-8 h-8 object-contain rounded-lg"
          />
        ) : (
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <Bus className="w-5 h-5" />
          </div>
        )}
        {!collapsed && (
          <div className="flex flex-col animate-fade-in min-w-0">
            <span className="text-sm font-semibold text-sidebar-foreground truncate">
              {branding?.app_name || 'BusValue'}
            </span>
            {branding?.client_name && (
              <span className="text-[10px] text-sidebar-muted truncate">
                {t('auth.licensedTo', 'Licensed to')} {branding.client_name}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {visibleNavItems.map((item) => {
          const isActive = location.pathname === item.url;
          return (
            <NavLink
              key={item.fallback}
              to={item.url}
              className={cn(
                "nav-item",
                isActive && "active"
              )}
              title={collapsed ? t(item.titleKey, item.fallback) : undefined}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && (
                <span className="animate-fade-in truncate">{t(item.titleKey, item.fallback)}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Language Switcher */}
      {!collapsed && availableLanguages.length > 1 && (
        <div className="px-3 pb-2">
          <Select value={language} onValueChange={setLanguage}>
            <SelectTrigger className="w-full h-8 text-xs bg-sidebar-accent border-sidebar-border">
              <Globe className="h-3 w-3 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {availableLanguages.map(lang => (
                <SelectItem key={lang.code} value={lang.code} className="text-xs">
                  {lang.nativeName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* User & Logout */}
      <div className="p-3 border-t border-sidebar-border space-y-1">
        {user && !collapsed && (
          <div className="px-3 py-2 text-xs text-sidebar-muted truncate">
            {user.email}
            {isAdmin && (
              <span className="ml-1 px-1.5 py-0.5 bg-primary/20 text-primary rounded text-[10px] font-medium">
                Admin
              </span>
            )}
          </div>
        )}
        
        <button
          onClick={handleSignOut}
          className="nav-item w-full text-destructive hover:bg-destructive/10"
          title={collapsed ? t('auth.signOut', 'Sign Out') : undefined}
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && (
            <span className="animate-fade-in">{t('auth.signOut', 'Sign Out')}</span>
          )}
        </button>
        
        <button
          onClick={onToggle}
          className="nav-item w-full justify-center"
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

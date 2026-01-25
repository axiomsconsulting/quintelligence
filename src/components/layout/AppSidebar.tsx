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
  Database
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

interface NavItem {
  title: string;
  url: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

const navItems: NavItem[] = [
  { title: "Dashboard", url: "/", icon: LayoutDashboard },
  { title: "List My Bus", url: "/list-my-bus", icon: ListPlus },
  { title: "Scenario Analysis", url: "/scenario-analysis", icon: LineChart },
  { title: "Comparables", url: "/comparables", icon: Database },
  { title: "Import Data", url: "/import", icon: Upload },
  { title: "Reason Codes", url: "/reason-codes", icon: BookOpen },
  { title: "API Docs", url: "/api-docs", icon: Code },
  { title: "Model Training", url: "/model-training", icon: Brain, adminOnly: true },
  { title: "ML Dashboard", url: "/ml-dashboard", icon: BarChart3, adminOnly: true },
  { title: "User Management", url: "/user-management", icon: Users, adminOnly: true },
  { title: "Settings", url: "/settings", icon: Settings },
];

interface AppSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function AppSidebar({ collapsed, onToggle }: AppSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, isAdmin, user } = useAuth();
  const { toast } = useToast();

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: "Signed out",
      description: "You have been signed out successfully.",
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
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 h-16 border-b border-sidebar-border">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
          <Bus className="w-5 h-5" />
        </div>
        {!collapsed && (
          <div className="flex flex-col animate-fade-in">
            <span className="text-sm font-semibold text-sidebar-foreground">BusValue</span>
            <span className="text-xs text-sidebar-muted">Recommendation</span>
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1">
        {visibleNavItems.map((item) => {
          const isActive = location.pathname === item.url;
          return (
            <NavLink
              key={item.title}
              to={item.url}
              className={cn(
                "nav-item",
                isActive && "active"
              )}
              title={collapsed ? item.title : undefined}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && (
                <span className="animate-fade-in">{item.title}</span>
              )}
            </NavLink>
          );
        })}
      </nav>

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
          title={collapsed ? "Sign Out" : undefined}
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && (
            <span className="animate-fade-in">Sign Out</span>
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
              <span className="animate-fade-in">Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

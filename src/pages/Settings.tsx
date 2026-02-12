import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Settings as SettingsIcon, Database, Shield, Bell, Palette, History, Users, PanelLeft, PanelTop, PanelBottom, Monitor, Smartphone, SlidersHorizontal, Info, Loader2, HardDrive } from "lucide-react";
import { toast } from "sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BrandingSettings } from "@/components/settings/BrandingSettings";
import { DevelopmentLog } from "@/components/settings/DevelopmentLog";
import { FeaturesList } from "@/components/settings/FeaturesList";
import { UserManagementPanel } from "@/components/settings/UserManagementPanel";
import { StorageUsagePanel } from "@/components/settings/StorageUsagePanel";
import { useAuth } from "@/contexts/AuthContext";
import { useLayout } from "@/contexts/LayoutContext";
import { useRolePermissions } from "@/hooks/useRolePermissions";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";

export default function Settings() {
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const { isAdmin, user } = useAuth();
  const { layoutMode, setLayoutMode, enableSubMenus, setEnableSubMenus } = useLayout();
  const { canViewAdminFeatures, canManageBranding } = useRolePermissions();
  const [activeTab, setActiveTab] = useState(tabParam || (canViewAdminFeatures ? "branding" : "general"));
  const [notifications, setNotifications] = useState({
    emailAlerts: true,
    weeklyDigest: false,
    priceAlerts: true,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [notifLoading, setNotifLoading] = useState(true);

  useEffect(() => {
    if (tabParam) setActiveTab(tabParam);
  }, [tabParam]);

  // Load notification preferences from database
  useEffect(() => {
    if (!user?.id) return;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('notify_email_alerts, notify_weekly_digest, notify_price_alerts')
        .eq('user_id', user.id)
        .single();
      if (data) {
        setNotifications({
          emailAlerts: data.notify_email_alerts ?? true,
          weeklyDigest: data.notify_weekly_digest ?? false,
          priceAlerts: data.notify_price_alerts ?? true,
        });
      }
      setNotifLoading(false);
    })();
  }, [user?.id]);

  const handleToggle = useCallback(async (key: keyof typeof notifications) => {
    const newVal = !notifications[key];
    setNotifications(prev => ({ ...prev, [key]: newVal }));

    const colMap: Record<string, string> = {
      emailAlerts: 'notify_email_alerts',
      weeklyDigest: 'notify_weekly_digest',
      priceAlerts: 'notify_price_alerts',
    };

    const { error } = await supabase
      .from('profiles')
      .update({ [colMap[key]]: newVal } as any)
      .eq('user_id', user?.id ?? '');

    if (error) {
      setNotifications(prev => ({ ...prev, [key]: !newVal }));
      toast.error("Failed to save preference");
    } else {
      toast.success("Settings updated");
    }
  }, [notifications, user?.id]);

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Settings</h1>
        <p className="page-description">
          Configure your valuation engine preferences
        </p>
      </header>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="flex-wrap">
          {canViewAdminFeatures && (
            <TabsTrigger value="branding" className="gap-2">
              <Palette className="h-4 w-4" />
              Branding
            </TabsTrigger>
          )}
          <TabsTrigger value="general" className="gap-2">
            <SlidersHorizontal className="h-4 w-4" />
            General
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2">
            <Bell className="h-4 w-4" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="data" className="gap-2">
            <Shield className="h-4 w-4" />
            Data
          </TabsTrigger>
          <TabsTrigger value="storage" className="gap-2">
            <HardDrive className="h-4 w-4" />
            Storage
          </TabsTrigger>
          {canViewAdminFeatures && (
            <TabsTrigger value="users" className="gap-2">
              <Users className="h-4 w-4" />
              Users
            </TabsTrigger>
          )}
          <TabsTrigger value="versions" className="gap-2">
            <History className="h-4 w-4" />
            Versions
          </TabsTrigger>
          <TabsTrigger value="about" className="gap-2">
            <Info className="h-4 w-4" />
            About
          </TabsTrigger>
        </TabsList>

        {/* Branding Tab */}
        {canViewAdminFeatures && (
          <TabsContent value="branding">
            <BrandingSettings />
          </TabsContent>
        )}

        {/* General Tab */}
        <TabsContent value="general" className="max-w-3xl">
          <div className="space-y-6">
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <SettingsIcon className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">General</h2>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">Default Currency</label>
                  <select className="input-field w-full max-w-xs">
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">Default Region</label>
                  <select className="input-field w-full max-w-xs">
                    <option value="western-europe">Western Europe</option>
                    <option value="eastern-europe">Eastern Europe</option>
                    <option value="middle-east">Middle East</option>
                    <option value="africa">Africa</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Layout Mode */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Monitor className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Navigation Layout</h2>
                  <p className="text-sm text-muted-foreground">Choose how the menu is displayed on desktop</p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <button 
                  onClick={() => {
                    setLayoutMode("sidebar");
                    toast.success("Switched to sidebar");
                  }}
                  className={cn(
                    "p-4 rounded-lg border-2 text-center transition-all",
                    layoutMode === "sidebar" 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="flex items-center justify-center mb-3">
                    <div className="w-16 h-12 rounded border border-border flex overflow-hidden">
                      <div className="w-4 bg-muted" />
                      <div className="flex-1 bg-background" />
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <PanelLeft className="w-4 h-4" />
                    <span className="text-sm font-medium">Sidebar</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Hover to expand</p>
                </button>
                
                <button 
                  onClick={() => {
                    setLayoutMode("topnav");
                    toast.success("Switched to top nav");
                  }}
                  className={cn(
                    "p-4 rounded-lg border-2 text-center transition-all",
                    layoutMode === "topnav" 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="flex items-center justify-center mb-3">
                    <div className="w-16 h-12 rounded border border-border flex flex-col overflow-hidden">
                      <div className="h-3 bg-muted" />
                      <div className="flex-1 bg-background" />
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <PanelTop className="w-4 h-4" />
                    <span className="text-sm font-medium">Top Nav</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">Horizontal bar</p>
                </button>

                <button 
                  onClick={() => {
                    setLayoutMode("bottomnav");
                    toast.success("Switched to bottom nav");
                  }}
                  className={cn(
                    "p-4 rounded-lg border-2 text-center transition-all",
                    layoutMode === "bottomnav" 
                      ? "border-primary bg-primary/5" 
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="flex items-center justify-center mb-3">
                    <div className="w-16 h-12 rounded border border-border flex flex-col overflow-hidden">
                      <div className="flex-1 bg-background" />
                      <div className="h-3 bg-muted" />
                    </div>
                  </div>
                  <div className="flex items-center justify-center gap-2">
                    <PanelBottom className="w-4 h-4" />
                    <span className="text-sm font-medium">Bottom</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">App-style tabs</p>
                </button>
              </div>

              <div className="mt-4 p-3 rounded-lg bg-muted/50 flex items-start gap-2">
                <Smartphone className="w-4 h-4 text-muted-foreground mt-0.5 flex-shrink-0" />
                <p className="text-xs text-muted-foreground">
                  On mobile devices, the app always uses bottom navigation for optimal touch experience. The setting above applies to desktop only.
                </p>
              </div>
            </div>

            {/* Sub-Menu System */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <SlidersHorizontal className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Navigation Sub-Menus</h2>
                  <p className="text-sm text-muted-foreground">Show tab shortcuts in navigation items</p>
                </div>
              </div>

              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="font-medium">Enable Sub-Menus</p>
                  <p className="text-sm text-muted-foreground">
                    Show expandable sub-items in navigation for quick access to page tabs
                  </p>
                </div>
                <button
                  onClick={() => {
                    setEnableSubMenus(!enableSubMenus);
                    toast.success(enableSubMenus ? "Sub-menus disabled" : "Sub-menus enabled");
                  }}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    enableSubMenus ? 'bg-primary' : 'bg-muted'
                  }`}
                >
                  <span 
                    className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                      enableSubMenus ? 'translate-x-6' : ''
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Theme */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Palette className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Theme</h2>
              </div>

              <div className="flex gap-4">
                <button className="flex-1 p-4 rounded-lg border-2 border-primary bg-background text-foreground text-center">
                  <div className="w-8 h-8 mx-auto mb-2 rounded-full bg-muted" />
                  <span className="text-sm font-medium">Light</span>
                </button>
                <button className="flex-1 p-4 rounded-lg border-2 border-transparent bg-sidebar text-sidebar-foreground text-center hover:border-sidebar-border transition-colors">
                  <div className="w-8 h-8 mx-auto mb-2 rounded-full bg-sidebar-accent" />
                  <span className="text-sm font-medium">Dark</span>
                </button>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="max-w-3xl">
          <div className="stat-card">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 rounded-lg bg-primary/10">
                <Bell className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-lg font-semibold">Notifications</h2>
            </div>

            <div className="space-y-4">
              {Object.entries(notifications).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">
                      {key === 'emailAlerts' && 'Email Alerts'}
                      {key === 'weeklyDigest' && 'Weekly Digest'}
                      {key === 'priceAlerts' && 'Price Change Alerts'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {key === 'emailAlerts' && 'Receive email notifications for new valuations'}
                      {key === 'weeklyDigest' && 'Get a weekly summary of all valuations'}
                      {key === 'priceAlerts' && 'Alert when market prices change significantly'}
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggle(key as keyof typeof notifications)}
                    className={`relative w-12 h-6 rounded-full transition-colors ${
                      value ? 'bg-primary' : 'bg-muted'
                    }`}
                  >
                    <span 
                      className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${
                        value ? 'translate-x-6' : ''
                      }`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </TabsContent>

        {/* Data Management Tab */}
        <TabsContent value="data" className="max-w-3xl">
          <div className="space-y-6">
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Database className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Data Management</h2>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">Export All Data</p>
                    <p className="text-sm text-muted-foreground">
                      Download all buses, valuations, and settings as JSON
                    </p>
                  </div>
                  <button className="btn-secondary">Export</button>
                </div>
                <div className="flex items-center justify-between py-2">
                  <div>
                    <p className="font-medium">Clear Valuation History</p>
                    <p className="text-sm text-muted-foreground">
                      Remove all valuation logs (buses will be preserved)
                    </p>
                  </div>
                  <button className="btn-ghost text-destructive hover:bg-destructive/10">
                    Clear
                  </button>
                </div>
              </div>
            </div>

            {/* Security */}
            <div className="stat-card">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Shield className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Security</h2>
              </div>

              <div className="p-4 rounded-lg bg-muted/50">
                <p className="text-sm text-muted-foreground">
                  Security settings and user authentication will be available in the next update.
                  Contact support if you need to configure team access.
                </p>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Storage Tab */}
        <TabsContent value="storage" className="max-w-3xl">
          <StorageUsagePanel />
        </TabsContent>

        {/* Users Tab */}
        {canViewAdminFeatures && (
          <TabsContent value="users">
            <UserManagementPanel />
          </TabsContent>
        )}

        {/* Versions Tab */}
        <TabsContent value="versions">
          <DevelopmentLog />
        </TabsContent>

        {/* About Tab */}
        <TabsContent value="about">
          <FeaturesList />
        </TabsContent>
      </Tabs>
    </div>
  );
}
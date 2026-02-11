import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayoutItem, SectionPage, SECTION_DEFAULT_LAYOUTS } from "@/lib/card-registry";

interface DashboardConfig {
  id: string;
  user_id: string;
  layout: DashboardLayoutItem[];
  onboarding_completed: boolean;
}

export function useDashboardConfig(section?: SectionPage) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const configKey = section ? `section_layout_${section}` : "home";

  const { data: config, isLoading } = useQuery({
    queryKey: ["dashboard-config", user?.id, configKey],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data: rawData, error: rawError } = await supabase
        .from("user_dashboard_configs" as any)
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();
      if (rawError) {
        console.error("Dashboard config fetch error:", rawError);
        return null;
      }
      if (!rawData) return null;
      const row = rawData as any;
      
      // For section pages, look in the layout JSON for a section key
      let layout: DashboardLayoutItem[];
      if (section) {
        const fullLayout = row.layout || {};
        // Support both flat array (legacy home) and object with section keys
        if (Array.isArray(fullLayout)) {
          // Legacy format - no section data yet
          layout = SECTION_DEFAULT_LAYOUTS[section] || [];
        } else {
          layout = fullLayout[section] || SECTION_DEFAULT_LAYOUTS[section] || [];
        }
      } else {
        const fullLayout = row.layout;
        layout = Array.isArray(fullLayout) ? fullLayout : (fullLayout?.home || []);
      }

      return {
        id: row.id,
        user_id: row.user_id,
        layout,
        onboarding_completed: row.onboarding_completed ?? false,
      } as DashboardConfig;
    },
    enabled: !!user?.id,
  });

  const saveLayoutMutation = useMutation({
    mutationFn: async (layout: DashboardLayoutItem[]) => {
      if (!user?.id) throw new Error("Not authenticated");
      
      // Fetch existing config to merge section layouts
      const { data: existing } = await supabase
        .from("user_dashboard_configs" as any)
        .select("layout")
        .eq("user_id", user.id)
        .maybeSingle();
      
      let newLayout: any;
      const existingLayout = (existing as any)?.layout;
      
      if (section) {
        // Merge into structured layout object
        const base = (existingLayout && !Array.isArray(existingLayout)) 
          ? existingLayout 
          : { home: Array.isArray(existingLayout) ? existingLayout : [] };
        newLayout = { ...base, [section]: layout };
      } else {
        // Home layout - preserve section layouts
        const base = (existingLayout && !Array.isArray(existingLayout)) 
          ? existingLayout 
          : {};
        newLayout = { ...base, home: layout };
      }

      const { error } = await supabase
        .from("user_dashboard_configs" as any)
        .upsert(
          { user_id: user.id, layout: JSON.parse(JSON.stringify(newLayout)), onboarding_completed: true } as any,
          { onConflict: "user_id" }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-config", user?.id] });
    },
  });

  const completeOnboarding = useMutation({
    mutationFn: async (layout: DashboardLayoutItem[]) => {
      if (!user?.id) throw new Error("Not authenticated");
      const newLayout = { home: layout };
      const { error } = await supabase
        .from("user_dashboard_configs" as any)
        .upsert(
          { user_id: user.id, layout: JSON.parse(JSON.stringify(newLayout)), onboarding_completed: true } as any,
          { onConflict: "user_id" }
        );
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-config", user?.id] });
    },
  });

  return {
    config,
    isLoading,
    layout: config?.layout || (section ? SECTION_DEFAULT_LAYOUTS[section] || [] : []),
    onboardingCompleted: config?.onboarding_completed ?? false,
    saveLayout: saveLayoutMutation.mutate,
    isSaving: saveLayoutMutation.isPending,
    completeOnboarding: completeOnboarding.mutate,
  };
}

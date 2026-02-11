import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardLayoutItem } from "@/lib/card-registry";

interface DashboardConfig {
  id: string;
  user_id: string;
  layout: DashboardLayoutItem[];
  onboarding_completed: boolean;
}

export function useDashboardConfig() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: config, isLoading } = useQuery({
    queryKey: ["dashboard-config", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data, error } = await supabase
        .rpc("get_dashboard_config" as any, {})
        .maybeSingle();
      // Fallback to direct query via REST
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
      return {
        id: row.id,
        user_id: row.user_id,
        layout: (row.layout || []) as DashboardLayoutItem[],
        onboarding_completed: row.onboarding_completed ?? false,
      } as DashboardConfig;
    },
    enabled: !!user?.id,
  });

  const saveLayoutMutation = useMutation({
    mutationFn: async (layout: DashboardLayoutItem[]) => {
      if (!user?.id) throw new Error("Not authenticated");
      const { error } = await supabase
        .from("user_dashboard_configs" as any)
        .upsert(
          { user_id: user.id, layout: JSON.parse(JSON.stringify(layout)), onboarding_completed: true } as any,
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
      const { error } = await supabase
        .from("user_dashboard_configs" as any)
        .upsert(
          { user_id: user.id, layout: JSON.parse(JSON.stringify(layout)), onboarding_completed: true } as any,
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
    layout: config?.layout || [],
    onboardingCompleted: config?.onboarding_completed ?? false,
    saveLayout: saveLayoutMutation.mutate,
    isSaving: saveLayoutMutation.isPending,
    completeOnboarding: completeOnboarding.mutate,
  };
}

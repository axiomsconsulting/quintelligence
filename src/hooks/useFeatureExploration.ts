import { useEffect, useMemo, useCallback } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const BADGE_CONFIG = [
  { key: 'newcomer', min: 0, label: 'Newcomer', color: 'text-muted-foreground' },
  { key: 'explorer', min: 25, label: 'Explorer', color: 'text-blue-500' },
  { key: 'power_user', min: 50, label: 'Power User', color: 'text-amber-500' },
  { key: 'expert', min: 75, label: 'Expert', color: 'text-emerald-500' },
  { key: 'master', min: 100, label: 'Master', color: 'text-primary' },
] as const;

export function getBadgeForPercent(percent: number) {
  return [...BADGE_CONFIG].reverse().find(b => percent >= b.min) || BADGE_CONFIG[0];
}

export { BADGE_CONFIG };

export function useFeatureExploration() {
  const { user } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();

  // Fetch all selected demo steps (these are our "features")
  const { data: demoSteps } = useQuery({
    queryKey: ['demo-steps-for-exploration'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('demo_steps')
        .select('step_key, title, description, route, badge_level, sort_order, is_selected')
        .eq('is_selected', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data || [];
    },
  });

  // Fetch user's explored features
  const { data: exploredFeatures } = useQuery({
    queryKey: ['feature-exploration', user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data, error } = await supabase
        .from('user_feature_exploration')
        .select('*')
        .eq('user_id', user.id);
      if (error) throw error;
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Track current page visit - match against demo step routes
  useEffect(() => {
    if (!user?.id || !demoSteps) return;

    const matchedSteps = demoSteps.filter(step => {
      const stepRoute = step.route.split('?')[0];
      const currentRoute = location.pathname;
      return currentRoute === stepRoute || (stepRoute !== '/' && currentRoute.startsWith(stepRoute));
    });

    if (matchedSteps.length === 0) return;

    matchedSteps.forEach(async (step) => {
      await supabase
        .from('user_feature_exploration')
        .upsert(
          {
            user_id: user.id,
            feature_id: step.step_key,
            last_visited_at: new Date().toISOString(),
            visit_count: 1,
          },
          { onConflict: 'user_id,feature_id' }
        );
    });

    const timeout = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ['feature-exploration', user.id] });
    }, 1000);

    return () => clearTimeout(timeout);
  }, [location.pathname, user?.id, demoSteps]);

  const exploredIds = new Set(exploredFeatures?.map(e => e.feature_id) || []);
  const totalFeatures = demoSteps?.length || 0;
  const exploredCount = demoSteps?.filter(s => exploredIds.has(s.step_key)).length || 0;
  const explorationPercent = totalFeatures > 0
    ? Math.round((exploredCount / totalFeatures) * 100)
    : 0;

  // Find next unexplored step
  const nextSuggestion = useMemo(() => {
    if (!demoSteps) return null;
    const unexplored = demoSteps.filter(s => !exploredIds.has(s.step_key));
    if (unexplored.length === 0) return null;
    return unexplored[0];
  }, [demoSteps, exploredIds]);

  // Find the last explored step index (for resume) — the highest sorted index that was explored
  const lastExploredStepIndex = useMemo(() => {
    if (!demoSteps || !exploredFeatures?.length) return -1;
    let lastIdx = -1;
    demoSteps.forEach((step, idx) => {
      if (exploredIds.has(step.step_key)) lastIdx = idx;
    });
    return lastIdx;
  }, [demoSteps, exploredFeatures, exploredIds]);

  // Reset all exploration progress for the current user
  const resetExploration = useCallback(async () => {
    if (!user?.id) return;
    await supabase
      .from('user_feature_exploration')
      .delete()
      .eq('user_id', user.id);
    queryClient.invalidateQueries({ queryKey: ['feature-exploration', user.id] });
  }, [user?.id, queryClient]);

  return {
    exploredFeatures: exploredFeatures || [],
    exploredIds,
    explorationPercent,
    totalFeatures,
    exploredCount,
    nextSuggestion,
    demoSteps: demoSteps || [],
    lastExploredStepIndex,
    resetExploration,
  };
}
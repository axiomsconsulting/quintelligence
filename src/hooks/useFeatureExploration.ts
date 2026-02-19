import { useEffect, useCallback, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

// Feature registry: maps feature IDs (from FeaturesList) to routes that count as "explored"
const FEATURE_ROUTE_MAP: Record<string, string[]> = {
  dashboard: ['/'],
  valuation: ['/valuation'],
  comparables: ['/comparables'],
  documentation: ['/documentation'],
  reports: ['/reports'],
  'model-hub': ['/model-hub'],
  settings: ['/settings'],
  profile: ['/profile'],
  'reserve-pricing': ['/valuation'], // explored via valuation detail
  navigation: ['/settings'],
  branding: ['/settings'],
  'guided-tour': ['/profile'],
  i18n: ['/settings'],
};

// Encouragement tips per feature
const FEATURE_TIPS: Record<string, { tip: string; cta: string; route: string }> = {
  valuation: {
    tip: "Try running your first bus valuation — see how three pricing strategies compete to find the best price!",
    cta: "Start a Valuation",
    route: '/valuation',
  },
  comparables: {
    tip: "Browse real market data from 9 European auction sites to understand current bus pricing trends.",
    cta: "Explore Comparables",
    route: '/comparables',
  },
  documentation: {
    tip: "Learn what drives price adjustments — our reason codes explain every factor in your valuation.",
    cta: "Read the Docs",
    route: '/documentation',
  },
  reports: {
    tip: "Generate professional PDF reports for stakeholders or schedule automated weekly summaries.",
    cta: "View Reports",
    route: '/reports',
  },
  'model-hub': {
    tip: "Import training data and see how the ML model learns from real sale outcomes.",
    cta: "Open Model Hub",
    route: '/model-hub',
  },
  settings: {
    tip: "Customise your experience — change the navigation layout, branding, or notification preferences.",
    cta: "Open Settings",
    route: '/settings',
  },
  profile: {
    tip: "Set up your profile picture and display name so your team knows who you are.",
    cta: "Edit Profile",
    route: '/profile',
  },
  dashboard: {
    tip: "Your command centre awaits — check fleet stats, filter assets, and track valuations at a glance.",
    cta: "Go to Dashboard",
    route: '/',
  },
};

// Reverse map: route → feature_ids
function getFeatureIdsForRoute(pathname: string): string[] {
  const ids: string[] = [];
  for (const [featureId, routes] of Object.entries(FEATURE_ROUTE_MAP)) {
    if (routes.some(r => pathname === r || (r !== '/' && pathname.startsWith(r)))) {
      ids.push(featureId);
    }
  }
  return ids;
}

export function useFeatureExploration() {
  const { user } = useAuth();
  const location = useLocation();
  const queryClient = useQueryClient();

  // Fetch exploration data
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

  // Track current page visit
  useEffect(() => {
    if (!user?.id) return;

    const featureIds = getFeatureIdsForRoute(location.pathname);
    if (featureIds.length === 0) return;

    // Upsert each matched feature
    featureIds.forEach(async (featureId) => {
      const { error } = await supabase
        .from('user_feature_exploration')
        .upsert(
          {
            user_id: user.id,
            feature_id: featureId,
            last_visited_at: new Date().toISOString(),
            visit_count: 1,
          },
          { onConflict: 'user_id,feature_id' }
        );

      if (!error) {
        // Increment visit count for existing rows
        await supabase
          .from('user_feature_exploration')
          .update({
            visit_count: (exploredFeatures?.find(e => e.feature_id === featureId)?.visit_count || 0) + 1,
            last_visited_at: new Date().toISOString(),
          })
          .eq('user_id', user.id)
          .eq('feature_id', featureId);
      }
    });

    // Invalidate after a short delay to refresh UI
    const timeout = setTimeout(() => {
      queryClient.invalidateQueries({ queryKey: ['feature-exploration', user.id] });
    }, 1000);

    return () => clearTimeout(timeout);
  }, [location.pathname, user?.id]);

  // Compute stats
  const allFeatureIds = Object.keys(FEATURE_ROUTE_MAP);
  const exploredIds = new Set(exploredFeatures?.map(e => e.feature_id) || []);
  const unexploredIds = allFeatureIds.filter(id => !exploredIds.has(id));
  const explorationPercent = allFeatureIds.length > 0
    ? Math.round((exploredIds.size / allFeatureIds.length) * 100)
    : 0;

  // Get next suggested feature to explore
  const nextSuggestion = useMemo(() => {
    // Prioritize features with tips that haven't been explored
    const candidates = unexploredIds.filter(id => FEATURE_TIPS[id]);
    if (candidates.length === 0) return null;
    // Pick a somewhat random one based on current time to keep it fresh
    const idx = Math.floor(Date.now() / 60000) % candidates.length;
    const featureId = candidates[idx];
    return { featureId, ...FEATURE_TIPS[featureId] };
  }, [unexploredIds]);

  return {
    exploredFeatures: exploredFeatures || [],
    exploredIds,
    unexploredIds,
    explorationPercent,
    totalFeatures: allFeatureIds.length,
    exploredCount: exploredIds.size,
    nextSuggestion,
    allTips: FEATURE_TIPS,
  };
}

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Skeleton } from '@/components/ui/skeleton';
import { usePagination } from '@/hooks/usePagination';
import { PaginationControls } from '@/components/ui/PaginationControls';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  History, 
  ChevronDown, 
  ChevronUp, 
  RefreshCw, 
  Sparkles,
  Wrench,
  Bug,
  Zap,
  Calendar
} from 'lucide-react';
import { format } from 'date-fns';

interface VersionEntry {
  id: string;
  version: string;
  title: string;
  release_date: string;
  changes: string[];
  is_current: boolean;
}

// Fallback version history if database is empty
const FALLBACK_VERSIONS: Omit<VersionEntry, 'id'>[] = [
  {
    version: '2.6.4',
    title: 'Predictor Matrix Data Fix',
    release_date: '2025-01-26',
    changes: [
      'Added fallback currency contributions for legacy valuations',
      'Fixed scrap asset factor tracking in waterfall charts',
      'Improved empty state handling in predictor bubble chart',
      'Made predictor metrics deterministic (removed randomness)'
    ],
    is_current: true
  },
];

const getVersionType = (version: string): 'major' | 'minor' | 'patch' => {
  const [major, minor, patch] = version.split('.').map(Number);
  if (patch > 0) return 'patch';
  if (minor > 0) return 'minor';
  return 'major';
};

const getVersionBadgeVariant = (type: 'major' | 'minor' | 'patch') => {
  switch (type) {
    case 'major': return 'default';
    case 'minor': return 'secondary';
    case 'patch': return 'outline';
  }
};

const getVersionIcon = (type: 'major' | 'minor' | 'patch') => {
  switch (type) {
    case 'major': return <Sparkles className="h-4 w-4" />;
    case 'minor': return <Zap className="h-4 w-4" />;
    case 'patch': return <Bug className="h-4 w-4" />;
  }
};

interface VersionHistoryProps {
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function VersionHistory({ onRefresh, isRefreshing }: VersionHistoryProps) {
  const [expandedVersions, setExpandedVersions] = useState<Set<string>>(new Set());

  // Fetch version history from database
  const { data: versions = [], isLoading, refetch } = useQuery({
    queryKey: ['version-history'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('version_history')
        .select('*')
        .order('version', { ascending: false });
      
      if (error) throw error;
      
      // If no data in DB, return fallback
      if (!data || data.length === 0) {
        return FALLBACK_VERSIONS.map((v, i) => ({ ...v, id: `fallback-${i}` }));
      }
      
      return data as VersionEntry[];
    },
  });

  // Auto-expand first 3 versions on load
  useState(() => {
    if (versions.length > 0 && expandedVersions.size === 0) {
      setExpandedVersions(new Set(versions.slice(0, 3).map(v => v.version)));
    }
  });

  const toggleVersion = (version: string) => {
    setExpandedVersions(prev => {
      const next = new Set(prev);
      if (next.has(version)) {
        next.delete(version);
      } else {
        next.add(version);
      }
      return next;
    });
  };

  const handleRefresh = () => {
    refetch();
    onRefresh?.();
  };

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-lg" />
              <div>
                <Skeleton className="h-5 w-32 mb-1" />
                <Skeleton className="h-4 w-48" />
              </div>
            </div>
            <Skeleton className="h-9 w-24" />
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full rounded-lg" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const currentVersion = versions.find(v => v.is_current) || versions[0];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <History className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Version History</CardTitle>
              <CardDescription>
                Current: v{currentVersion?.version} • {versions.length} releases
              </CardDescription>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing || isLoading}
            className="gap-2"
          >
            <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <VersionHistoryList versions={versions} expandedVersions={expandedVersions} toggleVersion={toggleVersion} />
      </CardContent>
    </Card>
  );

  function VersionHistoryList({ versions, expandedVersions, toggleVersion }: { versions: VersionEntry[]; expandedVersions: Set<string>; toggleVersion: (v: string) => void }) {
    const pagination = usePagination({ items: versions, pageSize: 8 });

    return (
      <>
        <div className="space-y-3">
          {pagination.paginatedItems.map((entry) => {
            const type = getVersionType(entry.version);
            
            return (
              <Collapsible
                key={entry.id}
                open={expandedVersions.has(entry.version)}
                onOpenChange={() => toggleVersion(entry.version)}
              >
                <div className="rounded-lg border bg-card">
                  <CollapsibleTrigger asChild>
                    <button className="w-full p-4 flex items-center justify-between hover:bg-muted/50 transition-colors rounded-lg">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2">
                          {getVersionIcon(type)}
                          <span className="font-mono font-semibold">v{entry.version}</span>
                        </div>
                        <Badge variant={getVersionBadgeVariant(type)}>
                          {type}
                        </Badge>
                        <span className="text-sm font-medium">{entry.title}</span>
                        {entry.is_current && (
                          <Badge variant="default" className="ml-2">Current</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {format(new Date(entry.release_date), 'MMM d, yyyy')}
                        </span>
                        {expandedVersions.has(entry.version) ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </button>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="px-4 pb-4 pt-0">
                      <ul className="space-y-1.5 text-sm text-muted-foreground">
                        {entry.changes.map((change, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <Wrench className="h-3 w-3 mt-1 shrink-0 text-primary/60" />
                            <span>{change}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CollapsibleContent>
                </div>
              </Collapsible>
            );
          })}
        </div>
        <PaginationControls
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          totalItems={pagination.totalItems}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          onFirst={pagination.goFirst}
          onPrev={pagination.goPrev}
          onNext={pagination.goNext}
          onLast={pagination.goLast}
          onGoToPage={pagination.setCurrentPage}
        />
      </>
    );
  }
}
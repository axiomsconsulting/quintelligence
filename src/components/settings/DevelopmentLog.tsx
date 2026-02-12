import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { 
  History, 
  RefreshCw, 
  Sparkles,
  Bug,
  Zap,
  Coins,
  MessageSquare,
  Search,
  ChevronDown,
  ChevronUp,
  FileText,
  TrendingUp,
  ArrowUpDown,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { format } from 'date-fns';

interface VersionEntry {
  id: string;
  version: string;
  title: string;
  release_date: string;
  changes: string[];
  is_current: boolean;
  prompt_summary: string | null;
  credits_used: number | null;
  cumulative_credits: number | null;
}

type SortField = 'version' | 'release_date' | 'title' | 'credits_used' | 'cumulative_credits';
type SortDir = 'asc' | 'desc';

const getVersionType = (version: string): 'major' | 'minor' | 'patch' => {
  const parts = version.split('.').map(Number);
  if (parts[2] > 0) return 'patch';
  if (parts[1] > 0) return 'minor';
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
    case 'major': return <Sparkles className="h-3.5 w-3.5" />;
    case 'minor': return <Zap className="h-3.5 w-3.5" />;
    case 'patch': return <Bug className="h-3.5 w-3.5" />;
  }
};

const compareVersions = (a: string, b: string): number => {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
};

export function DevelopmentLog() {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());
  const [sortField, setSortField] = useState<SortField>('version');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const { data: versions = [], isLoading, refetch } = useQuery({
    queryKey: ['development-log'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('version_history')
        .select('*')
        .order('version', { ascending: true });
      
      if (error) throw error;
      return (data || []) as VersionEntry[];
    },
  });

  const toggleRow = (id: string) => {
    setExpandedRows(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir(field === 'version' ? 'desc' : 'asc');
    }
  };

  const SortIcon = ({ field }: { field: SortField }) => {
    if (sortField !== field) return <ArrowUpDown className="h-3 w-3 ml-1 opacity-40" />;
    return sortDir === 'asc' 
      ? <ArrowUp className="h-3 w-3 ml-1 text-primary" /> 
      : <ArrowDown className="h-3 w-3 ml-1 text-primary" />;
  };

  const filteredVersions = versions.filter(v => 
    v.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.version.includes(searchTerm) ||
    v.prompt_summary?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.changes.some(c => c.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const sortedVersions = useMemo(() => {
    const sorted = [...filteredVersions];
    const dir = sortDir === 'asc' ? 1 : -1;
    sorted.sort((a, b) => {
      switch (sortField) {
        case 'version': return compareVersions(a.version, b.version) * dir;
        case 'release_date': return (new Date(a.release_date).getTime() - new Date(b.release_date).getTime()) * dir;
        case 'title': return a.title.localeCompare(b.title) * dir;
        case 'credits_used': return ((a.credits_used || 0) - (b.credits_used || 0)) * dir;
        case 'cumulative_credits': return ((a.cumulative_credits || 0) - (b.cumulative_credits || 0)) * dir;
        default: return 0;
      }
    });
    return sorted;
  }, [filteredVersions, sortField, sortDir]);

  const totalCredits = versions[versions.length - 1]?.cumulative_credits || 0;
  const totalVersions = versions.length;

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-64 mt-2" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-96 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center">
              <History className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-xl">Development Log</CardTitle>
              <CardDescription className="flex items-center gap-3 mt-1">
                <span className="flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" />
                  {totalVersions} versions
                </span>
                <span className="flex items-center gap-1">
                  <Coins className="h-3.5 w-3.5" />
                  {totalCredits} credits used
                </span>
              </CardDescription>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
          <div className="p-3 rounded-lg bg-muted/50 border">
            <p className="text-xs text-muted-foreground">Current Version</p>
            <p className="text-lg font-bold font-mono">v{versions.find(v => v.is_current)?.version || versions[versions.length - 1]?.version}</p>
          </div>
          <div className="p-3 rounded-lg bg-muted/50 border">
            <p className="text-xs text-muted-foreground">Total Versions</p>
            <p className="text-lg font-bold">{totalVersions}</p>
          </div>
          <div className="p-3 rounded-lg bg-muted/50 border">
            <p className="text-xs text-muted-foreground">Total Credits</p>
            <p className="text-lg font-bold">{totalCredits}</p>
          </div>
          <div className="p-3 rounded-lg bg-muted/50 border">
            <p className="text-xs text-muted-foreground">Avg Credits/Version</p>
            <p className="text-lg font-bold">{totalVersions > 0 ? (totalCredits / totalVersions).toFixed(1) : 0}</p>
          </div>
        </div>

        {/* Search */}
        <div className="relative mt-4">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search versions, features, or prompts..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>
      </CardHeader>

      <CardContent>
        <ScrollArea className="h-[500px]">
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-[100px]">
                    <button onClick={() => toggleSort('version')} className="flex items-center font-semibold hover:text-foreground transition-colors">
                      Version <SortIcon field="version" />
                    </button>
                  </TableHead>
                  <TableHead className="w-[100px]">
                    <button onClick={() => toggleSort('release_date')} className="flex items-center font-semibold hover:text-foreground transition-colors">
                      Date <SortIcon field="release_date" />
                    </button>
                  </TableHead>
                  <TableHead>
                    <button onClick={() => toggleSort('title')} className="flex items-center font-semibold hover:text-foreground transition-colors">
                      Functionality <SortIcon field="title" />
                    </button>
                  </TableHead>
                  <TableHead className="w-[80px] text-center">
                    <button onClick={() => toggleSort('credits_used')} className="flex items-center justify-center font-semibold hover:text-foreground transition-colors w-full">
                      Credits <SortIcon field="credits_used" />
                    </button>
                  </TableHead>
                  <TableHead className="w-[80px] text-center">
                    <button onClick={() => toggleSort('cumulative_credits')} className="flex items-center justify-center font-semibold hover:text-foreground transition-colors w-full">
                      Total <SortIcon field="cumulative_credits" />
                    </button>
                  </TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sortedVersions.map((entry) => {
                  const type = getVersionType(entry.version);
                  const isExpanded = expandedRows.has(entry.id);
                  
                  return (
                    <>
                      <TableRow 
                        key={entry.id} 
                        className={`cursor-pointer hover:bg-muted/50 ${isExpanded ? 'bg-muted/30' : ''}`}
                        onClick={() => toggleRow(entry.id)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-1.5">
                            {getVersionIcon(type)}
                            <span className="font-mono font-medium text-sm">v{entry.version}</span>
                            {entry.is_current && (
                              <Badge variant="default" className="text-[10px] px-1 py-0">Current</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {format(new Date(entry.release_date), 'MMM d, yy')}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Badge variant={getVersionBadgeVariant(type)} className="text-[10px]">
                              {type}
                            </Badge>
                            <span className="text-sm font-medium truncate max-w-[200px]">{entry.title}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="font-mono text-sm">{entry.credits_used || 1}</span>
                        </TableCell>
                        <TableCell className="text-center">
                          <span className="font-mono text-sm font-medium text-primary">{entry.cumulative_credits || 0}</span>
                        </TableCell>
                        <TableCell>
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 text-muted-foreground" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          )}
                        </TableCell>
                      </TableRow>
                      
                      {isExpanded && (
                        <TableRow key={`${entry.id}-expanded`} className="bg-muted/20 hover:bg-muted/20">
                          <TableCell colSpan={6} className="p-4">
                            <div className="space-y-4">
                              {/* Prompt Summary */}
                              <div className="p-3 rounded-lg bg-card border">
                                <div className="flex items-center gap-2 mb-2">
                                  <MessageSquare className="h-4 w-4 text-primary" />
                                  <span className="text-sm font-medium">Prompt</span>
                                </div>
                                <p className="text-sm text-muted-foreground italic">
                                  "{entry.prompt_summary || 'No prompt recorded'}"
                                </p>
                              </div>

                              {/* Changes List */}
                              <div>
                                <p className="text-sm font-medium mb-2 flex items-center gap-2">
                                  <TrendingUp className="h-4 w-4 text-primary" />
                                  Changes ({entry.changes.length})
                                </p>
                                <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-sm">
                                  {entry.changes.map((change, idx) => (
                                    <li key={idx} className="flex items-start gap-2 text-muted-foreground">
                                      <span className="text-primary mt-1">•</span>
                                      <span>{change}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "react-router-dom";
import { 
  Bus, 
  TrendingUp, 
  Clock, 
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  ExternalLink,
  Search,
  Filter,
  X,
  ChevronRight,
  FileText,
  Eye
} from "lucide-react";
import { format } from "date-fns";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type StatusFilter = 'all' | 'pending' | 'valued' | 'sold';

export default function Dashboard() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAssetList, setShowAssetList] = useState(false);
  const [drillDownTitle, setDrillDownTitle] = useState('All Assets');

  const { data: buses } = useQuery({
    queryKey: ["buses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("buses")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: valuations } = useQuery({
    queryKey: ["valuation_logs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("*, buses(*)")
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });

  // Fetch all valuations to map bus_id → valuation_id
  const { data: allValuations } = useQuery({
    queryKey: ["all-valuation-bus-map"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("valuation_logs")
        .select("id, bus_id")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Create lookup map for bus_id → valuation_id (most recent valuation)
  const busValuationMap = new Map(
    allValuations?.filter(v => v.bus_id).map(v => [v.bus_id, v.id]) || []
  );

  const totalBuses = buses?.length || 0;
  const pendingBuses = buses?.filter(b => b.status === "pending").length || 0;
  const valuedBuses = buses?.filter(b => b.status === "valued").length || 0;
  const soldBuses = buses?.filter(b => b.status === "sold").length || 0;

  const handleDrillDown = (status: StatusFilter, title: string) => {
    setStatusFilter(status);
    setDrillDownTitle(title);
    setShowAssetList(true);
  };

  const filteredBuses = buses?.filter(bus => {
    const matchesStatus = statusFilter === 'all' || bus.status === statusFilter;
    const matchesSearch = searchQuery === '' || 
      `${bus.make} ${bus.model} ${bus.year}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
      bus.vin?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  }) || [];

  const stats = [
    {
      label: "Total Fleet",
      value: totalBuses,
      icon: Bus,
      change: "+12%",
      positive: true,
      status: 'all' as StatusFilter,
      color: 'bg-primary/10 text-primary',
    },
    {
      label: "Pending Valuation",
      value: pendingBuses,
      icon: Clock,
      change: "-5%",
      positive: true,
      status: 'pending' as StatusFilter,
      color: 'bg-amber-500/10 text-amber-500',
    },
    {
      label: "Valued",
      value: valuedBuses,
      icon: TrendingUp,
      change: "+23%",
      positive: true,
      status: 'valued' as StatusFilter,
      color: 'bg-blue-500/10 text-blue-500',
    },
    {
      label: "Sold",
      value: soldBuses,
      icon: CheckCircle2,
      change: "+8%",
      positive: true,
      status: 'sold' as StatusFilter,
      color: 'bg-emerald-500/10 text-emerald-500',
    },
  ];

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-description">
          Overview of your bus valuation operations
        </p>
      </header>

      {/* Stats Grid - Clickable for drill-down */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {stats.map((stat, index) => (
          <button 
            key={stat.label} 
            onClick={() => handleDrillDown(stat.status, stat.label)}
            className="stat-card animate-slide-up text-left hover:ring-2 hover:ring-primary/20 transition-all cursor-pointer group"
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <div className="flex items-start justify-between mb-4">
              <div className={`p-2 rounded-lg ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-2">
                <span className={`flex items-center text-sm font-medium ${stat.positive ? 'text-success' : 'text-destructive'}`}>
                  {stat.positive ? (
                    <ArrowUpRight className="w-4 h-4 mr-0.5" />
                  ) : (
                    <ArrowDownRight className="w-4 h-4 mr-0.5" />
                  )}
                  {stat.change}
                </span>
                <ChevronRight className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
            <div className="stat-value">{stat.value}</div>
            <div className="stat-label mt-1">{stat.label}</div>
            <p className="text-xs text-muted-foreground mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
              Click to view assets
            </p>
          </button>
        ))}
      </div>

      {/* Asset List Section */}
      <div className="stat-card mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="text-lg font-semibold">Asset Inventory</h2>
            <p className="text-sm text-muted-foreground">
              {filteredBuses.length} assets matching filters
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by make, model, VIN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 w-64"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <X className="w-4 h-4 text-muted-foreground hover:text-foreground" />
                </button>
              )}
            </div>
            
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger className="w-40">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="valued">Valued</SelectItem>
                <SelectItem value="sold">Sold</SelectItem>
              </SelectContent>
            </Select>

            {(statusFilter !== 'all' || searchQuery) && (
              <Button 
                variant="ghost" 
                size="sm"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
              >
                <X className="w-4 h-4 mr-1" />
                Clear filters
              </Button>
            )}
          </div>
        </div>

        {filteredBuses.length > 0 ? (
          <div className="rounded-lg border overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Mileage</TableHead>
                  <TableHead>Condition</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBuses.slice(0, 10).map((bus) => (
                  <TableRow key={bus.id} className="group">
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center">
                          <Bus className="w-5 h-5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="font-medium">{bus.make} {bus.model}</p>
                          {bus.vin && (
                            <p className="text-xs text-muted-foreground font-mono">
                              VIN: {bus.vin.slice(0, 11)}...
                            </p>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{bus.year}</TableCell>
                    <TableCell className="font-mono">
                      {bus.mileage?.toLocaleString()} km
                    </TableCell>
                    <TableCell>
                      {bus.condition_rating ? (
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-2 bg-muted rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-primary rounded-full"
                              style={{ width: `${bus.condition_rating * 10}%` }}
                            />
                          </div>
                          <span className="text-sm font-mono">{bus.condition_rating}/10</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={
                        bus.status === 'pending' ? 'outline' :
                        bus.status === 'valued' ? 'secondary' : 'default'
                      }>
                        {bus.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(bus.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-right">
                      {(bus.status === 'valued' || bus.status === 'sold') && busValuationMap.has(bus.id) ? (
                        <Link to={`/valuation/${busValuationMap.get(bus.id)}`}>
                          <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <Eye className="w-4 h-4 mr-1" />
                            View Report
                          </Button>
                        </Link>
                      ) : (
                        <Link to="/valuation">
                          <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 transition-opacity">
                            <FileText className="w-4 h-4 mr-1" />
                            Value
                          </Button>
                        </Link>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <div className="text-center py-12 text-muted-foreground">
            <Bus className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No assets found</p>
            <p className="text-sm">
              {searchQuery || statusFilter !== 'all' 
                ? 'Try adjusting your filters' 
                : 'Start by adding a new valuation'}
            </p>
          </div>
        )}

        {filteredBuses.length > 10 && (
          <div className="mt-4 text-center">
            <Button variant="outline" onClick={() => setShowAssetList(true)}>
              View all {filteredBuses.length} assets
            </Button>
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Buses */}
        <div className="stat-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recently Added</h2>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => handleDrillDown('all', 'All Assets')}
            >
              View all
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
          {buses && buses.length > 0 ? (
            <div className="space-y-3">
              {buses.slice(0, 5).map((bus) => (
                <div 
                  key={bus.id} 
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                >
                  <div>
                    <p className="font-medium">
                      {bus.year} {bus.make} {bus.model}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {bus.mileage?.toLocaleString()} km
                    </p>
                  </div>
                  <Badge variant={
                    bus.status === 'pending' ? 'outline' :
                    bus.status === 'valued' ? 'secondary' : 'default'
                  }>
                    {bus.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Bus className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No buses added yet</p>
              <p className="text-sm">Start by adding a new valuation</p>
            </div>
          )}
        </div>

        {/* Recent Valuations */}
        <div className="stat-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Recent Valuations</h2>
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => handleDrillDown('valued', 'Valued Assets')}
            >
              View all
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
          {valuations && valuations.length > 0 ? (
            <div className="space-y-3">
              {valuations.map((val) => (
                <Link 
                  key={val.id} 
                  to={`/valuation/${val.id}`}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors group"
                >
                  <div>
                    <p className="font-medium font-mono">
                      €{Number(val.recommended_price).toLocaleString()}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Confidence: {(Number(val.confidence_score) * 100).toFixed(0)}%
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-muted-foreground">
                      {format(new Date(val.created_at), "MMM d, HH:mm")}
                    </span>
                    <ExternalLink className="w-4 h-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <TrendingUp className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No valuations yet</p>
              <p className="text-sm">Run your first valuation to see results</p>
            </div>
          )}
        </div>
      </div>

      {/* Full Asset List Dialog */}
      <Dialog open={showAssetList} onOpenChange={setShowAssetList}>
        <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>{drillDownTitle}</DialogTitle>
          </DialogHeader>
          
          <div className="flex items-center gap-3 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by make, model, VIN..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="valued">Valued</SelectItem>
                <SelectItem value="sold">Sold</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex-1 overflow-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Year</TableHead>
                  <TableHead>Mileage</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBuses.map((bus) => (
                  <TableRow key={bus.id}>
                    <TableCell>
                      <p className="font-medium">{bus.make} {bus.model}</p>
                      {bus.vin && (
                        <p className="text-xs text-muted-foreground font-mono">
                          {bus.vin}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>{bus.year}</TableCell>
                    <TableCell className="font-mono">
                      {bus.mileage?.toLocaleString()} km
                    </TableCell>
                    <TableCell>
                      <Badge variant={
                        bus.status === 'pending' ? 'outline' :
                        bus.status === 'valued' ? 'secondary' : 'default'
                      }>
                        {bus.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {format(new Date(bus.created_at), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className="text-right">
                      {(bus.status === 'valued' || bus.status === 'sold') && busValuationMap.has(bus.id) ? (
                        <Link to={`/valuation/${busValuationMap.get(bus.id)}`} onClick={() => setShowAssetList(false)}>
                          <Button variant="outline" size="sm">
                            <Eye className="w-4 h-4 mr-1" />
                            View Report
                          </Button>
                        </Link>
                      ) : (
                        <Link to="/valuation" onClick={() => setShowAssetList(false)}>
                          <Button variant="outline" size="sm">
                            <FileText className="w-4 h-4 mr-1" />
                            Value
                          </Button>
                        </Link>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
                {filteredBuses.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      No assets found matching filters
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

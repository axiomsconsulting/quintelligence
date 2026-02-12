import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { 
  Brain, 
  Play, 
  CheckCircle2, 
  Clock, 
  TrendingUp, 
  Database, 
  Target,
  Loader2,
  Plus,
  BarChart3,
  AlertCircle,
  History,
  Zap,
  Settings2,
  Upload,
  Filter,
  Sparkles,
  Trash2,
  FlaskConical
} from "lucide-react";
import { useRolePermissions } from '@/hooks/useRolePermissions';
import { DeleteButton } from '@/components/admin/AdminDeleteControls';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { toast } from "sonner";
import { format } from "date-fns";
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
// BulkTrainingUpload removed - use Import Data tab in Model Hub instead
import { DataQualityFilter } from "@/components/training/DataQualityFilter";
import { BulkApplyCorrectionsDialog } from "@/components/training/BulkApplyCorrectionsDialog";
import { ResearchInsightsPanel } from "@/components/training/ResearchInsightsPanel";
import { validateDataset, type TrainingDataRecord, type ImputationSuggestion } from "@/lib/data-quality/validator";

export default function ModelTraining({ defaultTab }: { defaultTab?: string }) {
  const queryClient = useQueryClient();
  const [isTraining, setIsTraining] = useState(false);
  const [addDataDialogOpen, setAddDataDialogOpen] = useState(false);
  const [bulkCorrectionsOpen, setBulkCorrectionsOpen] = useState(false);
  const [trainingInsights, setTrainingInsights] = useState<string[]>([]);
  const [newTrainingData, setNewTrainingData] = useState({
    data_type: 'sale_outcome' as 'sale_outcome' | 'comparable' | 'manual_adjustment',
    make: '',
    model: '',
    year: '',
    mileage: '',
    condition_rating: '',
    predicted_price: '',
    actual_price: '',
    adjustment_reason: '',
    source: '',
  });

  const { data: modelVersions, isLoading: versionsLoading } = useQuery({
    queryKey: ["model-versions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("model_versions")
        .select("*")
        .order("version_number", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const { data: trainingData, isLoading: dataLoading } = useQuery({
    queryKey: ["training-data"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("training_data")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) throw error;
      return data;
    },
  });

  const { data: trainingJobs } = useQuery({
    queryKey: ["training-jobs"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("training_jobs")
        .select("*, model_versions(name, version_number)")
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) throw error;
      return data;
    },
  });

  const activeModel = modelVersions?.find(v => v.is_active);

  const startTrainingMutation = useMutation({
    mutationFn: async () => {
      setIsTraining(true);
      const { data, error } = await supabase.functions.invoke('train-model', {
        body: { action: 'start_training' }
      });
      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      // Invalidate model-related queries
      queryClient.invalidateQueries({ queryKey: ["model-versions"] });
      queryClient.invalidateQueries({ queryKey: ["training-jobs"] });
      
      // CRITICAL: Invalidate all valuation caches so new valuations use the updated model
      queryClient.invalidateQueries({ queryKey: ["valuation_logs"] });
      queryClient.invalidateQueries({ queryKey: ["recent-valuations"] });
      queryClient.invalidateQueries({ queryKey: ["valuation-recalc-stats"] });
      queryClient.invalidateQueries({ queryKey: ["valuation-history"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-valuations"] });
      
      setTrainingInsights(data.insights || []);
      toast.success(`Model v${data.modelVersion.version_number}.0 trained successfully`);
      setIsTraining(false);
    },
    onError: (error) => {
      console.error('Training error:', error);
      toast.error("Training failed: " + (error as Error).message);
      setIsTraining(false);
    },
  });

  const activateVersionMutation = useMutation({
    mutationFn: async (versionId: string) => {
      const { data, error } = await supabase.functions.invoke('train-model', {
        body: { action: 'activate_version', data: { versionId } }
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["model-versions"] });
      
      // Invalidate valuation caches when model version changes
      queryClient.invalidateQueries({ queryKey: ["valuation_logs"] });
      queryClient.invalidateQueries({ queryKey: ["recent-valuations"] });
      queryClient.invalidateQueries({ queryKey: ["valuation-recalc-stats"] });
      queryClient.invalidateQueries({ queryKey: ["valuation-history"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-valuations"] });
      
      toast.success("Model version activated - valuations will now use the new model");
    },
    onError: (error) => {
      toast.error("Failed to activate version");
    },
  });

  // Delete model version mutation
  const deleteModelVersionMutation = useMutation({
    mutationFn: async (versionId: string) => {
      // First delete related training_jobs to avoid FK constraint violation
      const { error: jobsError } = await supabase
        .from('training_jobs')
        .delete()
        .eq('model_version_id', versionId);
      if (jobsError) throw jobsError;

      // Then delete the model version
      const { error } = await supabase
        .from('model_versions')
        .delete()
        .eq('id', versionId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["model-versions"] });
      toast.success("Model version deleted");
    },
    onError: (error) => {
      toast.error("Failed to delete model version: " + (error as Error).message);
    },
  });

  const { canPerformDestructiveActions } = useRolePermissions();

  const addTrainingDataMutation = useMutation({
    mutationFn: async (data: typeof newTrainingData) => {
      const { error } = await supabase.from("training_data").insert({
        data_type: data.data_type,
        make: data.make || null,
        model: data.model || null,
        year: data.year ? parseInt(data.year) : null,
        mileage: data.mileage ? parseInt(data.mileage) : null,
        condition_rating: data.condition_rating ? parseInt(data.condition_rating) : null,
        predicted_price: data.predicted_price ? parseFloat(data.predicted_price) : null,
        actual_price: data.actual_price ? parseFloat(data.actual_price) : null,
        adjustment_reason: data.adjustment_reason || null,
        source: data.source || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["training-data"] });
      setAddDataDialogOpen(false);
      setNewTrainingData({
        data_type: 'sale_outcome',
        make: '',
        model: '',
        year: '',
        mileage: '',
        condition_rating: '',
        predicted_price: '',
        actual_price: '',
        adjustment_reason: '',
        source: '',
      });
      toast.success("Training data added");
    },
    onError: (error) => {
      toast.error("Failed to add training data");
    },
  });

  const dataTypeCounts = {
    sale_outcome: trainingData?.filter(d => d.data_type === 'sale_outcome').length || 0,
    comparable: trainingData?.filter(d => d.data_type === 'comparable').length || 0,
    manual_adjustment: trainingData?.filter(d => d.data_type === 'manual_adjustment').length || 0,
  };

  // Calculate ML readiness stats and records with imputations
  const { dataQualityStats, recordsWithImputations } = useMemo(() => {
    if (!trainingData || trainingData.length === 0) {
      return { 
        dataQualityStats: { mlReady: 0, badData: 0, totalRecords: 0 },
        recordsWithImputations: []
      };
    }
    const result = validateDataset(trainingData as TrainingDataRecord[]);
    
    // Get records that have imputation suggestions
    const withImputations = result.records
      .filter(r => r.validation.imputations.length > 0)
      .map(r => ({
        record: r.record,
        imputations: r.validation.imputations
      }));
    
    return {
      dataQualityStats: {
        mlReady: result.mlReadyCount,
        badData: result.totalRecords - result.mlReadyCount,
        totalRecords: result.totalRecords,
      },
      recordsWithImputations: withImputations
    };
  }, [trainingData]);

  // Handler for bulk applying corrections
  const handleBulkApplyCorrections = async (
    updates: Array<{ recordId: string; imputations: ImputationSuggestion[] }>
  ) => {
    for (const update of updates) {
      const updateData: Record<string, unknown> = {};
      update.imputations.forEach(imp => {
        updateData[imp.field] = imp.suggestedValue;
      });
      
      const { error } = await supabase
        .from('training_data')
        .update(updateData)
        .eq('id', update.recordId);
      
      if (error) throw error;
    }
    
    queryClient.invalidateQueries({ queryKey: ['training-data'] });
  };

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title">Model Training</h1>
        <p className="page-description">
          Train and manage your valuation model with new data
        </p>
      </header>

      {/* Active Model Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-primary/10">
              <Brain className="w-5 h-5 text-primary" />
            </div>
            <span className="text-sm text-muted-foreground">Active Model</span>
          </div>
          <p className="text-2xl font-bold">{activeModel?.name || 'None'}</p>
          <p className="text-sm text-muted-foreground mt-1">
            {activeModel?.trained_at 
              ? `Trained ${format(new Date(activeModel.trained_at), "MMM d, yyyy")}`
              : 'Not trained yet'}
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-emerald-500/10">
              <Target className="w-5 h-5 text-emerald-500" />
            </div>
            <span className="text-sm text-muted-foreground">Accuracy Score</span>
          </div>
          <p className="text-2xl font-bold font-mono">
            {activeModel?.accuracy_score 
              ? `${(Number(activeModel.accuracy_score) * 100).toFixed(1)}%`
              : '-'}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            R² = {activeModel?.r_squared ? Number(activeModel.r_squared).toFixed(3) : '-'}
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-amber-500/10">
              <BarChart3 className="w-5 h-5 text-amber-500" />
            </div>
            <span className="text-sm text-muted-foreground">Error Metrics</span>
          </div>
          <p className="text-2xl font-bold font-mono">
            €{activeModel?.mae ? Number(activeModel.mae).toLocaleString() : '-'}
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            MAE • RMSE: €{activeModel?.rmse ? Number(activeModel.rmse).toLocaleString() : '-'}
          </p>
        </div>

        <div className="stat-card">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 rounded-lg bg-blue-500/10">
              <Database className="w-5 h-5 text-blue-500" />
            </div>
            <span className="text-sm text-muted-foreground">Training Data</span>
          </div>
          <p className="text-2xl font-bold font-mono">
            {dataQualityStats.mlReady}
            <span className="text-sm font-normal text-muted-foreground ml-1">
              / {dataQualityStats.totalRecords}
            </span>
          </p>
          <p className="text-sm text-muted-foreground mt-1">
            {dataQualityStats.badData > 0 ? (
              <span className="text-destructive">{dataQualityStats.badData} excluded (bad data)</span>
            ) : (
              'ML-ready data points'
            )}
          </p>
        </div>
      </div>

      {/* Training Action Card */}
      <div className="stat-card mb-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10">
              <Zap className="w-8 h-8 text-primary" />
            </div>
            <div>
              <h2 className="text-xl font-semibold">Train New Model</h2>
              <p className="text-muted-foreground mt-1">
                Use all available training data to create an improved model version
              </p>
              <div className="flex gap-4 mt-3">
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{dataTypeCounts.sale_outcome} Sale Outcomes</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{dataTypeCounts.comparable} Comparables</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{dataTypeCounts.manual_adjustment} Adjustments</Badge>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              onClick={() => setAddDataDialogOpen(true)}
              className="gap-2"
            >
              <Plus className="w-4 h-4" />
              Add Training Data
            </Button>
            <Button 
              onClick={() => startTrainingMutation.mutate()}
              disabled={isTraining || (trainingData?.length || 0) === 0}
              className="gap-2"
            >
              {isTraining ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Training...
                </>
              ) : (
                <>
                  <Play className="w-4 h-4" />
                  Start Training
                </>
              )}
            </Button>
          </div>
        </div>

        {isTraining && (
          <div className="mt-6 p-4 rounded-lg bg-muted/50">
            <div className="flex items-center gap-3 mb-3">
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
              <span className="font-medium">Training in progress...</span>
            </div>
            <Progress value={66} className="h-2" />
            <p className="text-sm text-muted-foreground mt-2">
              Analyzing {trainingData?.length || 0} data points with AI...
            </p>
          </div>
        )}

        {trainingInsights.length > 0 && !isTraining && (
          <div className="mt-6 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <h3 className="font-medium text-emerald-600 dark:text-emerald-400 mb-2">Training Insights</h3>
            <ul className="space-y-1">
              {trainingInsights.map((insight, i) => (
                <li key={i} className="text-sm text-foreground/80 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                  {insight}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Tabs for Data and History */}
      <Tabs defaultValue={defaultTab || "versions"} className="space-y-6">
        <TabsList>
          <TabsTrigger value="versions">Model Versions</TabsTrigger>
          <TabsTrigger value="data">Training Data</TabsTrigger>
          <TabsTrigger value="quality" className="gap-2">
            <Filter className="w-4 h-4" />
            Data Quality
          </TabsTrigger>
          <TabsTrigger value="history">Training History</TabsTrigger>
          <TabsTrigger value="research" className="gap-2">
            <FlaskConical className="w-4 h-4" />
            Research
          </TabsTrigger>
        </TabsList>

        {/* Model Versions Tab */}
        <TabsContent value="versions">
          <div className="stat-card">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 rounded-lg bg-primary/10">
                <History className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-lg font-semibold">Model Versions</h2>
            </div>

            {versionsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : modelVersions && modelVersions.length > 0 ? (
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>Version</TableHead>
                      <TableHead>Accuracy</TableHead>
                      <TableHead>MAE</TableHead>
                      <TableHead>R²</TableHead>
                      <TableHead>Data Points</TableHead>
                      <TableHead>Trained</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {modelVersions.map((version) => (
                      <TableRow key={version.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{version.name}</span>
                            {version.is_active && (
                              <Badge variant="default" className="text-xs">Active</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono">
                          {version.accuracy_score 
                            ? `${(Number(version.accuracy_score) * 100).toFixed(1)}%`
                            : '-'}
                        </TableCell>
                        <TableCell className="font-mono">
                          €{version.mae ? Number(version.mae).toLocaleString() : '-'}
                        </TableCell>
                        <TableCell className="font-mono">
                          {version.r_squared ? Number(version.r_squared).toFixed(3) : '-'}
                        </TableCell>
                        <TableCell>{version.training_data_count}</TableCell>
                        <TableCell className="text-muted-foreground">
                          {version.trained_at 
                            ? format(new Date(version.trained_at), "MMM d, HH:mm")
                            : '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            {!version.is_active && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => activateVersionMutation.mutate(version.id)}
                                >
                                  Activate
                                </Button>
                                {canPerformDestructiveActions && (
                                  <DeleteButton
                                    itemId={version.id}
                                    itemName={version.name}
                                    onDelete={async (id) => {
                                      await deleteModelVersionMutation.mutateAsync(id);
                                    }}
                                  />
                                )}
                              </>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Brain className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No model versions yet</p>
                <p className="text-sm">Train your first model to get started</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Training Data Tab */}
        <TabsContent value="data">
          <div className="stat-card">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Database className="w-5 h-5 text-primary" />
                </div>
                <h2 className="text-lg font-semibold">Training Data</h2>
              </div>
              <Button variant="outline" onClick={() => setAddDataDialogOpen(true)} className="gap-2">
                <Plus className="w-4 h-4" />
                Add Data
              </Button>
            </div>

            {dataLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : trainingData && trainingData.length > 0 ? (
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead>Type</TableHead>
                      <TableHead>Vehicle</TableHead>
                      <TableHead>Predicted</TableHead>
                      <TableHead>Actual</TableHead>
                      <TableHead>Difference</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {trainingData.map((item) => {
                      const diff = item.actual_price && item.predicted_price
                        ? Number(item.actual_price) - Number(item.predicted_price)
                        : null;
                      return (
                        <TableRow key={item.id}>
                          <TableCell>
                            <Badge variant={
                              item.data_type === 'sale_outcome' ? 'default' :
                              item.data_type === 'comparable' ? 'secondary' : 'outline'
                            }>
                              {item.data_type.replace('_', ' ')}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {item.year} {item.make} {item.model}
                          </TableCell>
                          <TableCell className="font-mono">
                            €{item.predicted_price ? Number(item.predicted_price).toLocaleString() : '-'}
                          </TableCell>
                          <TableCell className="font-mono">
                            €{item.actual_price ? Number(item.actual_price).toLocaleString() : '-'}
                          </TableCell>
                          <TableCell className={`font-mono ${
                            diff && diff > 0 ? 'text-emerald-500' : 
                            diff && diff < 0 ? 'text-red-500' : ''
                          }`}>
                            {diff ? `${diff > 0 ? '+' : ''}€${diff.toLocaleString()}` : '-'}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {item.source || '-'}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {format(new Date(item.created_at), "MMM d")}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Database className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No training data yet</p>
                <p className="text-sm">Add sale outcomes, comparables, or manual adjustments</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Data Quality Tab */}
        <TabsContent value="quality">
          <div className="stat-card">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Filter className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold">Data Quality & Filtering</h2>
                  <p className="text-sm text-muted-foreground">
                    View data quality issues, filter out bad data from ML training, and review system-suggested corrections
                  </p>
                </div>
              </div>
              
              {recordsWithImputations.length > 0 && (
                <Button 
                  onClick={() => setBulkCorrectionsOpen(true)}
                  className="gap-2"
                  variant="outline"
                >
                  <Sparkles className="w-4 h-4" />
                  Bulk Apply Corrections
                  <Badge variant="secondary" className="ml-1">
                    {recordsWithImputations.length}
                  </Badge>
                </Button>
              )}
            </div>

            {dataLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : trainingData && trainingData.length > 0 ? (
              <DataQualityFilter 
                data={trainingData as TrainingDataRecord[]}
                showImputations={true}
                onApplyImputations={async (recordId, imputations) => {
                  try {
                    const updates: Record<string, unknown> = {};
                    imputations.forEach(imp => {
                      updates[imp.field] = imp.suggestedValue;
                    });
                    
                    const { error } = await supabase
                      .from('training_data')
                      .update(updates)
                      .eq('id', recordId);
                    
                    if (error) throw error;
                    
                    queryClient.invalidateQueries({ queryKey: ['training-data'] });
                    toast.success('Data corrections applied successfully');
                  } catch (error) {
                    console.error('Error applying imputations:', error);
                    toast.error('Failed to apply corrections');
                  }
                }}
              />
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <Database className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No training data to analyze</p>
                <p className="text-sm">Import data first to see quality analysis</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Training History Tab */}
        <TabsContent value="history">
          <div className="stat-card">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 rounded-lg bg-primary/10">
                <Clock className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-lg font-semibold">Training History</h2>
            </div>

            {trainingJobs && trainingJobs.length > 0 ? (
              <div className="space-y-4">
                {trainingJobs.map((job) => (
                  <div 
                    key={job.id}
                    className="flex items-center justify-between p-4 rounded-lg bg-muted/50"
                  >
                    <div className="flex items-center gap-4">
                      {job.status === 'completed' ? (
                        <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                      ) : job.status === 'running' ? (
                        <Loader2 className="w-6 h-6 text-primary animate-spin" />
                      ) : job.status === 'failed' ? (
                        <AlertCircle className="w-6 h-6 text-red-500" />
                      ) : (
                        <Clock className="w-6 h-6 text-muted-foreground" />
                      )}
                      <div>
                        <p className="font-medium">
                          {(job.model_versions as { name: string })?.name || 'Unknown Model'}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {job.data_points_used} data points used
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge variant={
                        job.status === 'completed' ? 'default' :
                        job.status === 'running' ? 'secondary' :
                        job.status === 'failed' ? 'destructive' : 'outline'
                      }>
                        {job.status}
                      </Badge>
                      <p className="text-sm text-muted-foreground mt-1">
                        {job.completed_at 
                          ? format(new Date(job.completed_at), "MMM d, HH:mm")
                          : job.started_at 
                            ? format(new Date(job.started_at), "MMM d, HH:mm")
                            : '-'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <History className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No training jobs yet</p>
                <p className="text-sm">Start a training to see history here</p>
              </div>
            )}
          </div>
        </TabsContent>

        {/* Research Tab */}
        <TabsContent value="research">
          <ResearchInsightsPanel />
        </TabsContent>
      </Tabs>

      {/* Add Training Data Dialog */}
      <Dialog open={addDataDialogOpen} onOpenChange={setAddDataDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Training Data</DialogTitle>
            <DialogDescription>
              Add new data to improve model accuracy
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label>Data Type</Label>
              <Select
                value={newTrainingData.data_type}
                onValueChange={(value) => setNewTrainingData(prev => ({ 
                  ...prev, 
                  data_type: value as typeof prev.data_type 
                }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="sale_outcome">Actual Sale Outcome</SelectItem>
                  <SelectItem value="comparable">New Comparable Sale</SelectItem>
                  <SelectItem value="manual_adjustment">Manual Adjustment</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Make</Label>
                <Input
                  placeholder="Mercedes-Benz"
                  value={newTrainingData.make}
                  onChange={(e) => setNewTrainingData(prev => ({ ...prev, make: e.target.value }))}
                />
              </div>
              <div>
                <Label>Model</Label>
                <Input
                  placeholder="Tourismo"
                  value={newTrainingData.model}
                  onChange={(e) => setNewTrainingData(prev => ({ ...prev, model: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <Label>Year</Label>
                <Input
                  type="number"
                  placeholder="2019"
                  value={newTrainingData.year}
                  onChange={(e) => setNewTrainingData(prev => ({ ...prev, year: e.target.value }))}
                />
              </div>
              <div>
                <Label>Mileage</Label>
                <Input
                  type="number"
                  placeholder="285000"
                  value={newTrainingData.mileage}
                  onChange={(e) => setNewTrainingData(prev => ({ ...prev, mileage: e.target.value }))}
                />
              </div>
              <div>
                <Label>Condition (1-10)</Label>
                <Input
                  type="number"
                  min="1"
                  max="10"
                  placeholder="8"
                  value={newTrainingData.condition_rating}
                  onChange={(e) => setNewTrainingData(prev => ({ ...prev, condition_rating: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Predicted Price (€)</Label>
                <Input
                  type="number"
                  placeholder="85000"
                  value={newTrainingData.predicted_price}
                  onChange={(e) => setNewTrainingData(prev => ({ ...prev, predicted_price: e.target.value }))}
                />
              </div>
              <div>
                <Label>Actual Price (€)</Label>
                <Input
                  type="number"
                  placeholder="82000"
                  value={newTrainingData.actual_price}
                  onChange={(e) => setNewTrainingData(prev => ({ ...prev, actual_price: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <Label>Source</Label>
              <Input
                placeholder="e.g., Auction, Private Sale, Truckscout24"
                value={newTrainingData.source}
                onChange={(e) => setNewTrainingData(prev => ({ ...prev, source: e.target.value }))}
              />
            </div>

            {newTrainingData.data_type === 'manual_adjustment' && (
              <div>
                <Label>Adjustment Reason</Label>
                <Textarea
                  placeholder="Explain why this adjustment was made..."
                  value={newTrainingData.adjustment_reason}
                  onChange={(e) => setNewTrainingData(prev => ({ ...prev, adjustment_reason: e.target.value }))}
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDataDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => addTrainingDataMutation.mutate(newTrainingData)}
              disabled={addTrainingDataMutation.isPending}
            >
              {addTrainingDataMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Adding...
                </>
              ) : (
                'Add Data'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk Apply Corrections Dialog */}
      <BulkApplyCorrectionsDialog
        open={bulkCorrectionsOpen}
        onOpenChange={setBulkCorrectionsOpen}
        recordsWithImputations={recordsWithImputations}
        onApply={handleBulkApplyCorrections}
      />
    </div>
  );
}

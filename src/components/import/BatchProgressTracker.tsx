import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Loader2, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  Database,
  Zap,
  TrendingUp
} from 'lucide-react';

export interface BatchProgress {
  currentBatch: number;
  totalBatches: number;
  processedRows: number;
  totalRows: number;
  successCount: number;
  errorCount: number;
  skippedCount: number;
  currentAction: string;
  startTime: Date;
  batchStartTime: Date;
}

interface BatchProgressTrackerProps {
  progress: BatchProgress;
  isProcessing: boolean;
}

export function BatchProgressTracker({ progress, isProcessing }: BatchProgressTrackerProps) {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (!isProcessing) return;
    
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - progress.startTime.getTime()) / 1000));
    }, 1000);

    return () => clearInterval(interval);
  }, [isProcessing, progress.startTime]);

  const percentComplete = useMemo(() => {
    if (progress.totalRows === 0) return 0;
    return Math.round((progress.processedRows / progress.totalRows) * 100);
  }, [progress.processedRows, progress.totalRows]);

  const estimatedTimeRemaining = useMemo(() => {
    if (progress.processedRows === 0 || elapsedSeconds === 0) return null;
    
    const rowsPerSecond = progress.processedRows / elapsedSeconds;
    const remainingRows = progress.totalRows - progress.processedRows;
    const remainingSeconds = Math.ceil(remainingRows / rowsPerSecond);
    
    return remainingSeconds;
  }, [progress.processedRows, progress.totalRows, elapsedSeconds]);

  const formatTime = (seconds: number): string => {
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (minutes < 60) return `${minutes}m ${secs}s`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const processingRate = useMemo(() => {
    if (elapsedSeconds === 0) return 0;
    return Math.round((progress.processedRows / elapsedSeconds) * 10) / 10;
  }, [progress.processedRows, elapsedSeconds]);

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {isProcessing ? (
              <Loader2 className="w-5 h-5 animate-spin text-primary" />
            ) : percentComplete === 100 ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            ) : (
              <XCircle className="w-5 h-5 text-destructive" />
            )}
            <span>Batch Processing</span>
          </div>
          <Badge variant={isProcessing ? 'default' : percentComplete === 100 ? 'secondary' : 'destructive'}>
            {isProcessing ? 'Processing...' : percentComplete === 100 ? 'Complete' : 'Cancelled'}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Main Progress Bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Overall Progress</span>
            <span className="font-mono font-medium">{percentComplete}%</span>
          </div>
          <Progress value={percentComplete} className="h-3" />
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{progress.processedRows.toLocaleString()} / {progress.totalRows.toLocaleString()} rows</span>
            <span>Batch {progress.currentBatch} of {progress.totalBatches}</span>
          </div>
        </div>

        {/* Current Action */}
        <div className="p-3 rounded-lg bg-muted/50">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium">Current Action</span>
          </div>
          <p className="text-sm text-muted-foreground mt-1">{progress.currentAction}</p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center p-3 rounded-lg bg-emerald-500/10">
            <CheckCircle2 className="w-5 h-5 text-emerald-500 mx-auto mb-1" />
            <p className="text-lg font-bold font-mono text-emerald-600">{progress.successCount.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Successful</p>
          </div>
          <div className="text-center p-3 rounded-lg bg-destructive/10">
            <XCircle className="w-5 h-5 text-destructive mx-auto mb-1" />
            <p className="text-lg font-bold font-mono text-destructive">{progress.errorCount.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Errors</p>
          </div>
          <div className="text-center p-3 rounded-lg bg-amber-500/10">
            <Database className="w-5 h-5 text-amber-500 mx-auto mb-1" />
            <p className="text-lg font-bold font-mono text-amber-600">{progress.skippedCount.toLocaleString()}</p>
            <p className="text-xs text-muted-foreground">Skipped</p>
          </div>
          <div className="text-center p-3 rounded-lg bg-primary/10">
            <TrendingUp className="w-5 h-5 text-primary mx-auto mb-1" />
            <p className="text-lg font-bold font-mono">{processingRate}</p>
            <p className="text-xs text-muted-foreground">Rows/sec</p>
          </div>
        </div>

        <Separator />

        {/* Time Stats */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-muted-foreground" />
            <span className="text-sm text-muted-foreground">Time Elapsed</span>
          </div>
          <span className="font-mono font-medium">{formatTime(elapsedSeconds)}</span>
        </div>

        {estimatedTimeRemaining !== null && isProcessing && (
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" />
              <span className="text-sm text-muted-foreground">Est. Remaining</span>
            </div>
            <span className="font-mono font-medium text-primary">{formatTime(estimatedTimeRemaining)}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

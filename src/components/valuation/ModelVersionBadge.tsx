import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Brain, Loader2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { format } from "date-fns";

interface ModelVersionBadgeProps {
  className?: string;
  showDetails?: boolean;
}

export function ModelVersionBadge({ className, showDetails = false }: ModelVersionBadgeProps) {
  const { data: activeModel, isLoading } = useQuery({
    queryKey: ["active-model-version"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("model_versions")
        .select("*")
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 60000, // Cache for 1 minute
  });

  if (isLoading) {
    return (
      <Badge variant="outline" className={className}>
        <Loader2 className="w-3 h-3 mr-1 animate-spin" />
        Loading...
      </Badge>
    );
  }

  if (!activeModel) {
    return (
      <Badge variant="outline" className={`text-muted-foreground ${className}`}>
        <Brain className="w-3 h-3 mr-1" />
        No Model
      </Badge>
    );
  }

  const accuracyPercent = activeModel.accuracy_score 
    ? `${(Number(activeModel.accuracy_score) * 100).toFixed(0)}%` 
    : 'N/A';

  if (showDetails) {
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        <Badge variant="secondary" className="gap-1.5 px-2.5 py-1">
          <Brain className="w-3.5 h-3.5 text-primary" />
          <span className="font-medium">{activeModel.name}</span>
        </Badge>
        <span className="text-xs text-muted-foreground">
          Accuracy: {accuracyPercent} • 
          Trained: {activeModel.trained_at 
            ? format(new Date(activeModel.trained_at), "MMM d, yyyy")
            : 'Never'}
        </span>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant="outline" className={`gap-1 cursor-help ${className}`}>
            <Brain className="w-3 h-3 text-primary" />
            {activeModel.name}
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          <div className="space-y-1.5">
            <p className="font-medium">{activeModel.name}</p>
            <div className="text-xs space-y-0.5 text-muted-foreground">
              <p>Accuracy: {accuracyPercent}</p>
              <p>MAE: €{activeModel.mae ? Number(activeModel.mae).toLocaleString() : 'N/A'}</p>
              <p>R²: {activeModel.r_squared ? Number(activeModel.r_squared).toFixed(3) : 'N/A'}</p>
              <p>Training Data: {activeModel.training_data_count} records</p>
              {activeModel.trained_at && (
                <p>Last Trained: {format(new Date(activeModel.trained_at), "MMM d, yyyy 'at' HH:mm")}</p>
              )}
            </div>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

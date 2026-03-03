import { useState } from "react";
import { useTranslation } from "@/contexts/TranslationContext";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Loader2, Sparkles, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import type { TrainingDataRecord, ImputationSuggestion } from "@/lib/data-quality/validator";

interface RecordWithImputations {
  record: TrainingDataRecord;
  imputations: ImputationSuggestion[];
}

interface BulkApplyCorrectionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recordsWithImputations: RecordWithImputations[];
  onApply: (updates: Array<{ recordId: string; imputations: ImputationSuggestion[] }>) => Promise<void>;
}

export function BulkApplyCorrectionsDialog({
  open,
  onOpenChange,
  recordsWithImputations,
  onApply,
}: BulkApplyCorrectionsDialogProps) {
  const { t } = useTranslation();
  const [selectedRecords, setSelectedRecords] = useState<Set<string>>(
    new Set(recordsWithImputations.map((r) => r.record.id))
  );
  const [isApplying, setIsApplying] = useState(false);

  const toggleRecord = (id: string) => {
    const newSelected = new Set(selectedRecords);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedRecords(newSelected);
  };

  const toggleAll = () => {
    if (selectedRecords.size === recordsWithImputations.length) {
      setSelectedRecords(new Set());
    } else {
      setSelectedRecords(new Set(recordsWithImputations.map((r) => r.record.id)));
    }
  };

  const handleApply = async () => {
    if (selectedRecords.size === 0) {
      toast.error("No records selected");
      return;
    }

    setIsApplying(true);
    try {
      const updates = recordsWithImputations
        .filter((r) => selectedRecords.has(r.record.id))
        .map((r) => ({
          recordId: r.record.id,
          imputations: r.imputations,
        }));

      await onApply(updates);
      toast.success(`Applied corrections to ${updates.length} records`);
      onOpenChange(false);
    } catch (error) {
      console.error("Bulk apply error:", error);
      toast.error("Failed to apply corrections");
    } finally {
      setIsApplying(false);
    }
  };

  const totalImputations = recordsWithImputations.reduce(
    (sum, r) => sum + r.imputations.length,
    0
  );

  const selectedImputations = recordsWithImputations
    .filter((r) => selectedRecords.has(r.record.id))
    .reduce((sum, r) => sum + r.imputations.length, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            {t('bulkCorrections.title', 'Bulk Apply Corrections')}
          </DialogTitle>
          <DialogDescription>
            {t('bulkCorrections.description', 'Review and apply system-suggested corrections to multiple records at once.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4 p-4 bg-muted/30 rounded-lg">
            <div className="text-center">
              <p className="text-2xl font-bold font-mono">{recordsWithImputations.length}</p>
              <p className="text-xs text-muted-foreground">{t('bulkCorrections.recordsWithIssues', 'Records with issues')}</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold font-mono">{totalImputations}</p>
              <p className="text-xs text-muted-foreground">{t('bulkCorrections.totalCorrections', 'Total corrections')}</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold font-mono text-primary">{selectedRecords.size}</p>
              <p className="text-xs text-muted-foreground">{t('bulkCorrections.selectedToApply', 'Selected to apply')}</p>
            </div>
          </div>

          {/* Warning */}
          <div className="flex items-start gap-3 p-4 bg-amber-500/10 border border-amber-500/20 rounded-lg">
            <AlertTriangle className="w-5 h-5 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-medium text-amber-700 dark:text-amber-300">
                {t('bulkCorrections.reviewWarning', 'Review before applying')}
              </p>
              <p className="text-amber-600 dark:text-amber-400">
                {t('bulkCorrections.warningText', 'These are system-estimated values. While based on historical data and market patterns, they may not be perfectly accurate. Consider reviewing critical records individually.')}
              </p>
            </div>
          </div>

          {/* Select All */}
          <div className="flex items-center gap-2 px-2">
            <Checkbox
              id="select-all"
              checked={selectedRecords.size === recordsWithImputations.length}
              onCheckedChange={toggleAll}
            />
            <label htmlFor="select-all" className="text-sm cursor-pointer">
              {t('bulkCorrections.selectAll', 'Select all')} ({recordsWithImputations.length} {t('dataQuality.records', 'records')})
            </label>
          </div>

          {/* Records List */}
          <ScrollArea className="h-[300px] rounded-lg border">
            <div className="p-2 space-y-2">
              {recordsWithImputations.map(({ record, imputations }) => (
                <div
                  key={record.id}
                  className={`p-3 rounded-lg border transition-colors ${
                    selectedRecords.has(record.id)
                      ? "bg-primary/5 border-primary/30"
                      : "bg-card hover:bg-muted/50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <Checkbox
                      checked={selectedRecords.has(record.id)}
                      onCheckedChange={() => toggleRecord(record.id)}
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-medium truncate">
                          {record.year || "?"} {record.make || "Unknown"} {record.model || ""}
                        </span>
                        <Badge variant="outline" className="text-xs flex-shrink-0">
                          {imputations.length} fix{imputations.length > 1 ? "es" : ""}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        {imputations.map((imp, idx) => (
                          <div
                            key={idx}
                            className="text-xs flex items-center gap-2 text-muted-foreground"
                          >
                            <span className="capitalize font-medium">{imp.field}:</span>
                            <span className="line-through text-destructive">
                              {imp.currentValue === null || imp.currentValue === undefined
                                ? "Missing"
                                : String(imp.currentValue)}
                            </span>
                            <span>→</span>
                            <span className="text-emerald-600 font-medium">
                              {imp.field === "actual_price"
                                ? `€${(imp.suggestedValue as number).toLocaleString()}`
                                : imp.field === "mileage"
                                ? `${(imp.suggestedValue as number).toLocaleString()} km`
                                : String(imp.suggestedValue)}
                            </span>
                            <span className="text-muted-foreground/50">
                              ({Math.round(imp.confidence * 100)}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isApplying}>
            Cancel
          </Button>
          <Button
            onClick={handleApply}
            disabled={isApplying || selectedRecords.size === 0}
            className="gap-2"
          >
            {isApplying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Applying...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Apply {selectedImputations} Corrections
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

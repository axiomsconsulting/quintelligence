import { useState, useMemo } from "react";
import { usePagination } from "@/hooks/usePagination";
import { PaginationControls } from "@/components/ui/PaginationControls";
import { useTranslation } from "@/contexts/TranslationContext";
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Filter,
  Eye,
  EyeOff,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Ban,
  Info,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  validateDataset,
  type TrainingDataRecord,
  type DataQualityResult,
  type ImputationSuggestion,
} from "@/lib/data-quality/validator";

interface DataQualityFilterProps {
  data: TrainingDataRecord[];
  onFilterChange?: (filteredData: TrainingDataRecord[]) => void;
  showImputations?: boolean;
  onApplyImputations?: (
    recordId: string,
    imputations: ImputationSuggestion[]
  ) => void;
}

export function DataQualityFilter({
  data,
  onFilterChange,
  showImputations = true,
  onApplyImputations,
}: DataQualityFilterProps) {
  const { t } = useTranslation();
  const [showOnlyMLReady, setShowOnlyMLReady] = useState(false);
  const [showOnlyBadData, setShowOnlyBadData] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  // Validate all data
  const validationResult = useMemo(() => validateDataset(data), [data]);

  // Filter data based on toggle
  const filteredRecords = useMemo(() => {
    let records = validationResult.records;
    if (showOnlyMLReady) {
      records = records.filter((r) => r.validation.isMLReady);
    }
    if (showOnlyBadData) {
      records = records.filter((r) => !r.validation.isMLReady);
    }
    return records;
  }, [validationResult, showOnlyMLReady, showOnlyBadData]);

  const pagination = usePagination({ 
    items: filteredRecords, 
    pageSize: 8,
    resetDeps: [showOnlyMLReady, showOnlyBadData],
  });
  const paginatedRecords = pagination.paginatedItems;

  // Notify parent of filter changes
  useMemo(() => {
    if (onFilterChange) {
      onFilterChange(filteredRecords.map((r) => r.record));
    }
  }, [filteredRecords, onFilterChange]);

  const toggleRowExpanded = (id: string) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  const getSeverityIcon = (severity: "critical" | "warning" | "info") => {
    switch (severity) {
      case "critical":
        return <XCircle className="w-4 h-4 text-destructive" />;
      case "warning":
        return <AlertTriangle className="w-4 h-4 text-amber-500" />;
      case "info":
        return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const getStatusBadge = (validation: DataQualityResult) => {
    if (validation.isMLReady) {
      if (validation.issues.length === 0) {
        return (
          <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            ML Ready
          </Badge>
        );
      }
      return (
        <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20">
          <AlertTriangle className="w-3 h-3 mr-1" />
          Minor Issues
        </Badge>
      );
    }
    return (
      <Badge className="bg-destructive/10 text-destructive border-destructive/20">
        <Ban className="w-3 h-3 mr-1" />
        Not ML Ready
      </Badge>
    );
  };

  const badDataCount = validationResult.totalRecords - validationResult.mlReadyCount;
  const badDataPercent = validationResult.totalRecords > 0
    ? Math.round((badDataCount / validationResult.totalRecords) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg border bg-card">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Filter className="w-4 h-4" />
            {t('dataQuality.totalRecords', 'Total Records')}
          </div>
          <p className="text-2xl font-bold font-mono">
            {validationResult.totalRecords}
          </p>
        </div>

        <div className="p-4 rounded-lg border bg-emerald-500/5">
          <div className="flex items-center gap-2 text-sm text-emerald-600 mb-1">
            <CheckCircle2 className="w-4 h-4" />
            {t('dataQuality.mlReady', 'ML Ready')}
          </div>
          <p className="text-2xl font-bold font-mono text-emerald-600">
            {validationResult.mlReadyCount}
          </p>
        </div>

        <div className="p-4 rounded-lg border bg-destructive/5">
          <div className="flex items-center gap-2 text-sm text-destructive mb-1">
            <XCircle className="w-4 h-4" />
            {t('dataQuality.badData', 'Bad Data (Excluded)')}
          </div>
          <p className="text-2xl font-bold font-mono text-destructive">
            {badDataCount}
            <span className="text-sm font-normal ml-2">({badDataPercent}%)</span>
          </p>
        </div>

        <div className="p-4 rounded-lg border bg-card">
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
            <Sparkles className="w-4 h-4" />
            {t('dataQuality.avgQualityScore', 'Avg Quality Score')}
          </div>
          <div className="flex items-center gap-3">
            <p className="text-2xl font-bold font-mono">
              {validationResult.averageScore}%
            </p>
            <Progress value={validationResult.averageScore} className="flex-1 h-2" />
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center gap-6 p-4 rounded-lg border bg-muted/30">
        <div className="flex items-center space-x-2">
          <Switch
            id="ml-ready"
            checked={showOnlyMLReady}
            onCheckedChange={(checked) => {
              setShowOnlyMLReady(checked);
              if (checked) setShowOnlyBadData(false);
            }}
          />
          <Label htmlFor="ml-ready" className="flex items-center gap-2 cursor-pointer">
            <Eye className="w-4 h-4" />
            {t('dataQuality.showOnlyMLReady', 'Show Only ML-Ready Data')}
          </Label>
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            id="bad-data"
            checked={showOnlyBadData}
            onCheckedChange={(checked) => {
              setShowOnlyBadData(checked);
              if (checked) setShowOnlyMLReady(false);
            }}
          />
          <Label htmlFor="bad-data" className="flex items-center gap-2 cursor-pointer">
            <EyeOff className="w-4 h-4" />
            {t('dataQuality.showOnlyBadData', 'Show Only Bad Data (with suggestions)')}
          </Label>
        </div>

        <div className="ml-auto text-sm text-muted-foreground">
          {t('dataQuality.showing', 'Showing')} {filteredRecords.length} {t('dataQuality.of', 'of')} {validationResult.totalRecords} {t('dataQuality.records', 'records')}
        </div>
      </div>

      {/* Data Table */}
      <div className="rounded-lg border overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-10"></TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Make / Model</TableHead>
              <TableHead>Year</TableHead>
              <TableHead>Mileage</TableHead>
              <TableHead>Price</TableHead>
              <TableHead>Score</TableHead>
              <TableHead>Issues</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRecords.map(({ record, validation }) => (
              <>
                <TableRow
                  key={record.id}
                  className={`cursor-pointer transition-colors ${
                    !validation.isMLReady
                      ? "bg-destructive/5 hover:bg-destructive/10"
                      : validation.issues.length > 0
                      ? "bg-amber-500/5 hover:bg-amber-500/10"
                      : "hover:bg-muted/50"
                  }`}
                  onClick={() => toggleRowExpanded(record.id)}
                >
                  <TableCell>
                    {expandedRows.has(record.id) ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </TableCell>
                  <TableCell>{getStatusBadge(validation)}</TableCell>
                  <TableCell>
                    <div>
                      <span className="font-medium">{record.make || "—"}</span>
                      {record.model && (
                        <span className="text-muted-foreground"> / {record.model}</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className={!record.year ? "text-destructive" : ""}>
                    {record.year || "Missing"}
                  </TableCell>
                  <TableCell
                    className={
                      !record.mileage || record.mileage === 9999999
                        ? "text-destructive"
                        : ""
                    }
                  >
                    {record.mileage === 9999999
                      ? "Unknown"
                      : record.mileage
                      ? `${record.mileage.toLocaleString()} km`
                      : "Missing"}
                  </TableCell>
                  <TableCell
                    className={!record.actual_price ? "text-destructive" : "font-mono"}
                  >
                    {record.actual_price
                      ? `€${record.actual_price.toLocaleString()}`
                      : "Missing"}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">{validation.overallScore}%</span>
                      <Progress
                        value={validation.overallScore}
                        className="w-16 h-1.5"
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      {validation.issues.filter((i) => i.severity === "critical")
                        .length > 0 && (
                        <Tooltip>
                          <TooltipTrigger>
                            <Badge variant="destructive" className="text-xs">
                              {
                                validation.issues.filter(
                                  (i) => i.severity === "critical"
                                ).length
                              }{" "}
                              Critical
                            </Badge>
                          </TooltipTrigger>
                          <TooltipContent>
                            {validation.issues
                              .filter((i) => i.severity === "critical")
                              .map((i) => i.message)
                              .join(", ")}
                          </TooltipContent>
                        </Tooltip>
                      )}
                      {validation.issues.filter((i) => i.severity === "warning")
                        .length > 0 && (
                        <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20 text-xs">
                          {
                            validation.issues.filter(
                              (i) => i.severity === "warning"
                            ).length
                          }{" "}
                          Warning
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                </TableRow>

                {/* Expanded Details Row */}
                {expandedRows.has(record.id) && (
                  <TableRow key={`${record.id}-details`}>
                    <TableCell colSpan={8} className="bg-muted/30 p-0">
                      <Collapsible open={true}>
                        <CollapsibleContent>
                          <div className="p-4 space-y-4">
                            {/* Issues */}
                            {validation.issues.length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                                  Data Quality Issues
                                </h4>
                                <div className="space-y-2">
                                  {validation.issues.map((issue, idx) => (
                                    <div
                                      key={idx}
                                      className="flex items-start gap-2 text-sm p-2 rounded bg-background"
                                    >
                                      {getSeverityIcon(issue.severity)}
                                      <div>
                                        <span className="font-medium capitalize">
                                          {issue.field}:
                                        </span>{" "}
                                        {issue.message}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Imputation Suggestions */}
                            {showImputations &&
                              validation.imputations.length > 0 && (
                                <div>
                                  <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                                    <Lightbulb className="w-4 h-4 text-primary" />
                                    Suggested Corrections (System Assumptions)
                                  </h4>
                                  <div className="space-y-2">
                                    {validation.imputations.map((imp, idx) => (
                                      <div
                                        key={idx}
                                        className="flex items-start justify-between gap-4 p-3 rounded-lg bg-primary/5 border border-primary/10"
                                      >
                                        <div className="flex-1">
                                          <div className="flex items-center gap-2 mb-1">
                                            <span className="font-medium capitalize">
                                              {imp.field}
                                            </span>
                                            <Badge variant="outline" className="text-xs">
                                              {Math.round(imp.confidence * 100)}%
                                              confidence
                                            </Badge>
                                          </div>
                                          <div className="text-sm">
                                            <span className="text-destructive line-through mr-2">
                                              {imp.currentValue === null ||
                                              imp.currentValue === undefined
                                                ? "Missing"
                                                : imp.field === "actual_price" ||
                                                  imp.field === "mileage"
                                                ? typeof imp.currentValue === "number"
                                                  ? imp.currentValue.toLocaleString()
                                                  : String(imp.currentValue)
                                                : String(imp.currentValue)}
                                            </span>
                                            →
                                            <span className="text-emerald-600 ml-2 font-medium">
                                              {imp.field === "actual_price"
                                                ? `€${(
                                                    imp.suggestedValue as number
                                                  ).toLocaleString()}`
                                                : imp.field === "mileage"
                                                ? `${(
                                                    imp.suggestedValue as number
                                                  ).toLocaleString()} km`
                                                : String(imp.suggestedValue)}
                                            </span>
                                          </div>
                                          <p className="text-xs text-muted-foreground mt-1">
                                            {imp.reasoning}
                                          </p>
                                        </div>
                                        {onApplyImputations && (
                                          <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              onApplyImputations(record.id, [imp]);
                                            }}
                                          >
                                            Apply
                                          </Button>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                  {onApplyImputations &&
                                    validation.imputations.length > 1 && (
                                      <Button
                                        className="mt-3"
                                        size="sm"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onApplyImputations(
                                            record.id,
                                            validation.imputations
                                          );
                                        }}
                                      >
                                        <Sparkles className="w-4 h-4 mr-2" />
                                        Apply All Suggestions
                                      </Button>
                                    )}
                                </div>
                              )}

                            {validation.issues.length === 0 &&
                              validation.imputations.length === 0 && (
                                <div className="flex items-center gap-2 text-sm text-emerald-600">
                                  <CheckCircle2 className="w-4 h-4" />
                                  This record is complete and ready for ML training
                                </div>
                              )}
                          </div>
                        </CollapsibleContent>
                      </Collapsible>
                    </TableCell>
                  </TableRow>
                )}
              </>
            ))}
          </TableBody>
        </Table>

        {filteredRecords.length > 8 && (
          <div className="p-3">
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
              onGoToPage={pagination.goToPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}

import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Sparkles, CheckCircle2, XCircle, ChevronDown, ChevronUp, Eye } from "lucide-react";

interface CSVRow {
  [key: string]: string;
}

interface MLRelevantRowsPreviewProps {
  data: CSVRow[];
  onClose: () => void;
}

// ML-important attributes for bus valuations
const ML_IMPORTANT_FIELDS = [
  'euro_norm', 'euroNorm', 'EuroNorm',
  'height', 'Height',
  'kw', 'Kw', 'KW',
  'scrap_flg', 'scrapFlg', 'blocked',
  'condition_rating', 'conditionRating',
  'service_history', 'serviceHistory',
  'vin', 'VIN', 'Vin',
  'price', 'Price', 'gmv', 'total_price', 'actual_price',
];

interface RowAnalysis {
  rowIndex: number;
  row: CSVRow;
  score: number;
  isMLRelevant: boolean;
  hasVin: boolean;
  hasPrice: boolean;
  hasEuroNorm: boolean;
  hasCondition: boolean;
  reasons: string[];
}

export function MLRelevantRowsPreview({ data, onClose }: MLRelevantRowsPreviewProps) {
  const [showIncluded, setShowIncluded] = useState(true);
  const [showExcluded, setShowExcluded] = useState(true);

  const analysis = useMemo(() => {
    const included: RowAnalysis[] = [];
    const excluded: RowAnalysis[] = [];

    data.forEach((row, index) => {
      let score = 0;
      const reasons: string[] = [];

      // Check for ML-important fields with actual values
      ML_IMPORTANT_FIELDS.forEach((field) => {
        const value = row[field];
        if (value && value.trim() && value !== "0" && value !== "null" && value !== "undefined") {
          score++;
        }
      });

      // Has VIN for history lookup
      const hasVin = !!(row.vin || row.VIN || row.Vin);
      const vinValue = row.vin || row.VIN || row.Vin;
      if (hasVin && vinValue && vinValue.length >= 10) {
        score += 2;
        reasons.push(`VIN: ${vinValue.substring(0, 10)}...`);
      }

      // Has price data
      const priceField = row.price || row.Price || row.gmv || row.total_price || row.actual_price;
      const hasPrice = !!priceField;
      if (priceField) {
        const numPrice = parseFloat(String(priceField).replace(/[^\d.]/g, ""));
        if (numPrice > 0 && numPrice < 500000) {
          score += 3;
          reasons.push(`Price: €${numPrice.toLocaleString()}`);
        }
      }

      // Has Euro norm
      const euroNorm = row.euro_norm || row.euroNorm || row.EuroNorm;
      const hasEuroNorm = !!euroNorm;
      if (euroNorm) {
        score += 2;
        reasons.push(`Euro: ${euroNorm}`);
      }

      // Has condition data
      const condition = row.condition_rating || row.conditionRating || row.vehicle_condition;
      const hasCondition = !!condition;
      if (condition) {
        score += 2;
        reasons.push(`Condition: ${condition}`);
      }

      const isMLRelevant = score >= 5;
      const rowAnalysis: RowAnalysis = {
        rowIndex: index,
        row,
        score,
        isMLRelevant,
        hasVin,
        hasPrice,
        hasEuroNorm,
        hasCondition,
        reasons,
      };

      if (isMLRelevant) {
        included.push(rowAnalysis);
      } else {
        excluded.push(rowAnalysis);
      }
    });

    return { included, excluded };
  }, [data]);

  const renderRowTable = (rows: RowAnalysis[], maxRows = 10) => (
    <Table>
      <TableHeader>
        <TableRow className="bg-muted/50">
          <TableHead className="w-16">Row #</TableHead>
          <TableHead>Make / Model</TableHead>
          <TableHead>Year</TableHead>
          <TableHead className="text-center">VIN</TableHead>
          <TableHead className="text-center">Price</TableHead>
          <TableHead className="text-center">Euro</TableHead>
          <TableHead className="text-center">Condition</TableHead>
          <TableHead className="text-right">Score</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.slice(0, maxRows).map((analysis) => (
          <TableRow key={analysis.rowIndex}>
            <TableCell className="font-mono text-muted-foreground">
              {analysis.rowIndex + 1}
            </TableCell>
            <TableCell>
              <span className="font-medium">
                {analysis.row.make || analysis.row.Make || "—"}
              </span>
              {(analysis.row.model || analysis.row.Model) && (
                <span className="text-muted-foreground">
                  {" "}
                  / {analysis.row.model || analysis.row.Model}
                </span>
              )}
            </TableCell>
            <TableCell>
              {analysis.row.year || analysis.row.Year || analysis.row.registration_year || "—"}
            </TableCell>
            <TableCell className="text-center">
              {analysis.hasVin ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
              ) : (
                <XCircle className="w-4 h-4 text-muted-foreground/50 mx-auto" />
              )}
            </TableCell>
            <TableCell className="text-center">
              {analysis.hasPrice ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
              ) : (
                <XCircle className="w-4 h-4 text-muted-foreground/50 mx-auto" />
              )}
            </TableCell>
            <TableCell className="text-center">
              {analysis.hasEuroNorm ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
              ) : (
                <XCircle className="w-4 h-4 text-muted-foreground/50 mx-auto" />
              )}
            </TableCell>
            <TableCell className="text-center">
              {analysis.hasCondition ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
              ) : (
                <XCircle className="w-4 h-4 text-muted-foreground/50 mx-auto" />
              )}
            </TableCell>
            <TableCell className="text-right">
              <Badge
                variant={analysis.isMLRelevant ? "default" : "secondary"}
                className="font-mono"
              >
                {analysis.score}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Eye className="w-5 h-5" />
            ML-Relevant Rows Preview
          </CardTitle>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close Preview
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 rounded-lg border bg-emerald-500/5">
            <div className="flex items-center gap-2 text-sm text-emerald-600 mb-1">
              <Sparkles className="w-4 h-4" />
              Will Import
            </div>
            <p className="text-2xl font-bold font-mono text-emerald-600">
              {analysis.included.length}
            </p>
          </div>
          <div className="p-4 rounded-lg border bg-destructive/5">
            <div className="flex items-center gap-2 text-sm text-destructive mb-1">
              <XCircle className="w-4 h-4" />
              Will Skip
            </div>
            <p className="text-2xl font-bold font-mono text-destructive">
              {analysis.excluded.length}
            </p>
          </div>
          <div className="p-4 rounded-lg border">
            <p className="text-sm text-muted-foreground mb-1">Inclusion Rate</p>
            <p className="text-2xl font-bold font-mono">
              {data.length > 0
                ? `${Math.round((analysis.included.length / data.length) * 100)}%`
                : "0%"}
            </p>
          </div>
          <div className="p-4 rounded-lg border">
            <p className="text-sm text-muted-foreground mb-1">Min Score Required</p>
            <p className="text-2xl font-bold font-mono">5</p>
          </div>
        </div>

        {/* Included Rows */}
        <Collapsible open={showIncluded} onOpenChange={setShowIncluded}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Rows to Import ({analysis.included.length})
              </span>
              {showIncluded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="rounded-lg border overflow-hidden mt-2">
              {renderRowTable(analysis.included, 15)}
              {analysis.included.length > 15 && (
                <div className="p-3 text-center text-sm text-muted-foreground bg-muted/30">
                  ...and {analysis.included.length - 15} more rows
                </div>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Excluded Rows */}
        <Collapsible open={showExcluded} onOpenChange={setShowExcluded}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between">
              <span className="flex items-center gap-2">
                <XCircle className="w-4 h-4 text-destructive" />
                Rows to Skip ({analysis.excluded.length})
              </span>
              {showExcluded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="rounded-lg border overflow-hidden mt-2">
              {renderRowTable(analysis.excluded, 10)}
              {analysis.excluded.length > 10 && (
                <div className="p-3 text-center text-sm text-muted-foreground bg-muted/30">
                  ...and {analysis.excluded.length - 10} more rows will be skipped
                </div>
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </CardContent>
    </Card>
  );
}

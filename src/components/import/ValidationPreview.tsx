import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Info,
  TrendingUp,
  AlertCircle,
  Filter,
  Ban,
  Eye,
  EyeOff
} from 'lucide-react';
import {
  validateDataset,
  type TrainingDataRecord,
} from '@/lib/data-quality/validator';

interface CSVRow {
  [key: string]: string;
}

interface ValidationWarning {
  type: 'error' | 'warning' | 'info';
  field: string;
  message: string;
  affectedRows: number;
  examples: string[];
}

interface ValidationStats {
  totalRows: number;
  validRows: number;
  rowsWithWarnings: number;
  rowsWithErrors: number;
  completeness: number;
  warnings: ValidationWarning[];
  mlReadyRows: number;
  excludedRows: number;
}

interface ValidationPreviewProps {
  data: CSVRow[];
  headers: string[];
  importType: 'historical' | 'training';
  onFilterChange?: (filteredRows: number[]) => void;
}

export function ValidationPreview({ data, headers, importType, onFilterChange }: ValidationPreviewProps) {
  const [showExcluded, setShowExcluded] = useState(false);

  const validation = useMemo((): ValidationStats => {
    const warnings: ValidationWarning[] = [];
    let validRows = 0;
    let rowsWithWarnings = 0;
    let rowsWithErrors = 0;

    // Track field statistics
    const fieldStats: Record<string, { filled: number; invalid: number; examples: string[] }> = {};
    headers.forEach(h => {
      fieldStats[h] = { filled: 0, invalid: 0, examples: [] };
    });

    // Required fields by import type
    const requiredFields = importType === 'historical' 
      ? ['brand', 'make', 'model']
      : ['data_type', 'actual_price'];

    // Analyze each row
    data.forEach((row, idx) => {
      let hasError = false;
      let hasWarning = false;

      headers.forEach(header => {
        const value = row[header];
        if (value && value.trim()) {
          fieldStats[header].filled++;
          if (fieldStats[header].examples.length < 3) {
            fieldStats[header].examples.push(value.slice(0, 30));
          }
        }
      });

      // Check required fields
      const hasBrandOrMake = row.brand || row.make || row.Brand || row.Make;
      const hasModel = row.model || row.Model;
      
      if (importType === 'historical') {
        if (!hasBrandOrMake || !hasModel) {
          hasError = true;
        }
      } else {
        const hasPrice = row.actual_price || row.actualPrice;
        if (!hasPrice) {
          hasError = true;
        }
      }

      // Check for suspicious values
      const mileage = row.km || row.mileage || row.Km;
      if (mileage && mileage.includes('9999999')) {
        hasWarning = true;
      }

      const price = row.price || row.Price || row.actual_price;
      if (price) {
        const numPrice = parseFloat(price.replace(/[^\\d.]/g, ''));
        if (numPrice === 0) hasWarning = true;
        if (numPrice > 500000) hasWarning = true;
      }

      if (hasError) rowsWithErrors++;
      else if (hasWarning) rowsWithWarnings++;
      else validRows++;
    });

    // Generate warnings based on analysis
    // Missing required fields
    const brandFill = (fieldStats['brand']?.filled || 0) + (fieldStats['make']?.filled || 0) + 
                      (fieldStats['Brand']?.filled || 0) + (fieldStats['Make']?.filled || 0);
    if (importType === 'historical' && brandFill < data.length * 0.9) {
      warnings.push({
        type: 'error',
        field: 'brand/make',
        message: 'Brand/Make is required for historical data',
        affectedRows: data.length - brandFill,
        examples: ['Missing in rows without brand/make']
      });
    }

    // Unknown mileage values
    const unknownMileageCount = data.filter(r => {
      const m = r.km || r.mileage || r.Km;
      return m && m.includes('9999999');
    }).length;
    if (unknownMileageCount > 0) {
      warnings.push({
        type: 'warning',
        field: 'mileage',
        message: '9,999,999 placeholder values detected (treated as "unknown")',
        affectedRows: unknownMileageCount,
        examples: ['9999999 → Unknown mileage category']
      });
    }

    // Missing mileage - critical for ML
    const missingMileageCount = data.filter(r => {
      const m = r.km || r.mileage || r.Km;
      return !m || m.trim() === '';
    }).length;
    if (missingMileageCount > data.length * 0.1) {
      warnings.push({
        type: 'error',
        field: 'mileage',
        message: 'Missing mileage data - critical for valuations',
        affectedRows: missingMileageCount,
        examples: ['Rows without mileage will be excluded from ML training']
      });
    }

    // Zero prices
    const zeroPriceCount = data.filter(r => {
      const p = r.price || r.Price || r.actual_price;
      return p && parseFloat(p.replace(/[^\\d.]/g, '')) === 0;
    }).length;
    if (zeroPriceCount > 0) {
      warnings.push({
        type: 'warning',
        field: 'price',
        message: 'Zero price values will be skipped',
        affectedRows: zeroPriceCount,
        examples: ['€0 entries will not create auction records']
      });
    }

    // Missing prices - critical for ML
    const missingPriceCount = data.filter(r => {
      const p = r.price || r.Price || r.actual_price || r.gmv || r.final_price;
      return !p || p.trim() === '';
    }).length;
    if (missingPriceCount > 0) {
      warnings.push({
        type: 'error',
        field: 'price',
        message: 'Missing price data - required for ML training',
        affectedRows: missingPriceCount,
        examples: ['Rows without prices cannot be used for model training']
      });
    }

    // Very high prices
    const highPriceCount = data.filter(r => {
      const p = r.price || r.Price || r.actual_price;
      return p && parseFloat(p.replace(/[^\\d.]/g, '')) > 500000;
    }).length;
    if (highPriceCount > 0) {
      warnings.push({
        type: 'info',
        field: 'price',
        message: 'Unusually high prices detected (>€500k)',
        affectedRows: highPriceCount,
        examples: ['Verify these are not data entry errors']
      });
    }

    // Euro norm diversity
    const euroNorms = new Set(data.map(r => r.euro_norm || r.euroNorm || r.EuroNorm).filter(Boolean));
    if (euroNorms.size === 1) {
      warnings.push({
        type: 'info',
        field: 'euro_norm',
        message: 'All data has same Euro norm - limited diversity for ML training',
        affectedRows: data.length,
        examples: [`Only ${[...euroNorms][0]} represented`]
      });
    }

    // Calculate completeness
    const totalFields = headers.length * data.length;
    const filledFields = Object.values(fieldStats).reduce((sum, s) => sum + s.filled, 0);
    const completeness = totalFields > 0 ? Math.round((filledFields / totalFields) * 100) : 0;

    // Calculate ML-ready count (rows with price AND mileage)
    const mlReadyRows = data.filter(r => {
      const hasPrice = r.price || r.Price || r.actual_price || r.gmv || r.final_price;
      const hasMileage = r.km || r.mileage || r.Km;
      const priceValid = hasPrice && parseFloat(hasPrice.replace(/[^\d.]/g, '')) > 0;
      const mileageValid = hasMileage && !hasMileage.includes('9999999');
      return priceValid && mileageValid;
    }).length;

    const excludedRows = data.length - mlReadyRows;

    return {
      totalRows: data.length,
      validRows,
      rowsWithWarnings,
      rowsWithErrors,
      completeness,
      warnings,
      mlReadyRows,
      excludedRows
    };
  }, [data, headers, importType]);

  const getStatusIcon = (type: 'error' | 'warning' | 'info') => {
    switch (type) {
      case 'error': return <XCircle className="w-4 h-4 text-destructive" />;
      case 'warning': return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'info': return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const overallStatus = validation.rowsWithErrors > 0 ? 'error' : 
                        validation.rowsWithWarnings > 0 ? 'warning' : 'success';

  return (
    <div className="space-y-6">
      {/* Overall Status */}
      <Card className={
        overallStatus === 'error' ? 'border-destructive' :
        overallStatus === 'warning' ? 'border-yellow-500' :
        'border-success'
      }>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            {overallStatus === 'error' ? (
              <XCircle className="w-5 h-5 text-destructive" />
            ) : overallStatus === 'warning' ? (
              <AlertTriangle className="w-5 h-5 text-yellow-500" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-success" />
            )}
            Validation Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
            <div className="text-center">
              <p className="text-2xl font-bold">{validation.totalRows}</p>
              <p className="text-xs text-muted-foreground">Total Rows</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-emerald-500">{validation.mlReadyRows}</p>
              <p className="text-xs text-muted-foreground">ML Ready</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-destructive">{validation.excludedRows}</p>
              <p className="text-xs text-muted-foreground">Excluded</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-yellow-500">{validation.rowsWithWarnings}</p>
              <p className="text-xs text-muted-foreground">Warnings</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-destructive">{validation.rowsWithErrors}</p>
              <p className="text-xs text-muted-foreground">Errors</p>
            </div>
          </div>

          {validation.excludedRows > 0 && (
            <Alert className="mb-4">
              <Ban className="w-4 h-4" />
              <AlertTitle>Data Quality Filter Active</AlertTitle>
              <AlertDescription>
                {validation.excludedRows} rows with missing price or mileage will be excluded from ML training.
                These can still be imported but won't contribute to model learning.
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Data Completeness</span>
              <span className="font-medium">{validation.completeness}%</span>
            </div>
            <Progress value={validation.completeness} className="h-2" />
          </div>
        </CardContent>
      </Card>

      {/* Warnings List */}
      {validation.warnings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <AlertCircle className="w-5 h-5" />
              Data Quality Warnings ({validation.warnings.length})
            </CardTitle>
            <CardDescription>
              Review these issues before importing. You can still proceed, but data quality may be affected.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="max-h-[300px]">
              <div className="space-y-3">
                {validation.warnings.map((warning, idx) => (
                  <Alert key={idx} variant={warning.type === 'error' ? 'destructive' : 'default'}>
                    {getStatusIcon(warning.type)}
                    <AlertTitle className="ml-2 text-sm">
                      <Badge variant="outline" className="mr-2 font-mono text-xs">{warning.field}</Badge>
                      {warning.message}
                    </AlertTitle>
                    <AlertDescription className="ml-2 text-xs mt-1">
                      Affects {warning.affectedRows} row{warning.affectedRows !== 1 ? 's' : ''}.
                      {warning.examples[0] && <span className="text-muted-foreground ml-1">({warning.examples[0]})</span>}
                    </AlertDescription>
                  </Alert>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {/* Field Coverage */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Field Coverage
          </CardTitle>
          <CardDescription>
            How complete each field is across all rows
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="max-h-[200px]">
            <div className="flex flex-wrap gap-2">
              {headers.slice(0, 15).map(header => {
                const fillCount = data.filter(r => r[header] && r[header].trim()).length;
                const fillPercent = Math.round((fillCount / data.length) * 100);
                return (
                  <Badge
                    key={header}
                    variant={fillPercent >= 90 ? 'default' : fillPercent >= 50 ? 'secondary' : 'outline'}
                    className="text-xs"
                  >
                    {header}: {fillPercent}%
                  </Badge>
                );
              })}
              {headers.length > 15 && (
                <Badge variant="outline" className="text-xs">+{headers.length - 15} more</Badge>
              )}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

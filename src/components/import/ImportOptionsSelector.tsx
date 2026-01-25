import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Database,
  Sparkles,
  Zap,
  Filter,
  Info,
  Eye,
} from 'lucide-react';
import { MLRelevantRowsPreview } from './MLRelevantRowsPreview';
import { PriceApportionmentIndicator, hasBundledRows, getBundleStats } from './PriceApportionmentIndicator';

export type ImportRowOption = 'all' | '100' | '1000' | 'ml-relevant';

interface CSVRow {
  [key: string]: string;
}

interface ImportOptionsSelectorProps {
  data: CSVRow[];
  headers: string[];
  selectedOption: ImportRowOption;
  onOptionChange: (option: ImportRowOption) => void;
  importType: 'historical' | 'training';
}

export function ImportOptionsSelector({
  data,
  headers,
  selectedOption,
  onOptionChange,
  importType,
}: ImportOptionsSelectorProps) {
  const [showMLPreview, setShowMLPreview] = useState(false);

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

  // Analyze data for ML-relevant rows
  const mlAnalysis = useMemo(() => {
    if (data.length === 0) return { relevantCount: 0, relevantRows: [] as number[] };

    const relevantRows: number[] = [];
    
    data.forEach((row, index) => {
      let score = 0;
      
      // Check for ML-important fields with actual values
      ML_IMPORTANT_FIELDS.forEach(field => {
        const value = row[field];
        if (value && value.trim() && value !== '0' && value !== 'null' && value !== 'undefined') {
          score++;
        }
      });

      // Has VIN for history lookup
      const hasVin = row.vin || row.VIN || row.Vin;
      if (hasVin && hasVin.length >= 10) score += 2;

      // Has price data
      const hasPrice = row.price || row.Price || row.gmv || row.total_price || row.actual_price;
      if (hasPrice) {
        const numPrice = parseFloat(String(hasPrice).replace(/[^\d.]/g, ''));
        if (numPrice > 0 && numPrice < 500000) score += 3;
      }

      // Has Euro norm
      const euroNorm = row.euro_norm || row.euroNorm || row.EuroNorm;
      if (euroNorm) score += 2;

      // Has condition data
      const hasCondition = row.condition_rating || row.conditionRating || row.vehicle_condition;
      if (hasCondition) score += 2;

      // Score threshold: at least 5 points to be "ML-relevant"
      if (score >= 5) {
        relevantRows.push(index);
      }
    });

    return { relevantCount: relevantRows.length, relevantRows };
  }, [data]);

  // Check for bundled lot sales
  const bundleStats = useMemo(() => getBundleStats(data), [data]);
  const hasBundles = bundleStats.bundledRows > 0;

    const relevantRows: number[] = [];
    
    data.forEach((row, index) => {
      let score = 0;
      
      // Check for ML-important fields with actual values
      ML_IMPORTANT_FIELDS.forEach(field => {
        const value = row[field];
        if (value && value.trim() && value !== '0' && value !== 'null' && value !== 'undefined') {
          score++;
        }
      });

      // Has VIN for history lookup
      const hasVin = row.vin || row.VIN || row.Vin;
      if (hasVin && hasVin.length >= 10) score += 2;

      // Has price data
      const hasPrice = row.price || row.Price || row.gmv || row.total_price || row.actual_price;
      if (hasPrice) {
        const numPrice = parseFloat(String(hasPrice).replace(/[^\d.]/g, ''));
        if (numPrice > 0 && numPrice < 500000) score += 3;
      }

      // Has Euro norm
      const euroNorm = row.euro_norm || row.euroNorm || row.EuroNorm;
      if (euroNorm) score += 2;

      // Has condition data
      const hasCondition = row.condition_rating || row.conditionRating || row.vehicle_condition;
      if (hasCondition) score += 2;

      // Score threshold: at least 5 points to be "ML-relevant"
      if (score >= 5) {
        relevantRows.push(index);
      }
    });

    return { relevantCount: relevantRows.length, relevantRows };
  }, [data]);

  const options = [
    {
      id: 'all' as ImportRowOption,
      title: 'All Rows',
      description: `Import all ${data.length.toLocaleString()} rows from the file`,
      icon: <Database className="w-5 h-5" />,
      count: data.length,
      badge: null,
    },
    {
      id: '100' as ImportRowOption,
      title: 'First 100 Rows',
      description: 'Quick test import to verify data mapping',
      icon: <Zap className="w-5 h-5" />,
      count: Math.min(100, data.length),
      badge: 'Quick Test',
    },
    {
      id: '1000' as ImportRowOption,
      title: 'First 1,000 Rows',
      description: 'Medium batch for validation before full import',
      icon: <Filter className="w-5 h-5" />,
      count: Math.min(1000, data.length),
      badge: null,
    },
    {
      id: 'ml-relevant' as ImportRowOption,
      title: 'ML-Relevant Rows Only',
      description: 'Rows with key ML attributes: VIN, price, Euro norm, condition',
      icon: <Sparkles className="w-5 h-5" />,
      count: mlAnalysis.relevantCount,
      badge: 'Recommended',
    },
  ];

  // Show preview for ML-relevant selection
  if (showMLPreview) {
    return <MLRelevantRowsPreview data={data} onClose={() => setShowMLPreview(false)} />;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Filter className="w-5 h-5" />
          Row Selection
        </CardTitle>
        <CardDescription>
          Choose how many rows to import from your {data.length.toLocaleString()}-row file
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Bundle Warning */}
        {hasBundles && (
          <Alert>
            <Info className="w-4 h-4" />
            <AlertDescription className="flex items-center gap-2">
              <span>
                {bundleStats.bundledRows} rows contain bundled lot sales (avg {bundleStats.avgBundleSize} assets/bundle).
              </span>
              <Badge variant="secondary" className="bg-amber-500/10 text-amber-600">
                Per-unit prices are derived estimates
              </Badge>
            </AlertDescription>
          </Alert>
        )}
        <RadioGroup
          value={selectedOption}
          onValueChange={(v) => onOptionChange(v as ImportRowOption)}
          className="space-y-3"
        >
          {options.map((option) => (
            <Label
              key={option.id}
              htmlFor={`option-${option.id}`}
              className={`flex items-start gap-4 p-4 rounded-lg border cursor-pointer transition-all ${
                selectedOption === option.id
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/50'
              } ${option.count === 0 ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              <RadioGroupItem
                value={option.id}
                id={`option-${option.id}`}
                disabled={option.count === 0}
                className="mt-1"
              />
              <div className={`p-2 rounded-lg ${selectedOption === option.id ? 'bg-primary/10' : 'bg-muted'}`}>
                {option.icon}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{option.title}</span>
                  {option.badge && (
                    <Badge variant="secondary" className="text-xs">
                      {option.badge}
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">{option.description}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold font-mono">{option.count.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">rows</p>
              </div>
            </Label>
          ))}
        </RadioGroup>

        {selectedOption === 'ml-relevant' && mlAnalysis.relevantCount > 0 && (
          <div className="space-y-3">
            <Alert>
              <Info className="w-4 h-4" />
              <AlertDescription>
                {mlAnalysis.relevantCount.toLocaleString()} rows have sufficient ML-relevant data 
                (VIN, price, Euro norm, condition, etc.) for meaningful model training.
                {data.length - mlAnalysis.relevantCount > 0 && (
                  <span className="text-muted-foreground">
                    {' '}({(data.length - mlAnalysis.relevantCount).toLocaleString()} rows will be skipped due to missing key attributes)
                  </span>
                )}
              </AlertDescription>
            </Alert>
            <Button 
              variant="outline" 
              onClick={() => setShowMLPreview(true)}
              className="w-full gap-2"
            >
              <Eye className="w-4 h-4" />
              Preview Which Rows Will Be Filtered
            </Button>
          </div>
        )}

        {selectedOption === 'ml-relevant' && mlAnalysis.relevantCount === 0 && (
          <Alert variant="destructive">
            <AlertDescription>
              No rows meet the ML-relevance criteria. Consider importing all rows or selecting a different option.
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}

// Utility function to filter data based on selected option
export function filterDataByOption(
  data: CSVRow[],
  option: ImportRowOption
): CSVRow[] {
  switch (option) {
    case 'all':
      return data;
    case '100':
      return data.slice(0, 100);
    case '1000':
      return data.slice(0, 1000);
    case 'ml-relevant':
      return data.filter((row) => {
        let score = 0;
        
        ML_IMPORTANT_FIELDS.forEach(field => {
          const value = row[field];
          if (value && value.trim() && value !== '0' && value !== 'null' && value !== 'undefined') {
            score++;
          }
        });

        const hasVin = row.vin || row.VIN || row.Vin;
        if (hasVin && hasVin.length >= 10) score += 2;

        const hasPrice = row.price || row.Price || row.gmv || row.total_price || row.actual_price;
        if (hasPrice) {
          const numPrice = parseFloat(String(hasPrice).replace(/[^\d.]/g, ''));
          if (numPrice > 0 && numPrice < 500000) score += 3;
        }

        const euroNorm = row.euro_norm || row.euroNorm || row.EuroNorm;
        if (euroNorm) score += 2;

        const hasCondition = row.condition_rating || row.conditionRating || row.vehicle_condition;
        if (hasCondition) score += 2;

        return score >= 5;
      });
    default:
      return data;
  }
}

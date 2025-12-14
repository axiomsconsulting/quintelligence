import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import Papa from 'papaparse';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from 'sonner';
import { 
  Upload, 
  Download, 
  FileSpreadsheet, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle,
  Loader2,
  Info,
  ShieldCheck,
  AlertCircle,
  Scale,
  Database
} from 'lucide-react';

interface DataQualityResult {
  status: 'pass' | 'warning' | 'fail';
  biasChecks: {
    name: string;
    status: 'pass' | 'warning' | 'fail';
    message: string;
  }[];
  accuracyChecks: {
    name: string;
    status: 'pass' | 'warning' | 'fail';
    message: string;
  }[];
  ethicsChecks: {
    name: string;
    status: 'pass' | 'warning' | 'fail';
    message: string;
  }[];
  summary: string;
  recommendations: string[];
}

interface ParsedRow {
  make?: string;
  model?: string;
  year?: string;
  mileage?: string;
  condition_rating?: string;
  service_history_type?: string;
  predicted_price?: string;
  actual_price?: string;
  data_type?: string;
  source?: string;
  adjustment_reason?: string;
}

const SAMPLE_CSV = `data_type,make,model,year,mileage,condition_rating,service_history_type,predicted_price,actual_price,source,adjustment_reason
sale_outcome,Mercedes-Benz,Tourismo,2019,285000,8,full,85000,82000,Auction,
sale_outcome,Volvo,9700,2018,320000,7,partial,72000,75000,Private Sale,
comparable,MAN,Lion's Coach,2020,180000,9,full,95000,98000,Truckscout24,
comparable,Setra,S 516 HD,2017,410000,6,none,55000,52000,Mobile.de,
manual_adjustment,Mercedes-Benz,Citaro,2016,520000,5,partial,38000,42000,Expert Review,Engine recently rebuilt`;

const COLUMN_DESCRIPTIONS = {
  predictors: [
    { name: 'make', description: 'Bus manufacturer (e.g., Mercedes-Benz, Volvo, MAN)', required: true },
    { name: 'model', description: 'Bus model name (e.g., Tourismo, 9700)', required: true },
    { name: 'year', description: 'Manufacturing year (e.g., 2019)', required: true },
    { name: 'mileage', description: 'Odometer reading in kilometers', required: true },
    { name: 'condition_rating', description: 'Physical condition score 1-10 (1=poor, 10=excellent)', required: false },
    { name: 'service_history_type', description: 'Service history: full, partial, or none', required: false },
  ],
  target: [
    { name: 'actual_price', description: 'The actual sale price in EUR (TARGET VARIABLE for training)', required: true },
  ],
  metadata: [
    { name: 'data_type', description: 'Type: sale_outcome, comparable, or manual_adjustment', required: true },
    { name: 'predicted_price', description: 'Model\'s predicted price at time of sale (for comparison)', required: false },
    { name: 'source', description: 'Data source (e.g., Auction, Truckscout24)', required: false },
    { name: 'adjustment_reason', description: 'Reason for manual adjustments (required for manual_adjustment type)', required: false },
  ],
};

export function BulkTrainingUpload() {
  const queryClient = useQueryClient();
  const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [qualityResult, setQualityResult] = useState<DataQualityResult | null>(null);
  const [fileName, setFileName] = useState<string>('');

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    setFileName(file.name);
    setQualityResult(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setParsedData(results.data as ParsedRow[]);
        toast.success(`Parsed ${results.data.length} rows from ${file.name}`);
      },
      error: (error) => {
        toast.error(`Failed to parse CSV: ${error.message}`);
      },
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'text/csv': ['.csv'],
    },
    maxFiles: 1,
  });

  const downloadSampleCSV = () => {
    const blob = new Blob([SAMPLE_CSV], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'training_data_template.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Sample CSV downloaded');
  };

  const analyzeDataQuality = async () => {
    if (parsedData.length === 0) return;

    setIsAnalyzing(true);
    try {
      const { data, error } = await supabase.functions.invoke('analyze-training-data', {
        body: { data: parsedData },
      });

      if (error) throw error;
      setQualityResult(data);
      
      if (data.status === 'pass') {
        toast.success('Data quality checks passed!');
      } else if (data.status === 'warning') {
        toast.warning('Data has some quality warnings');
      } else {
        toast.error('Data quality issues detected');
      }
    } catch (error) {
      console.error('Analysis error:', error);
      toast.error('Failed to analyze data quality');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const uploadData = async () => {
    if (parsedData.length === 0) return;

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const batchSize = 50;
      const total = parsedData.length;
      let uploaded = 0;

      for (let i = 0; i < total; i += batchSize) {
        const batch = parsedData.slice(i, i + batchSize).map((row) => ({
          data_type: row.data_type || 'sale_outcome',
          make: row.make || null,
          model: row.model || null,
          year: row.year ? parseInt(row.year) : null,
          mileage: row.mileage ? parseInt(row.mileage) : null,
          condition_rating: row.condition_rating ? parseInt(row.condition_rating) : null,
          service_history_type: row.service_history_type || null,
          predicted_price: row.predicted_price ? parseFloat(row.predicted_price) : null,
          actual_price: row.actual_price ? parseFloat(row.actual_price) : null,
          source: row.source || null,
          adjustment_reason: row.adjustment_reason || null,
        }));

        const { error } = await supabase.from('training_data').insert(batch);
        if (error) throw error;

        uploaded += batch.length;
        setUploadProgress(Math.round((uploaded / total) * 100));
      }

      queryClient.invalidateQueries({ queryKey: ['training-data'] });
      toast.success(`Successfully uploaded ${total} training records`);
      setParsedData([]);
      setQualityResult(null);
      setFileName('');
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload training data');
    } finally {
      setIsUploading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pass':
        return <CheckCircle2 className="w-5 h-5 text-emerald-500" />;
      case 'warning':
        return <AlertTriangle className="w-5 h-5 text-amber-500" />;
      case 'fail':
        return <XCircle className="w-5 h-5 text-red-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Column Documentation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5" />
            CSV Column Reference
          </CardTitle>
          <CardDescription>
            Understanding predictor variables and the target outcome
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="predictors">
            <TabsList className="mb-4">
              <TabsTrigger value="predictors">Predictor Variables</TabsTrigger>
              <TabsTrigger value="target">Target Variable</TabsTrigger>
              <TabsTrigger value="metadata">Metadata</TabsTrigger>
            </TabsList>

            <TabsContent value="predictors">
              <Alert className="mb-4">
                <Database className="w-4 h-4" />
                <AlertTitle>Predictor Variables (Features)</AlertTitle>
                <AlertDescription>
                  These columns are used as input features to predict the bus value. 
                  The model learns patterns from these attributes to estimate prices.
                </AlertDescription>
              </Alert>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Column</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Required</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {COLUMN_DESCRIPTIONS.predictors.map((col) => (
                    <TableRow key={col.name}>
                      <TableCell className="font-mono font-medium">{col.name}</TableCell>
                      <TableCell>{col.description}</TableCell>
                      <TableCell>
                        <Badge variant={col.required ? 'default' : 'secondary'}>
                          {col.required ? 'Required' : 'Optional'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>

            <TabsContent value="target">
              <Alert className="mb-4 border-primary">
                <Scale className="w-4 h-4" />
                <AlertTitle>Target Variable (Propensity)</AlertTitle>
                <AlertDescription>
                  This is the outcome variable the model learns to predict. 
                  It represents the actual sale price and determines the model's accuracy.
                </AlertDescription>
              </Alert>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Column</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Required</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {COLUMN_DESCRIPTIONS.target.map((col) => (
                    <TableRow key={col.name}>
                      <TableCell className="font-mono font-medium text-primary">{col.name}</TableCell>
                      <TableCell>{col.description}</TableCell>
                      <TableCell>
                        <Badge variant="default">Required</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>

            <TabsContent value="metadata">
              <Alert className="mb-4">
                <Info className="w-4 h-4" />
                <AlertTitle>Metadata Columns</AlertTitle>
                <AlertDescription>
                  Additional context about each training record. Not used as features but helps with tracking and auditing.
                </AlertDescription>
              </Alert>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Column</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Required</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {COLUMN_DESCRIPTIONS.metadata.map((col) => (
                    <TableRow key={col.name}>
                      <TableCell className="font-mono font-medium">{col.name}</TableCell>
                      <TableCell>{col.description}</TableCell>
                      <TableCell>
                        <Badge variant={col.required ? 'default' : 'secondary'}>
                          {col.required ? 'Required' : 'Optional'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Upload Section */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Upload className="w-5 h-5" />
                Bulk Upload Training Data
              </CardTitle>
              <CardDescription>
                Upload a CSV file with training data for model improvement
              </CardDescription>
            </div>
            <Button variant="outline" onClick={downloadSampleCSV} className="gap-2">
              <Download className="w-4 h-4" />
              Download Sample CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
              isDragActive 
                ? 'border-primary bg-primary/5' 
                : 'border-border hover:border-primary/50'
            }`}
          >
            <input {...getInputProps()} />
            <FileSpreadsheet className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
            {isDragActive ? (
              <p className="text-primary font-medium">Drop the CSV file here...</p>
            ) : (
              <>
                <p className="font-medium">Drag and drop a CSV file here</p>
                <p className="text-sm text-muted-foreground mt-1">or click to browse</p>
              </>
            )}
          </div>

          {fileName && (
            <div className="mt-4 p-3 bg-muted rounded-lg flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 text-primary" />
              <span className="font-medium">{fileName}</span>
              <Badge>{parsedData.length} rows</Badge>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Data Preview */}
      {parsedData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Data Preview</CardTitle>
            <CardDescription>
              Showing first 5 rows of {parsedData.length} total records
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="rounded-lg border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Type</TableHead>
                    <TableHead>Make</TableHead>
                    <TableHead>Model</TableHead>
                    <TableHead>Year</TableHead>
                    <TableHead>Mileage</TableHead>
                    <TableHead>Condition</TableHead>
                    <TableHead>Predicted</TableHead>
                    <TableHead className="text-primary font-semibold">Actual (Target)</TableHead>
                    <TableHead>Source</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {parsedData.slice(0, 5).map((row, idx) => (
                    <TableRow key={idx}>
                      <TableCell>
                        <Badge variant="outline">{row.data_type}</Badge>
                      </TableCell>
                      <TableCell>{row.make}</TableCell>
                      <TableCell>{row.model}</TableCell>
                      <TableCell>{row.year}</TableCell>
                      <TableCell>{row.mileage ? parseInt(row.mileage).toLocaleString() : '-'}</TableCell>
                      <TableCell>{row.condition_rating || '-'}</TableCell>
                      <TableCell>€{row.predicted_price ? parseInt(row.predicted_price).toLocaleString() : '-'}</TableCell>
                      <TableCell className="font-medium text-primary">
                        €{row.actual_price ? parseInt(row.actual_price).toLocaleString() : '-'}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{row.source || '-'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <div className="flex gap-3 mt-6">
              <Button 
                onClick={analyzeDataQuality} 
                disabled={isAnalyzing}
                variant="outline"
                className="gap-2"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Check Data Quality
                  </>
                )}
              </Button>
              
              <Button 
                onClick={uploadData} 
                disabled={isUploading || !qualityResult || qualityResult.status === 'fail'}
                className="gap-2"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Uploading... {uploadProgress}%
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    Upload to Database
                  </>
                )}
              </Button>
            </div>

            {isUploading && (
              <Progress value={uploadProgress} className="mt-4" />
            )}
          </CardContent>
        </Card>
      )}

      {/* Quality Analysis Results */}
      {qualityResult && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {getStatusIcon(qualityResult.status)}
              Data Quality Analysis
            </CardTitle>
            <CardDescription>{qualityResult.summary}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Bias Checks */}
            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <Scale className="w-4 h-4" />
                Bias Detection
              </h4>
              <div className="space-y-2">
                {qualityResult.biasChecks.map((check, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    {getStatusIcon(check.status)}
                    <div>
                      <p className="font-medium">{check.name}</p>
                      <p className="text-sm text-muted-foreground">{check.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Accuracy Checks */}
            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <Database className="w-4 h-4" />
                Data Accuracy
              </h4>
              <div className="space-y-2">
                {qualityResult.accuracyChecks.map((check, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    {getStatusIcon(check.status)}
                    <div>
                      <p className="font-medium">{check.name}</p>
                      <p className="text-sm text-muted-foreground">{check.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ethics Checks */}
            <div>
              <h4 className="font-medium mb-3 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Ethics & Fairness
              </h4>
              <div className="space-y-2">
                {qualityResult.ethicsChecks.map((check, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-muted/50">
                    {getStatusIcon(check.status)}
                    <div>
                      <p className="font-medium">{check.name}</p>
                      <p className="text-sm text-muted-foreground">{check.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recommendations */}
            {qualityResult.recommendations.length > 0 && (
              <Alert>
                <AlertCircle className="w-4 h-4" />
                <AlertTitle>Recommendations</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    {qualityResult.recommendations.map((rec, idx) => (
                      <li key={idx}>{rec}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

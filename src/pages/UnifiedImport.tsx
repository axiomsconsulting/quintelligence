import { useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import Papa from 'papaparse';
import { toast } from 'sonner';
import { 
  calculateReservePrice, 
  cleanMileage,
  parseBoolean,
  calculateHP,
  type BusData, 
  type SellerPersona, 
  type BuyerPersona,
} from '@/lib/valuation-engine';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { 
  Upload, 
  FileSpreadsheet,
  Database,
  Brain,
  Info,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  ArrowRight,
  ArrowLeft,
  X,
  HelpCircle,
  History,
  Settings2,
  Sparkles
} from 'lucide-react';

type ImportType = 'historical' | 'training';
type WizardStep = 'select-type' | 'upload' | 'configure' | 'process' | 'complete';

interface ImportTypeInfo {
  id: ImportType;
  title: string;
  description: string;
  icon: React.ReactNode;
  targetTables: string[];
  useCases: string[];
  requiredFields: string[];
  optionalFields: string[];
}

const IMPORT_TYPES: ImportTypeInfo[] = [
  {
    id: 'historical',
    title: 'Historical Auction Data',
    description: 'Import past auction results and bus inventory. This data populates the buses and auction_history tables, providing the foundation for valuations and comparable evidence.',
    icon: <Database className="w-6 h-6" />,
    targetTables: ['buses', 'auction_history', 'valuation_logs'],
    useCases: [
      'Populating initial inventory from legacy systems',
      'Adding historical sales for market analysis',
      'Importing data from auction platforms (Agorastore, etc.)',
      'Building comparable sales database',
    ],
    requiredFields: ['brand/make', 'model'],
    optionalFields: ['price', 'year', 'mileage', 'euroNorm', 'vin', 'scrap_flg', 'height', 'kw', 'gearbox', 'fuel', 'features...'],
  },
  {
    id: 'training',
    title: 'ML Training Feedback',
    description: 'Upload training data to improve model accuracy. Includes actual sale outcomes, market comparables, and manual adjustments. Data goes through AI-powered bias and quality checks.',
    icon: <Brain className="w-6 h-6" />,
    targetTables: ['training_data'],
    useCases: [
      'Recording actual sale outcomes vs. predictions',
      'Adding new comparable sales from external sources',
      'Submitting expert manual adjustments',
      'Correcting model predictions with real data',
    ],
    requiredFields: ['data_type', 'actual_price'],
    optionalFields: ['make', 'model', 'year', 'mileage', 'predicted_price', 'condition_rating', 'service_history_type', 'source', 'adjustment_reason'],
  },
];

interface CSVRow {
  [key: string]: string;
}

export default function UnifiedImport() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const [step, setStep] = useState<WizardStep>('select-type');
  const [importType, setImportType] = useState<ImportType | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<CSVRow[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processProgress, setProcessProgress] = useState(0);
  const [processStats, setProcessStats] = useState({ success: 0, errors: 0, skipped: 0 });
  const [dragActive, setDragActive] = useState(false);

  const selectedTypeInfo = IMPORT_TYPES.find(t => t.id === importType);

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, []);

  const parseCSVFile = (file: File) => {
    Papa.parse<CSVRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0) {
          console.error('CSV parsing errors:', results.errors);
          toast.error('Error parsing CSV file');
          return;
        }
        const headers = results.meta.fields || [];
        setCsvHeaders(headers);
        setParsedData(results.data);
        toast.success(`Parsed ${results.data.length} rows from ${file.name}`);
      },
      error: (error) => {
        console.error('CSV parsing error:', error);
        toast.error('Failed to parse CSV file');
      }
    });
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        setUploadedFile(file);
        parseCSVFile(file);
      } else {
        toast.error('Please upload a CSV file');
      }
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      if (file.type === 'text/csv' || file.name.endsWith('.csv')) {
        setUploadedFile(file);
        parseCSVFile(file);
      } else {
        toast.error('Please upload a CSV file');
      }
    }
  };

  const processHistoricalData = async () => {
    let success = 0, errors = 0, skipped = 0;
    const total = parsedData.length;

    for (let i = 0; i < total; i++) {
      const row = parsedData[i];
      try {
        // Auto-detect common fields
        const brand = row.brand || row.make || row.Brand || row.Make || row.Marke || '';
        const model = row.model || row.Model || row.Modell || '';
        
        if (!brand || !model) {
          skipped++;
          continue;
        }

        // Parse year
        let year = new Date().getFullYear() - 15;
        const yearVal = row.year || row.Year || row.firstRegistration || row.first_registration;
        if (yearVal) {
          const parsed = parseInt(yearVal);
          if (!isNaN(parsed) && parsed > 1990) year = parsed;
        }

        // Parse mileage
        const mileageStr = row.km || row.mileage || row.Km || row.Mileage || '0';
        const rawMileage = parseInt(mileageStr.replace(/[^\\d]/g, '')) || 0;
        const { value: cleanedMileage } = cleanMileage(rawMileage);

        // Parse price
        const priceStr = row.price || row.Price || row.gmv || row.total_price || '0';
        const totalPrice = parseFloat(priceStr.replace(/[^\\d.]/g, '')) || 0;
        const assetsInEvent = parseInt(row.assets_in_sale_event || '1') || 1;
        const pricePerUnit = assetsInEvent > 0 ? totalPrice / assetsInEvent : totalPrice;

        // Other fields
        const euroNorm = row.euro_norm || row.euroNorm || row.EuroNorm;
        const height = parseFloat(row.height || row.Height || '0') || undefined;
        const kw = parseInt(row.kw || row.Kw || row.KW || '0') || undefined;
        const isScrap = parseBoolean(row.scrap_flg || row.scrapFlg || row.blocked);
        const vin = row.vin || row.VIN || row.Vin || null;
        const conditionRating = parseInt(row.condition_rating || row.conditionRating || '7') || 7;
        const serviceHistory = (row.service_history || row.serviceHistory || 'partial').toLowerCase();

        // Insert bus
        const { data: bus, error: busError } = await supabase
          .from('buses')
          .insert({
            make: brand,
            model,
            year,
            mileage: cleanedMileage,
            vin,
            euro_norm: euroNorm,
            height,
            kw,
            scrap_flg: isScrap,
            brand,
            condition_rating: conditionRating,
            service_history_type: serviceHistory === 'full' ? 'full' : serviceHistory === 'partial' ? 'partial' : 'none',
            status: 'valued'
          })
          .select()
          .single();

        if (busError) {
          errors++;
          continue;
        }

        // Add auction history if we have price
        if (vin && totalPrice > 0) {
          await supabase.from('auction_history').insert({
            vin,
            total_price: totalPrice,
            assets_in_sale_event: assetsInEvent,
            price_per_unit: pricePerUnit,
            sold: !!row.purchase_date,
            listing_price: pricePerUnit,
            source: 'CSV Import'
          });
        }

        // Create valuation
        const busData: BusData = {
          id: bus.id,
          make: brand,
          model,
          year,
          mileage: cleanedMileage,
          vin: vin || undefined,
          serviceHistoryType: serviceHistory === 'full' ? 'full' : serviceHistory === 'partial' ? 'partial' : 'none',
          conditionRating,
          euroNorm,
          height,
          kw,
          scrapFlg: isScrap,
          brand,
        };

        const sellerPersona: SellerPersona = { orgName: 'Import', urgencyScore: 5, storageCostPerDay: 15 };
        const buyerPersona: BuyerPersona = { region: 'Local EU', maxBudget: 150000, shippingSensitivity: 'medium' };
        
        const valuation = calculateReservePrice(busData, sellerPersona, buyerPersona);

        await supabase.from('valuation_logs').insert({
          bus_id: bus.id,
          input_data: JSON.parse(JSON.stringify({ busData, sellerPersona, buyerPersona })),
          output_data: JSON.parse(JSON.stringify(valuation)),
          recommended_price: valuation.recommendedReservePrice,
          confidence_score: valuation.confidenceScore,
          reasoning: valuation.reasoning
        });

        success++;
      } catch (err) {
        console.error('Error processing row:', err);
        errors++;
      }

      setProcessProgress(Math.round(((i + 1) / total) * 100));
      setProcessStats({ success, errors, skipped });
    }

    return { success, errors, skipped };
  };

  const processTrainingData = async () => {
    let success = 0, errors = 0, skipped = 0;
    const total = parsedData.length;

    for (let i = 0; i < total; i++) {
      const row = parsedData[i];
      try {
        const dataType = row.data_type || row.dataType || 'sale_outcome';
        const actualPrice = parseFloat((row.actual_price || row.actualPrice || '0').replace(/[^\\d.]/g, '')) || null;

        if (!actualPrice) {
          skipped++;
          continue;
        }

        const { error } = await supabase.from('training_data').insert({
          data_type: dataType,
          make: row.make || row.brand || null,
          model: row.model || null,
          year: parseInt(row.year || '') || null,
          mileage: parseInt((row.mileage || row.km || '').replace(/[^\\d]/g, '')) || null,
          condition_rating: parseInt(row.condition_rating || row.conditionRating || '') || null,
          service_history_type: row.service_history_type || row.serviceHistoryType || null,
          predicted_price: parseFloat((row.predicted_price || row.predictedPrice || '').replace(/[^\\d.]/g, '')) || null,
          actual_price: actualPrice,
          source: row.source || null,
          adjustment_reason: row.adjustment_reason || row.adjustmentReason || null,
        });

        if (error) {
          errors++;
        } else {
          success++;
        }
      } catch (err) {
        errors++;
      }

      setProcessProgress(Math.round(((i + 1) / total) * 100));
      setProcessStats({ success, errors, skipped });
    }

    return { success, errors, skipped };
  };

  const handleProcess = async () => {
    if (!importType || parsedData.length === 0) return;

    setIsProcessing(true);
    setStep('process');
    setProcessProgress(0);
    setProcessStats({ success: 0, errors: 0, skipped: 0 });

    try {
      const stats = importType === 'historical' 
        ? await processHistoricalData()
        : await processTrainingData();

      queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });
      queryClient.invalidateQueries({ queryKey: ['buses'] });
      queryClient.invalidateQueries({ queryKey: ['training-data'] });

      setStep('complete');
      
      if (stats.success > 0) {
        toast.success(`Successfully imported ${stats.success} records`);
      }
    } catch (error) {
      console.error('Import error:', error);
      toast.error('Import failed');
    } finally {
      setIsProcessing(false);
    }
  };

  const resetWizard = () => {
    setStep('select-type');
    setImportType(null);
    setUploadedFile(null);
    setParsedData([]);
    setCsvHeaders([]);
    setProcessProgress(0);
    setProcessStats({ success: 0, errors: 0, skipped: 0 });
  };

  const canProceed = useMemo(() => {
    switch (step) {
      case 'select-type': return !!importType;
      case 'upload': return parsedData.length > 0;
      case 'configure': return true;
      default: return false;
    }
  }, [step, importType, parsedData.length]);

  const goNext = () => {
    switch (step) {
      case 'select-type': setStep('upload'); break;
      case 'upload': setStep('configure'); break;
      case 'configure': handleProcess(); break;
    }
  };

  const goBack = () => {
    switch (step) {
      case 'upload': setStep('select-type'); break;
      case 'configure': setStep('upload'); break;
    }
  };

  return (
    <div className="animate-fade-in max-w-4xl mx-auto">
      <header className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <Upload className="w-8 h-8" />
          Unified Data Import
        </h1>
        <p className="page-description">
          Import historical auction data or ML training feedback in one unified workflow.
        </p>
      </header>

      {/* Progress Steps */}
      <div className="flex items-center justify-center mb-8">
        {['select-type', 'upload', 'configure', 'process'].map((s, idx) => (
          <div key={s} className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
              step === s ? 'bg-primary text-primary-foreground' :
              ['upload', 'configure', 'process', 'complete'].indexOf(step) > idx 
                ? 'bg-primary/20 text-primary' 
                : 'bg-muted text-muted-foreground'
            }`}>
              {['upload', 'configure', 'process', 'complete'].indexOf(step) > idx ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : idx + 1}
            </div>
            {idx < 3 && (
              <div className={`w-16 h-0.5 mx-2 ${
                ['upload', 'configure', 'process', 'complete'].indexOf(step) > idx 
                  ? 'bg-primary/50' 
                  : 'bg-muted'
              }`} />
            )}
          </div>
        ))}
      </div>

      {/* Step: Select Type */}
      {step === 'select-type' && (
        <div className="space-y-6">
          <h2 className="text-xl font-semibold text-center">What type of data are you importing?</h2>
          
          <RadioGroup 
            value={importType || ''} 
            onValueChange={(v) => setImportType(v as ImportType)}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            {IMPORT_TYPES.map(type => (
              <Label
                key={type.id}
                htmlFor={type.id}
                className={`cursor-pointer rounded-xl border-2 p-6 transition-all ${
                  importType === type.id 
                    ? 'border-primary bg-primary/5' 
                    : 'border-border hover:border-primary/50'
                }`}
              >
                <div className="flex items-start gap-4">
                  <RadioGroupItem value={type.id} id={type.id} className="mt-1" />
                  <div className="flex-1 space-y-3">
                    <div className="flex items-center gap-2">
                      <div className={`p-2 rounded-lg ${importType === type.id ? 'bg-primary/10' : 'bg-muted'}`}>
                        {type.icon}
                      </div>
                      <h3 className="font-semibold">{type.title}</h3>
                    </div>
                    <p className="text-sm text-muted-foreground">{type.description}</p>
                    
                    <div className="flex flex-wrap gap-1">
                      {type.targetTables.map(table => (
                        <Badge key={table} variant="secondary" className="text-xs">
                          {table}
                        </Badge>
                      ))}
                    </div>

                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">
                        View use cases
                      </summary>
                      <ul className="mt-2 space-y-1 text-muted-foreground">
                        {type.useCases.map((uc, i) => (
                          <li key={i}>• {uc}</li>
                        ))}
                      </ul>
                    </details>
                  </div>
                </div>
              </Label>
            ))}
          </RadioGroup>
        </div>
      )}

      {/* Step: Upload */}
      {step === 'upload' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Upload CSV File</h2>
            <Badge variant="outline" className="gap-1">
              {selectedTypeInfo?.icon}
              {selectedTypeInfo?.title}
            </Badge>
          </div>

          <Alert>
            <Info className="w-4 h-4" />
            <AlertTitle>Required Fields for {selectedTypeInfo?.title}</AlertTitle>
            <AlertDescription>
              <div className="mt-2 space-y-2">
                <div>
                  <span className="font-medium">Required:</span>{' '}
                  {selectedTypeInfo?.requiredFields.join(', ')}
                </div>
                <div>
                  <span className="font-medium">Optional:</span>{' '}
                  {selectedTypeInfo?.optionalFields.join(', ')}
                </div>
              </div>
            </AlertDescription>
          </Alert>

          <div 
            className={`border-2 border-dashed rounded-xl p-12 text-center transition-all cursor-pointer ${
              dragActive ? 'border-primary bg-primary/5' : 
              uploadedFile ? 'border-success bg-success/5' : 
              'border-border hover:border-primary/50'
            }`}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => document.getElementById('csv-input')?.click()}
          >
            <input 
              type="file" 
              id="csv-input" 
              accept=".csv" 
              className="hidden" 
              onChange={handleFileSelect}
            />
            
            {uploadedFile ? (
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-3">
                  <FileSpreadsheet className="w-10 h-10 text-success" />
                  <div className="text-left">
                    <p className="font-medium">{uploadedFile.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {(uploadedFile.size / 1024).toFixed(1)} KB • {parsedData.length} rows • {csvHeaders.length} columns
                    </p>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      setUploadedFile(null);
                      setParsedData([]);
                      setCsvHeaders([]);
                    }}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                <div className="flex flex-wrap gap-1 justify-center">
                  {csvHeaders.slice(0, 8).map(h => (
                    <Badge key={h} variant="outline" className="text-xs">{h}</Badge>
                  ))}
                  {csvHeaders.length > 8 && (
                    <Badge variant="outline" className="text-xs">+{csvHeaders.length - 8} more</Badge>
                  )}
                </div>
              </div>
            ) : (
              <>
                <Upload className={`w-12 h-12 mx-auto mb-4 ${dragActive ? 'text-primary' : 'text-muted-foreground'}`} />
                <p className="text-lg font-medium mb-2">
                  {dragActive ? 'Drop your file here' : 'Drag and drop your CSV file'}
                </p>
                <p className="text-sm text-muted-foreground">or click to browse</p>
              </>
            )}
          </div>

          {/* Preview */}
          {parsedData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Data Preview</CardTitle>
                <CardDescription>First 3 rows of {parsedData.length} total</CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="w-full">
                  <div className="min-w-max">
                    <table className="text-xs">
                      <thead>
                        <tr className="border-b">
                          {csvHeaders.slice(0, 6).map(h => (
                            <th key={h} className="px-2 py-1 text-left font-medium">{h}</th>
                          ))}
                          {csvHeaders.length > 6 && <th className="px-2 py-1">...</th>}
                        </tr>
                      </thead>
                      <tbody>
                        {parsedData.slice(0, 3).map((row, i) => (
                          <tr key={i} className="border-b">
                            {csvHeaders.slice(0, 6).map(h => (
                              <td key={h} className="px-2 py-1 text-muted-foreground">
                                {String(row[h] || '-').slice(0, 20)}
                              </td>
                            ))}
                            {csvHeaders.length > 6 && <td className="px-2 py-1">...</td>}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Step: Configure */}
      {step === 'configure' && (
        <div className="space-y-6">
          <h2 className="text-xl font-semibold">Confirm Import Settings</h2>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings2 className="w-5 h-5" />
                Import Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Import Type</Label>
                  <p className="font-medium">{selectedTypeInfo?.title}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Records to Import</Label>
                  <p className="font-medium">{parsedData.length}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">File</Label>
                  <p className="font-medium">{uploadedFile?.name}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Detected Columns</Label>
                  <p className="font-medium">{csvHeaders.length}</p>
                </div>
              </div>

              <Separator />

              <div>
                <Label className="text-muted-foreground">Target Tables</Label>
                <div className="flex gap-2 mt-1">
                  {selectedTypeInfo?.targetTables.map(table => (
                    <Badge key={table} variant="secondary">{table}</Badge>
                  ))}
                </div>
              </div>

              {importType === 'training' && (
                <Alert>
                  <Sparkles className="w-4 h-4" />
                  <AlertTitle>AI Quality Checks</AlertTitle>
                  <AlertDescription>
                    Training data will be analyzed for bias, accuracy, and ethics before being added to the training set.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Step: Process */}
      {step === 'process' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Loader2 className="w-5 h-5 animate-spin" />
                Processing Import...
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Progress value={processProgress} />
              <p className="text-center text-muted-foreground">{processProgress}% complete</p>
              
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-success">{processStats.success}</p>
                  <p className="text-sm text-muted-foreground">Success</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-destructive">{processStats.errors}</p>
                  <p className="text-sm text-muted-foreground">Errors</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-muted-foreground">{processStats.skipped}</p>
                  <p className="text-sm text-muted-foreground">Skipped</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Step: Complete */}
      {step === 'complete' && (
        <div className="space-y-6">
          <Card className="border-success">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-success">
                <CheckCircle2 className="w-6 h-6" />
                Import Complete!
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-3xl font-bold text-success">{processStats.success}</p>
                  <p className="text-sm text-muted-foreground">Records Imported</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-destructive">{processStats.errors}</p>
                  <p className="text-sm text-muted-foreground">Errors</p>
                </div>
                <div>
                  <p className="text-3xl font-bold text-muted-foreground">{processStats.skipped}</p>
                  <p className="text-sm text-muted-foreground">Skipped</p>
                </div>
              </div>

              <Separator />

              <div className="flex gap-3 justify-center">
                <Button variant="outline" onClick={resetWizard}>
                  Import More Data
                </Button>
                {importType === 'historical' ? (
                  <Button onClick={() => navigate('/dashboard')}>
                    View Dashboard
                  </Button>
                ) : (
                  <Button onClick={() => navigate('/ml-dashboard')}>
                    View ML Dashboard
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Navigation */}
      {!['process', 'complete'].includes(step) && (
        <div className="flex justify-between mt-8">
          <Button 
            variant="outline" 
            onClick={goBack}
            disabled={step === 'select-type'}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <Button 
            onClick={goNext}
            disabled={!canProceed}
          >
            {step === 'configure' ? 'Start Import' : 'Continue'}
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      )}
    </div>
  );
}

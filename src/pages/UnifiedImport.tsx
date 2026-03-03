import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import Papa from 'papaparse';
import { toast } from 'sonner';
import { 
  calculateReservePrice, 
  cleanMileage,
  parseBoolean,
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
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
  Sparkles,
  RotateCcw,
  Trash2,
  Shield,
  RefreshCw
} from 'lucide-react';
import { DataManagement } from '@/components/import/DataManagement';
import { useTranslation } from '@/contexts/TranslationContext';
import { ValidationPreview } from '@/components/import/ValidationPreview';
import { BatchProgressTracker, type BatchProgress } from '@/components/import/BatchProgressTracker';
import { ImportHistory } from '@/components/import/ImportHistory';
import { ImportOptionsSelector, filterDataByOption, type ImportRowOption } from '@/components/import/ImportOptionsSelector';
import { useAuth } from '@/contexts/AuthContext';

type ImportType = 'historical' | 'training';
type WizardStep = 'select-type' | 'upload' | 'validate' | 'configure' | 'process' | 'complete';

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

interface ImportedRecord {
  id: string;
  type: 'bus' | 'auction' | 'valuation' | 'training';
}

export default function UnifiedImport({ defaultTab }: { defaultTab?: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'import' | 'manage' | 'history'>(
    (defaultTab === 'manage' || defaultTab === 'history') ? defaultTab : 'import'
  );

  useEffect(() => {
    if (defaultTab === 'manage' || defaultTab === 'history') setActiveTab(defaultTab);
    else if (defaultTab) setActiveTab('import');
  }, [defaultTab]);
  
  const [step, setStep] = useState<WizardStep>('select-type');
  const [importType, setImportType] = useState<ImportType | null>(null);
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [parsedData, setParsedData] = useState<CSVRow[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processProgress, setProcessProgress] = useState(0);
  const [processStats, setProcessStats] = useState({ success: 0, errors: 0, skipped: 0 });
  const [dragActive, setDragActive] = useState(false);
  const [importedRecords, setImportedRecords] = useState<ImportedRecord[]>([]);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [isReverting, setIsReverting] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  
  // Row selection option
  const [rowOption, setRowOption] = useState<ImportRowOption>('all');
  
  // Retry failed rows state
  const [retryMode, setRetryMode] = useState(false);
  const [failedRowsData, setFailedRowsData] = useState<CSVRow[]>([]);
  
  // Batch processing state - increased batch size for bulk inserts
  const BATCH_SIZE = 50;
  const [errorDetails, setErrorDetails] = useState<{ row: number; error: string; rowData?: CSVRow }[]>([]);
  const [batchProgress, setBatchProgress] = useState<BatchProgress>({
    currentBatch: 0,
    totalBatches: 0,
    processedRows: 0,
    totalRows: 0,
    successCount: 0,
    errorCount: 0,
    skippedCount: 0,
    currentAction: 'Preparing...',
    startTime: new Date(),
    batchStartTime: new Date(),
  });

  const selectedTypeInfo = IMPORT_TYPES.find(t => t.id === importType);
  
  // Get filtered data based on row option
  const filteredData = useMemo(() => {
    if (retryMode && failedRowsData.length > 0) {
      return failedRowsData;
    }
    return filterDataByOption(parsedData, rowOption);
  }, [parsedData, rowOption, retryMode, failedRowsData]);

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

  const handleCancelUpload = () => {
    if (isProcessing && abortControllerRef.current) {
      abortControllerRef.current.abort();
      setIsProcessing(false);
      toast.info('Import cancelled');
    }
    setCancelDialogOpen(false);
    resetWizard();
  };

  const handleRevertImport = async () => {
    if (importedRecords.length === 0) return;
    
    setIsReverting(true);
    try {
      // Group records by type
      const busIds = importedRecords.filter(r => r.type === 'bus').map(r => r.id);
      const trainingIds = importedRecords.filter(r => r.type === 'training').map(r => r.id);
      
      // Delete in reverse order of creation
      if (trainingIds.length > 0) {
        await supabase.from('training_data').delete().in('id', trainingIds);
      }
      
      if (busIds.length > 0) {
        // Valuations and auction history will cascade or we delete them first
        await supabase.from('valuation_logs').delete().in('bus_id', busIds);
        await supabase.from('buses').delete().in('id', busIds);
      }

      queryClient.invalidateQueries({ queryKey: ['buses'] });
      queryClient.invalidateQueries({ queryKey: ['training-data'] });
      queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });
      
      toast.success(`Reverted ${importedRecords.length} imported records`);
      resetWizard();
    } catch (error) {
      console.error('Revert error:', error);
      toast.error('Failed to revert import');
    } finally {
      setIsReverting(false);
    }
  };

  const processHistoricalData = async (signal: AbortSignal, dataToProcess: CSVRow[]) => {
    let success = 0, errors = 0, skipped = 0;
    const total = dataToProcess.length;
    const totalBatches = Math.ceil(total / BATCH_SIZE);
    const newRecords: ImportedRecord[] = [];
    const newErrorDetails: { row: number; error: string; rowData?: CSVRow }[] = [];

    // Cache for VIN -> bus_id to avoid repeated lookups
    const vinToBusId = new Map<string, string>();

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      if (signal.aborted) break;

      const batchStart = batchIndex * BATCH_SIZE;
      const batchEnd = Math.min(batchStart + BATCH_SIZE, total);
      const batchData = dataToProcess.slice(batchStart, batchEnd);

      setBatchProgress(prev => ({
        ...prev,
        currentBatch: batchIndex + 1,
        totalBatches,
        currentAction: `Processing batch ${batchIndex + 1} of ${totalBatches} (rows ${batchStart + 1}-${batchEnd})`,
        batchStartTime: new Date(),
      }));

      for (let i = 0; i < batchData.length; i++) {
        if (signal.aborted) break;
        
        const row = batchData[i];
        const globalIndex = batchStart + i;
        
        try {
          const brand = row.brand || row.make || row.Brand || row.Make || row.Marke || '';
          const model = row.model || row.Model || row.Modell || '';
          
          if (!brand || !model) {
            skipped++;
            setBatchProgress(prev => ({
              ...prev,
              processedRows: globalIndex + 1,
              skippedCount: skipped,
              currentAction: `Skipping row ${globalIndex + 1}: Missing brand/model`,
            }));
            continue;
          }

          setBatchProgress(prev => ({
            ...prev,
            processedRows: globalIndex + 1,
            currentAction: `Processing ${brand} ${model} (row ${globalIndex + 1}/${total})`,
          }));

          let year = new Date().getFullYear() - 15;
          const yearVal = row.year || row.Year || row.firstRegistration || row.first_registration;
          if (yearVal) {
            const parsed = parseInt(yearVal);
            if (!isNaN(parsed) && parsed > 1990) year = parsed;
          }

          const mileageStr = row.km || row.mileage || row.Km || row.Mileage || '0';
          const rawMileage = parseInt(mileageStr.replace(/[^\d]/g, '')) || 0;
          const { value: cleanedMileage } = cleanMileage(rawMileage);

          const priceStr = row.price || row.Price || row.gmv || row.total_price || '0';
          const totalPrice = parseFloat(priceStr.replace(/[^\d.]/g, '')) || 0;
          const assetsInEvent = parseInt(row.assets_in_sale_event || row.assetsInSaleEvent || '1') || 1;

          const euroNorm = row.euro_norm || row.euroNorm || row.EuroNorm;
          const height = parseFloat(row.height || row.Height || '0') || undefined;
          const kw = parseInt(row.kw || row.Kw || row.KW || '0') || undefined;
          const isScrap = parseBoolean(row.scrap_flg || row.scrapFlg || row.blocked);
          const toBeScrapped = parseBoolean(row.to_be_scrapped || row.toBeScrapped);
          const vin = row.vin || row.VIN || row.Vin || null;
          const conditionRating = parseInt(row.condition_rating || row.conditionRating || '7') || 7;
          const serviceHistory = (row.service_history || row.serviceHistory || 'partial').toLowerCase();
          
          // New Fleequid-specific fields
          const seats = parseInt(row.seatsFromS1 || row.seats || row.Seats || '0') || undefined;
          const standingPlaces = parseInt(row.StandingPlacesFromS2 || row.standing_places || row.standingPlaces || '0') || undefined;
          const windowType = row.glasses || row.window_type || row.windowType || undefined;
          const saleEventType = row.sale_event_type || row.saleEventType || (row.event_type?.toLowerCase().includes('buy') ? 'buynow' : 'auction');
          
          // Auction-specific fields
          const saleEventId = row.sale_event_id || row.saleEventId || row.auction_id || row.auctionId || row.lot_id || null;
          const auctionDateStr = row.auction_date || row.auctionDate || row.sale_date || row.purchase_date || null;
          const auctionDate = auctionDateStr ? new Date(auctionDateStr).toISOString().split('T')[0] : null;
          const soldFlag = parseBoolean(row.sold || row.purchase_date);
          const finalPriceStr = row.final_price || row.finalPrice || row.purchase_price || '';
          const finalPrice = finalPriceStr ? parseFloat(finalPriceStr.replace(/[^\d.]/g, '')) || null : null;
          const listingPriceStr = row.listing_price || row.listingPrice || row.starting_price || '';
          const listingPrice = listingPriceStr ? parseFloat(listingPriceStr.replace(/[^\d.]/g, '')) || totalPrice : totalPrice;

          let busId: string | null = null;
          let isNewBus = false;

          // Check if we already have this VIN in our cache
          if (vin && vinToBusId.has(vin)) {
            busId = vinToBusId.get(vin)!;
          } else if (vin) {
            // Look up existing bus by VIN in database
            const { data: existingBus } = await supabase
              .from('buses')
              .select('id')
              .eq('vin', vin)
              .limit(1)
              .maybeSingle();
            
            if (existingBus) {
              busId = existingBus.id;
              vinToBusId.set(vin, busId);
            }
          }

          // If no existing bus found, create a new one
          if (!busId) {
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
                to_be_scrapped: toBeScrapped,
                seats,
                standing_places: standingPlaces,
                window_type: windowType,
                brand,
                condition_rating: conditionRating,
                service_history_type: serviceHistory === 'full' ? 'full' : serviceHistory === 'partial' ? 'partial' : 'none',
                status: 'valued',
                user_id: user?.id
              })
              .select()
              .single();

            if (busError) {
              errors++;
              newErrorDetails.push({ 
                row: globalIndex + 1, 
                error: `Bus insert failed: ${busError.message || busError.code || 'Unknown error'}`,
                rowData: row
              });
              setBatchProgress(prev => ({ ...prev, errorCount: errors }));
              continue;
            }

            busId = bus.id;
            isNewBus = true;
            if (vin) vinToBusId.set(vin, busId);
            newRecords.push({ id: bus.id, type: 'bus' });
          }

          // Insert auction history record - VIN + sale_event_id is the unique key
          // If totalPrice > 0 or we have a sale_event_id, create an auction record
          if (vin && (totalPrice > 0 || saleEventId)) {
            const auctionPayload = {
              vin,
              sale_event_id: saleEventId,
              sale_event_type: saleEventType,
              total_price: totalPrice || null,
              assets_in_sale_event: assetsInEvent,
              auction_date: auctionDate,
              sold: soldFlag,
              listing_price: listingPrice || null,
              final_price: finalPrice,
              source: row.source || 'CSV Import'
            };

            // Use upsert with the composite constraint - if same VIN + sale_event_id exists, update it
            const { data: auctionData, error: auctionError } = await supabase
              .from('auction_history')
              .upsert(auctionPayload, { 
                onConflict: 'vin,sale_event_id',
                ignoreDuplicates: false 
              })
              .select()
              .single();
            
            if (auctionError) {
              // Log the error but don't fail the entire row - bus was still created
              console.warn(`Auction insert warning for row ${globalIndex + 1}:`, auctionError.message);
              newErrorDetails.push({ 
                row: globalIndex + 1, 
                error: `Auction record warning: ${auctionError.message}`,
                rowData: row
              });
            } else if (auctionData) {
              newRecords.push({ id: auctionData.id, type: 'auction' });
            }
          }

          // Only create valuation for new buses (avoid duplicate valuations)
          if (isNewBus) {
            const busData: BusData = {
              id: busId,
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
              toBeScrapped,
              seats,
              standingPlaces,
              brand,
            };

            const sellerPersona: SellerPersona = { orgName: 'Import', urgencyScore: 5, storageCostPerDay: 15 };
            const buyerPersona: BuyerPersona = { region: 'Local EU', maxBudget: 150000, shippingSensitivity: 'medium' };
            
            const valuation = calculateReservePrice(busData, sellerPersona, buyerPersona);

            const { data: valLog } = await supabase.from('valuation_logs').insert({
              bus_id: busId,
              user_id: user?.id,
              input_data: JSON.parse(JSON.stringify({ busData, sellerPersona, buyerPersona })),
              output_data: JSON.parse(JSON.stringify(valuation)),
              recommended_price: valuation.recommendedReservePrice,
              confidence_score: valuation.confidenceScore,
              reasoning: valuation.reasoning
            }).select().single();
            
            if (valLog) {
              newRecords.push({ id: valLog.id, type: 'valuation' });
            }
          }

          success++;
          setBatchProgress(prev => ({ ...prev, successCount: success }));
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : String(err);
          console.error('Error processing row:', err);
          errors++;
          newErrorDetails.push({ 
            row: globalIndex + 1, 
            error: `Processing error: ${errorMsg}`,
            rowData: row
          });
          setBatchProgress(prev => ({ ...prev, errorCount: errors }));
        }

        setProcessProgress(Math.round(((globalIndex + 1) / total) * 100));
        setProcessStats({ success, errors, skipped });
      }

      // Small delay between batches to prevent overwhelming the database
      if (batchIndex < totalBatches - 1 && !signal.aborted) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }

    setImportedRecords(newRecords);
    setErrorDetails(newErrorDetails);
    return { success, errors, skipped, errorDetails: newErrorDetails };
  };

  const processTrainingData = async (signal: AbortSignal, dataToProcess: CSVRow[]) => {
    let success = 0, errors = 0, skipped = 0;
    const total = dataToProcess.length;
    const totalBatches = Math.ceil(total / BATCH_SIZE);
    const newRecords: ImportedRecord[] = [];
    const newErrorDetails: { row: number; error: string; rowData?: CSVRow }[] = [];

    for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
      if (signal.aborted) break;

      const batchStart = batchIndex * BATCH_SIZE;
      const batchEnd = Math.min(batchStart + BATCH_SIZE, total);
      const batchData = dataToProcess.slice(batchStart, batchEnd);

      setBatchProgress(prev => ({
        ...prev,
        currentBatch: batchIndex + 1,
        totalBatches,
        currentAction: `Preparing bulk insert for batch ${batchIndex + 1} of ${totalBatches}`,
        batchStartTime: new Date(),
      }));

      // Prepare batch for bulk insert
      const validRows: any[] = [];
      const validRowIndices: number[] = [];
      
      for (let i = 0; i < batchData.length; i++) {
        const row = batchData[i];
        const globalIndex = batchStart + i;
        
        const dataType = row.data_type || row.dataType || 'sale_outcome';
        const actualPrice = parseFloat((row.actual_price || row.actualPrice || '0').replace(/[^\d.]/g, '')) || null;

        if (!actualPrice) {
          skipped++;
          continue;
        }

        validRows.push({
          data_type: dataType,
          make: row.make || row.brand || null,
          model: row.model || null,
          year: parseInt(row.year || '') || null,
          mileage: parseInt((row.mileage || row.km || '').replace(/[^\d]/g, '')) || null,
          condition_rating: parseInt(row.condition_rating || row.conditionRating || '') || null,
          service_history_type: row.service_history_type || row.serviceHistoryType || null,
          predicted_price: parseFloat((row.predicted_price || row.predictedPrice || '').replace(/[^\d.]/g, '')) || null,
          actual_price: actualPrice,
          source: row.source || null,
          adjustment_reason: row.adjustment_reason || row.adjustmentReason || null,
        });
        validRowIndices.push(globalIndex);
      }

      // Bulk insert all valid rows in this batch
      if (validRows.length > 0) {
        setBatchProgress(prev => ({
          ...prev,
          currentAction: `Bulk inserting ${validRows.length} training records...`,
        }));

        const { data, error } = await supabase
          .from('training_data')
          .insert(validRows)
          .select('id');

        if (error) {
          errors += validRows.length;
          newErrorDetails.push({ row: batchStart, error: error.message });
          setBatchProgress(prev => ({ ...prev, errorCount: errors }));
        } else if (data) {
          success += data.length;
          data.forEach(record => {
            newRecords.push({ id: record.id, type: 'training' });
          });
          setBatchProgress(prev => ({ ...prev, successCount: success }));
        }
      }

      setBatchProgress(prev => ({
        ...prev,
        processedRows: batchEnd,
        skippedCount: skipped,
      }));

      setProcessProgress(Math.round((batchEnd / total) * 100));
      setProcessStats({ success, errors, skipped });

      // Small delay between batches
      if (batchIndex < totalBatches - 1 && !signal.aborted) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
    }

    setImportedRecords(newRecords);
    setErrorDetails(newErrorDetails);
    return { success, errors, skipped, errorDetails: newErrorDetails };
  };

  const handleProcess = async () => {
    if (!importType || filteredData.length === 0) return;

    const dataToImport = filteredData;
    const totalBatches = Math.ceil(dataToImport.length / BATCH_SIZE);
    const startTime = new Date();
    
    abortControllerRef.current = new AbortController();
    setIsProcessing(true);
    setStep('process');
    setProcessProgress(0);
    setProcessStats({ success: 0, errors: 0, skipped: 0 });
    setImportedRecords([]);
    setErrorDetails([]);
    setBatchProgress({
      currentBatch: 0,
      totalBatches,
      processedRows: 0,
      totalRows: dataToImport.length,
      successCount: 0,
      errorCount: 0,
      skippedCount: 0,
      currentAction: retryMode ? 'Retrying failed rows...' : 'Initializing bulk import...',
      startTime,
      batchStartTime: startTime,
    });

    let stats: { success: number; errors: number; skipped: number; errorDetails?: { row: number; error: string; rowData?: CSVRow }[] } = 
      { success: 0, errors: 0, skipped: 0 };

    try {
      stats = importType === 'historical' 
        ? await processHistoricalData(abortControllerRef.current.signal, dataToImport)
        : await processTrainingData(abortControllerRef.current.signal, dataToImport);

      const endTime = new Date();
      const durationSeconds = Math.round((endTime.getTime() - startTime.getTime()) / 1000);

      // Save import history (cast needed until types regenerate)
      if (user && !abortControllerRef.current.signal.aborted) {
        await supabase.from('import_history' as any).insert({
          user_id: user.id,
          import_type: importType,
          file_name: retryMode ? `${uploadedFile?.name || 'retry'} (retry)` : uploadedFile?.name || null,
          total_rows: dataToImport.length,
          success_count: stats.success,
          error_count: stats.errors,
          skipped_count: stats.skipped,
          duration_seconds: durationSeconds,
          status: stats.errors > 0 ? 'partial' : 'completed',
          imported_record_ids: JSON.stringify(importedRecords),
          error_details: JSON.stringify(stats.errorDetails?.map(e => ({ row: e.row, error: e.error })) || []),
        } as any);
      }

      if (!abortControllerRef.current.signal.aborted) {
        queryClient.invalidateQueries({ queryKey: ['recent-valuations'] });
        queryClient.invalidateQueries({ queryKey: ['buses'] });
        queryClient.invalidateQueries({ queryKey: ['training-data'] });
        queryClient.invalidateQueries({ queryKey: ['ml-dashboard-training-data'] });
        queryClient.invalidateQueries({ queryKey: ['import-history'] });

        setStep('complete');
        
        if (stats.success > 0) {
          toast.success(`Successfully imported ${stats.success} records in ${durationSeconds}s`);
        }
      }
    } catch (error) {
      console.error('Import error:', error);
      toast.error('Import failed');
      
      // Log failed import
      if (user) {
        await supabase.from('import_history' as any).insert({
          user_id: user.id,
          import_type: importType,
          file_name: uploadedFile?.name || null,
          total_rows: parsedData.length,
          success_count: stats.success,
          error_count: stats.errors,
          skipped_count: stats.skipped,
          status: 'failed',
          imported_record_ids: JSON.stringify(importedRecords),
          error_details: JSON.stringify([{ row: 0, error: String(error) }]),
        } as any);
      }
    } finally {
      setIsProcessing(false);
      abortControllerRef.current = null;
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
    setImportedRecords([]);
    setRowOption('all');
    setRetryMode(false);
    setFailedRowsData([]);
    setErrorDetails([]);
  };

  const handleRetryFailedRows = () => {
    if (errorDetails.length === 0) return;
    
    // Extract failed row data from error details
    const failedRows = errorDetails
      .filter(e => e.rowData)
      .map(e => e.rowData as CSVRow);
    
    if (failedRows.length === 0) {
      toast.error('No failed row data available for retry');
      return;
    }
    
    setFailedRowsData(failedRows);
    setRetryMode(true);
    setStep('configure');
    toast.info(`Prepared ${failedRows.length} failed rows for retry`);
  };

  const canProceed = useMemo(() => {
    switch (step) {
      case 'select-type': return !!importType;
      case 'upload': return parsedData.length > 0;
      case 'validate': return true;
      case 'configure': return true;
      default: return false;
    }
  }, [step, importType, parsedData.length]);

  const goNext = () => {
    switch (step) {
      case 'select-type': setStep('upload'); break;
      case 'upload': setStep('validate'); break;
      case 'validate': setStep('configure'); break;
      case 'configure': handleProcess(); break;
    }
  };

  const goBack = () => {
    switch (step) {
      case 'upload': setStep('select-type'); break;
      case 'validate': setStep('upload'); break;
      case 'configure': setStep('validate'); break;
    }
  };

  const stepLabels = ['Type', 'Upload', 'Validate', 'Confirm', 'Import'];
  const stepKeys: WizardStep[] = ['select-type', 'upload', 'validate', 'configure', 'process'];
  const currentStepIndex = stepKeys.indexOf(step);

  return (
    <div className="animate-fade-in max-w-4xl mx-auto">
      <header className="page-header">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="page-title flex items-center gap-2">
              <Upload className="w-8 h-8" />
              {t('import.title', 'Unified Data Import')}
            </h1>
            <p className="page-description">
              {t('import.description', 'Import historical auction data or ML training feedback in one unified workflow.')}
            </p>
          </div>
          {step !== 'select-type' && step !== 'complete' && (
            <Button variant="outline" onClick={() => setCancelDialogOpen(true)} className="gap-2">
              <X className="w-4 h-4" />
              {t('import.cancelImport', 'Cancel Import')}
            </Button>
          )}
        </div>
      </header>

      {/* Progress Steps */}
      <div className="flex items-center justify-center mb-8">
        {stepLabels.map((label, idx) => (
          <div key={label} className="flex items-center">
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-colors ${
                currentStepIndex === idx ? 'bg-primary text-primary-foreground' :
                currentStepIndex > idx ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
              }`}>
                {currentStepIndex > idx ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
              </div>
              <span className="text-xs mt-1 text-muted-foreground">{label}</span>
            </div>
            {idx < stepLabels.length - 1 && (
              <div className={`w-12 h-0.5 mx-2 ${
                currentStepIndex > idx ? 'bg-primary/50' : 'bg-muted'
              }`} />
            )}
          </div>
        ))}
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'import' | 'manage' | 'history')} className="space-y-6">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="import" className="gap-2">
            <Upload className="w-4 h-4" />
            {t('models.importData', 'Import Data')}
          </TabsTrigger>
          <TabsTrigger value="manage" className="gap-2">
            <Database className="w-4 h-4" />
            {t('models.manageData', 'Manage Data')}
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2">
            <History className="w-4 h-4" />
            {t('nav.sub.history', 'History')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="manage">
          <DataManagement />
        </TabsContent>

        <TabsContent value="history">
          <ImportHistory />
        </TabsContent>

        <TabsContent value="import">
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

          {/* Step: Validate */}
          {step === 'validate' && importType && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">Data Validation</h2>
                <Badge variant="outline" className="gap-1">
                  {parsedData.length} rows
                </Badge>
              </div>

              <ValidationPreview 
                data={parsedData} 
                headers={csvHeaders} 
                importType={importType}
              />
            </div>
          )}

          {step === 'configure' && importType && (
            <div className="space-y-6">
              <h2 className="text-xl font-semibold">
                {retryMode ? 'Retry Failed Rows' : 'Confirm Import Settings'}
              </h2>

              {/* Row Selection Options - only show if not in retry mode */}
              {!retryMode && (
                <ImportOptionsSelector
                  data={parsedData}
                  headers={csvHeaders}
                  selectedOption={rowOption}
                  onOptionChange={setRowOption}
                  importType={importType}
                />
              )}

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
                      <p className="font-medium">
                        {retryMode ? (
                          <span className="text-amber-600">{failedRowsData.length} (retry)</span>
                        ) : (
                          <>
                            {filteredData.length.toLocaleString()}
                            {rowOption !== 'all' && parsedData.length !== filteredData.length && (
                              <span className="text-muted-foreground ml-1">
                                of {parsedData.length.toLocaleString()}
                              </span>
                            )}
                          </>
                        )}
                      </p>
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

                  {retryMode && (
                    <Alert className="border-amber-500/50 bg-amber-500/10">
                      <RefreshCw className="w-4 h-4 text-amber-600" />
                      <AlertTitle className="text-amber-600">Retry Mode</AlertTitle>
                      <AlertDescription>
                        Re-processing {failedRowsData.length} rows that failed in the previous import attempt.
                      </AlertDescription>
                    </Alert>
                  )}

                  <Alert>
                    <Shield className="w-4 h-4" />
                    <AlertTitle>Import Protection</AlertTitle>
                    <AlertDescription>
                      You can revert this import after completion if needed. All imported records will be tracked.
                    </AlertDescription>
                  </Alert>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Step: Process */}
          {step === 'process' && (
            <div className="space-y-6">
              <BatchProgressTracker 
                progress={batchProgress} 
                isProcessing={isProcessing} 
              />
              
              <Button 
                variant="outline" 
                onClick={() => setCancelDialogOpen(true)}
                className="w-full gap-2"
              >
                <X className="w-4 h-4" />
                Cancel Import
              </Button>
            </div>
          )}

          {/* Step: Complete */}
          {step === 'complete' && (
            <div className="space-y-6">
              <Card className={processStats.errors > 0 ? 'border-amber-500' : 'border-success'}>
                <CardHeader>
                  <CardTitle className={`flex items-center gap-2 ${processStats.errors > 0 ? 'text-amber-600' : 'text-success'}`}>
                    {processStats.errors > 0 ? (
                      <AlertTriangle className="w-6 h-6" />
                    ) : (
                      <CheckCircle2 className="w-6 h-6" />
                    )}
                    {processStats.errors > 0 ? 'Import Completed with Errors' : 'Import Complete!'}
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

                  {/* Error Details */}
                  {errorDetails.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-muted-foreground">Error Details</Label>
                      <ScrollArea className="h-[150px] rounded-lg border p-3 bg-muted/50">
                        {errorDetails.slice(0, 20).map((err, i) => (
                          <div key={i} className="text-sm py-1 border-b border-border/50 last:border-0">
                            <span className="font-mono text-muted-foreground">Row {err.row}:</span>{' '}
                            <span className="text-destructive">{err.error}</span>
                          </div>
                        ))}
                        {errorDetails.length > 20 && (
                          <p className="text-sm text-muted-foreground mt-2 pt-2 border-t">
                            +{errorDetails.length - 20} more errors...
                          </p>
                        )}
                      </ScrollArea>
                    </div>
                  )}

                  <Separator />

                  <div className="flex gap-3 justify-center flex-wrap">
                    {/* Retry Failed Rows Button */}
                    {errorDetails.length > 0 && errorDetails.some(e => e.rowData) && (
                      <Button 
                        variant="outline" 
                        onClick={handleRetryFailedRows}
                        className="gap-2 border-amber-500/50 text-amber-600 hover:bg-amber-500/10"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Retry Failed Rows ({errorDetails.filter(e => e.rowData).length})
                      </Button>
                    )}
                    
                    {importedRecords.length > 0 && (
                      <Button 
                        variant="outline" 
                        onClick={handleRevertImport}
                        disabled={isReverting}
                        className="gap-2"
                      >
                        {isReverting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <RotateCcw className="w-4 h-4" />
                        )}
                        Revert Import
                      </Button>
                    )}
                    <Button variant="outline" onClick={resetWizard}>
                      Import More Data
                    </Button>
                    {importType === 'historical' ? (
                      <Button onClick={() => navigate('/')}>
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
        </TabsContent>
      </Tabs>

      {/* Cancel Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-yellow-500" />
              Cancel Import?
            </DialogTitle>
            <DialogDescription>
              {isProcessing 
                ? 'The import is in progress. Cancelling will stop the process and discard any uncommitted changes.'
                : 'Are you sure you want to cancel? Any progress will be lost.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
              Continue Import
            </Button>
            <Button variant="destructive" onClick={handleCancelUpload}>
              Cancel Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

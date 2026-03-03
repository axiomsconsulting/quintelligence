import { useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import Papa from "papaparse";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import {
  Upload, Link as LinkIcon, FileText, Sparkles, Loader2, CheckCircle2,
  XCircle, ArrowLeft, ArrowRight, Bus, Image as ImageIcon, AlertCircle,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from '@/contexts/TranslationContext';
import { toast } from "sonner";
import {
  calculateReservePrice,
  BusData,
  SellerPersona,
  BuyerPersona,
  getOriginalSellingPrice,
} from "@/lib/valuation-engine";

interface BusEntry {
  vin?: string;
  make?: string;
  model?: string;
  year?: number;
  mileage?: number;
  euroNorm?: string;
  conditionRating?: number;
  kw?: number;
  height?: number;
  imageUrl?: string;
  sourceUrl?: string;
}

interface CsvMapping {
  csvHeader: string;
  busField: string;
  confidence: number;
}

type Step = "input" | "preview" | "processing" | "results";

export default function BulkValuation() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<Step>("input");
  const [activeTab, setActiveTab] = useState("urls");

  // Input state
  const [textInput, setTextInput] = useState("");
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [csvMappings, setCsvMappings] = useState<CsvMapping[]>([]);

  // Processing state
  const [isDetecting, setIsDetecting] = useState(false);
  const [isMappingCsv, setIsMappingCsv] = useState(false);
  const [buses, setBuses] = useState<BusEntry[]>([]);
  const [processing, setProcessing] = useState(false);
  const [processedCount, setProcessedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [results, setResults] = useState<
    Array<{ bus: BusEntry; success: boolean; valuationId?: string; price?: number; error?: string }>
  >([]);

  // ---- CSV parsing ----
  const handleCsvSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCsvFile(file);

    Papa.parse(file, {
      preview: 6,
      complete: (result) => {
        const rows = result.data as string[][];
        if (rows.length > 0) {
          setCsvHeaders(rows[0]);
          setCsvRows(rows.slice(1));
        }
      },
    });
  };

  const handleMapCsv = async () => {
    if (csvHeaders.length === 0) return;
    setIsMappingCsv(true);
    try {
      const { data, error } = await supabase.functions.invoke("bulk-valuate", {
        body: {
          mode: "map_csv",
          payload: { headers: csvHeaders, sampleRows: csvRows },
        },
      });
      if (error) throw error;
      if (data?.mappings) {
        setCsvMappings(data.mappings);
        setStep("preview");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to map CSV fields");
    } finally {
      setIsMappingCsv(false);
    }
  };

  const applyCsvMappings = async () => {
    if (!csvFile) return;
    // Parse the full file with the mappings
    Papa.parse(csvFile, {
      complete: (result) => {
        const allRows = result.data as string[][];
        const headers = allRows[0];
        const dataRows = allRows.slice(1).filter((r) => r.some((c) => c?.trim()));

        const mapped: BusEntry[] = dataRows.map((row) => {
          const entry: BusEntry = {};
          csvMappings.forEach((m) => {
            if (m.busField === "skip") return;
            const idx = headers.indexOf(m.csvHeader);
            if (idx < 0 || !row[idx]) return;
            const val = row[idx].trim();
            switch (m.busField) {
              case "vin": entry.vin = val; break;
              case "make": entry.make = val; break;
              case "model": entry.model = val; break;
              case "year": entry.year = parseInt(val) || undefined; break;
              case "mileage": entry.mileage = parseInt(val.replace(/[^\d]/g, "")) || undefined; break;
              case "euroNorm": entry.euroNorm = val; break;
              case "conditionRating": entry.conditionRating = parseFloat(val) || undefined; break;
              case "kw": entry.kw = parseInt(val) || undefined; break;
              case "height": entry.height = parseFloat(val) || undefined; break;
              case "imageUrl": entry.imageUrl = val; break;
              case "sourceUrl": entry.sourceUrl = val; break;
            }
          });
          return entry;
        });

        setBuses(mapped.filter((b) => b.make || b.vin));
        setStep("preview");
      },
    });
  };

  // ---- Text/URL detection ----
  const handleDetectInput = async () => {
    if (!textInput.trim()) return;
    setIsDetecting(true);
    try {
      const { data, error } = await supabase.functions.invoke("bulk-valuate", {
        body: { mode: "detect_input", payload: { text: textInput } },
      });
      if (error) throw error;

      if (data?.input_type === "urls" && data.urls?.length > 0) {
        // Fetch all URLs
        toast.info(`Fetching ${data.urls.length} URLs...`);
        const { data: fetchData, error: fetchErr } = await supabase.functions.invoke(
          "bulk-valuate",
          { body: { mode: "fetch_urls", payload: { urls: data.urls } } }
        );
        if (fetchErr) throw fetchErr;

        const fetched: BusEntry[] =
          fetchData?.results
            ?.filter((r: any) => r.bus)
            .map((r: any) => r.bus) || [];
        setBuses(fetched);
        if (fetched.length > 0) {
          setStep("preview");
          toast.success(`Extracted ${fetched.length} bus(es) from URLs`);
        } else {
          toast.error("No bus data found in the provided URLs");
        }
      } else if (data?.buses?.length > 0) {
        setBuses(data.buses);
        setStep("preview");
        toast.success(`Found ${data.buses.length} bus(es) in input`);
      } else if (data?.vins?.length > 0) {
        // VINs only — create partial entries
        const vinEntries: BusEntry[] = data.vins.map((v: string) => ({ vin: v }));
        setBuses(vinEntries);
        setStep("preview");
        toast.success(`Found ${data.vins.length} VIN(s)`);
      } else {
        toast.error(data?.summary || "Could not detect any bus data");
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to analyse input");
    } finally {
      setIsDetecting(false);
    }
  };

  // ---- Batch valuation ----
  const runBatchValuation = useCallback(async () => {
    if (!user || buses.length === 0) return;
    setStep("processing");
    setProcessing(true);
    setTotalCount(buses.length);
    setProcessedCount(0);
    const batchResults: typeof results = [];

    const seller: SellerPersona = { orgName: "Bulk Upload", urgencyScore: 5, storageCostPerDay: 10 };
    const buyer: BuyerPersona = { region: "Local EU", maxBudget: 500000, shippingSensitivity: "medium" };

    for (const bus of buses) {
      try {
        if (!bus.make || !bus.model || !bus.year) {
          batchResults.push({ bus, success: false, error: "Missing make, model, or year" });
          setProcessedCount((c) => c + 1);
          continue;
        }

        const baseline = await getOriginalSellingPrice(bus.make, bus.model, undefined, bus.year);

        const busData: BusData = {
          make: bus.make,
          model: bus.model,
          year: bus.year,
          mileage: bus.mileage || 0,
          vin: bus.vin,
          serviceHistoryType: "partial",
          conditionRating: bus.conditionRating || 7,
          euroNorm: bus.euroNorm,
          height: bus.height,
          kw: bus.kw,
          scrapFlg: false,
          brand: bus.make,
          _baselinePrice: baseline.originalPrice,
          _baselineSource: baseline.source,
          _baselineConfidence: baseline.confidence,
        };

        const valuation = calculateReservePrice(busData, seller, buyer);

        // Save bus record first
        const { data: savedBus, error: busErr } = await supabase
          .from("buses")
          .insert({
            make: bus.make,
            model: bus.model,
            year: bus.year,
            mileage: bus.mileage || 0,
            vin: bus.vin || null,
            euro_norm: bus.euroNorm || null,
            condition_rating: bus.conditionRating || 7,
            kw: bus.kw || null,
            height: bus.height || null,
            brand: bus.make,
            status: "valued",
            user_id: user.id,
          })
          .select("id")
          .single();

        if (busErr) throw busErr;

        // Save to valuation_logs linked to bus
        const { data: saved, error: saveErr } = await supabase
          .from("valuation_logs")
          .insert({
            bus_id: savedBus.id,
            input_data: JSON.parse(JSON.stringify({ busData: bus })),
            output_data: JSON.parse(JSON.stringify(valuation)),
            recommended_price: valuation.recommendedReservePrice,
            confidence_score: valuation.confidenceScore,
            reasoning: valuation.reasoning,
            user_id: user.id,
            image_url: bus.imageUrl || null,
          } as any)
          .select("id")
          .single();

        if (saveErr) throw saveErr;

        batchResults.push({
          bus,
          success: true,
          valuationId: saved.id,
          price: valuation.recommendedReservePrice,
        });
      } catch (err) {
        batchResults.push({
          bus,
          success: false,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
      setProcessedCount((c) => c + 1);
    }

    setResults(batchResults);
    setProcessing(false);
    setStep("results");
    queryClient.invalidateQueries({ queryKey: ["valuation-history"] });
    queryClient.invalidateQueries({ queryKey: ["buses"] });
    queryClient.invalidateQueries({ queryKey: ["all-valuation-bus-map"] });
    const successCount = batchResults.filter((r) => r.success).length;
    toast.success(`${successCount}/${batchResults.length} valuations completed`);
  }, [buses, user, queryClient]);

  // ---- Update CSV mapping ----
  const updateMapping = (csvHeader: string, newField: string) => {
    setCsvMappings((prev) =>
      prev.map((m) => (m.csvHeader === csvHeader ? { ...m, busField: newField } : m))
    );
  };

  const successCount = results.filter((r) => r.success).length;
  const errorCount = results.filter((r) => !r.success).length;

  return (
    <div className="animate-fade-in max-w-4xl mx-auto">
      <header className="page-header">
        <Button variant="ghost" onClick={() => navigate("/valuation")} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> {t('bulk.backToValuation', 'Back to Valuation')}
        </Button>
        <h1 className="page-title">{t('bulk.title', 'Bulk Valuation')}</h1>
        <p className="page-description">
          {t('bulk.description', 'Upload a CSV, paste multiple URLs, or enter listing data to valuate multiple buses at once.')}
        </p>
      </header>

      {/* Step: Input */}
      {step === "input" && (
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="urls" className="gap-2">
              <LinkIcon className="h-4 w-4" /> URLs / Text
            </TabsTrigger>
            <TabsTrigger value="csv" className="gap-2">
              <Upload className="h-4 w-4" /> CSV Upload
            </TabsTrigger>
            <TabsTrigger value="paste" className="gap-2">
              <FileText className="h-4 w-4" /> Paste Data
            </TabsTrigger>
          </TabsList>

          {/* URLs / Text tab */}
          <TabsContent value="urls">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Paste URLs or Text</CardTitle>
                <CardDescription>
                  Paste one or more listing URLs (one per line), VINs, or any bus listing text.
                  AI will detect the format and extract vehicle data automatically.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder={`https://www.truckscout24.com/listing/...\nhttps://www.autoline.com/bus/...\n\nor paste VINs:\nWDB9066572P123456\nWDB9066572P654321`}
                  rows={8}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                />
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-purple-500" />
                  <span className="text-sm text-muted-foreground">
                    AI will detect URLs, VINs, or listing data and extract hero images
                  </span>
                </div>
                <Button
                  onClick={handleDetectInput}
                  disabled={isDetecting || !textInput.trim()}
                  className="gap-2"
                >
                  {isDetecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {isDetecting ? "Analysing..." : "Detect & Extract"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* CSV tab */}
          <TabsContent value="csv">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">CSV Upload</CardTitle>
                <CardDescription>
                  Upload a CSV file with bus data. AI will map your columns to the correct fields.
                  Include an image URL column for listing photos.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <input
                  type="file"
                  accept=".csv,.tsv,.txt"
                  onChange={handleCsvSelect}
                  className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
                />
                {csvHeaders.length > 0 && (
                  <>
                    <div className="rounded-lg border overflow-auto max-h-48">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            {csvHeaders.map((h) => (
                              <TableHead key={h} className="text-xs whitespace-nowrap">
                                {h}
                              </TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {csvRows.slice(0, 3).map((row, i) => (
                            <TableRow key={i}>
                              {row.map((cell, j) => (
                                <TableCell key={j} className="text-xs whitespace-nowrap">
                                  {cell}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    <Button
                      onClick={handleMapCsv}
                      disabled={isMappingCsv}
                      className="gap-2"
                    >
                      {isMappingCsv ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Sparkles className="h-4 w-4" />
                      )}
                      {isMappingCsv ? "Mapping Fields..." : "AI Map Fields"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Paste tab (same as URLs but with different placeholder) */}
          <TabsContent value="paste">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Paste Listing Data</CardTitle>
                <CardDescription>
                  Paste raw listing text, spreadsheet data, or any format.
                  AI will extract bus information from any text.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder={`Mercedes-Benz Tourismo 2018, 320,000km, Euro 6, VIN: WDB9066572P123456\nMAN Lion's Coach 2019, 180,000km, Euro 6\nSetra S515HD 2017, 450,000km, Euro 5`}
                  rows={8}
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                />
                <Button
                  onClick={handleDetectInput}
                  disabled={isDetecting || !textInput.trim()}
                  className="gap-2"
                >
                  {isDetecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  {isDetecting ? "Extracting..." : "Extract Bus Data"}
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Step: Preview (CSV mapping or extracted buses) */}
      {step === "preview" && csvMappings.length > 0 && buses.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Field Mapping</CardTitle>
            <CardDescription>
              Review and adjust how your CSV columns map to bus data fields.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
              {csvMappings.map((m) => (
                <div key={m.csvHeader} className="flex items-center gap-3">
                  <span className="text-sm font-medium min-w-[140px] truncate">
                    {m.csvHeader}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  <Select
                    value={m.busField}
                    onValueChange={(v) => updateMapping(m.csvHeader, v)}
                  >
                    <SelectTrigger className="w-[160px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[
                        "vin", "make", "model", "year", "mileage", "euroNorm",
                        "conditionRating", "kw", "height", "imageUrl", "sourceUrl", "skip",
                      ].map((f) => (
                        <SelectItem key={f} value={f}>
                          {f}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Badge
                    variant={m.confidence > 0.7 ? "default" : "secondary"}
                    className="text-xs"
                  >
                    {(m.confidence * 100).toFixed(0)}%
                  </Badge>
                </div>
              ))}
            </div>
            <Separator />
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => { setStep("input"); setCsvMappings([]); }}>
                Back
              </Button>
              <Button onClick={applyCsvMappings} className="gap-2">
                <ArrowRight className="h-4 w-4" /> Apply & Preview Buses
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step: Preview extracted buses */}
      {step === "preview" && buses.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Bus className="h-5 w-5" />
              {buses.length} Bus{buses.length !== 1 ? "es" : ""} Found
            </CardTitle>
            <CardDescription>
              Review extracted data before running valuations.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border overflow-auto max-h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">#</TableHead>
                    <TableHead>Make</TableHead>
                    <TableHead>Model</TableHead>
                    <TableHead>Year</TableHead>
                    <TableHead>Mileage</TableHead>
                    <TableHead>VIN</TableHead>
                    <TableHead>Euro</TableHead>
                    <TableHead>Image</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {buses.map((bus, i) => (
                    <TableRow key={i}>
                      <TableCell className="font-mono text-xs">{i + 1}</TableCell>
                      <TableCell>{bus.make || <span className="text-destructive">—</span>}</TableCell>
                      <TableCell>{bus.model || <span className="text-destructive">—</span>}</TableCell>
                      <TableCell>{bus.year || <span className="text-destructive">—</span>}</TableCell>
                      <TableCell>
                        {bus.mileage ? `${bus.mileage.toLocaleString()} km` : "—"}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {bus.vin ? bus.vin.slice(0, 8) + "..." : "—"}
                      </TableCell>
                      <TableCell>{bus.euroNorm || "—"}</TableCell>
                      <TableCell>
                        {bus.imageUrl ? (
                          <ImageIcon className="h-4 w-4 text-green-600" />
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {buses.some((b) => !b.make || !b.model || !b.year) && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                <AlertCircle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Some entries are missing required fields (make, model, year) and will be skipped.
                </p>
              </div>
            )}

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => { setStep("input"); setBuses([]); setCsvMappings([]); }}
              >
                Back
              </Button>
              <Button onClick={runBatchValuation} className="gap-2">
                <Bus className="h-4 w-4" />
                Valuate {buses.filter((b) => b.make && b.model && b.year).length} Bus
                {buses.filter((b) => b.make && b.model && b.year).length !== 1 ? "es" : ""}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step: Processing */}
      {step === "processing" && (
        <Card>
          <CardContent className="py-12">
            <div className="text-center space-y-6">
              <Loader2 className="h-12 w-12 animate-spin text-primary mx-auto" />
              <div>
                <p className="text-lg font-semibold">
                  Processing Valuations
                </p>
                <p className="text-sm text-muted-foreground">
                  {processedCount} of {totalCount} completed
                </p>
              </div>
              <Progress value={(processedCount / totalCount) * 100} className="max-w-md mx-auto" />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step: Results */}
      {step === "results" && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Valuation Results</CardTitle>
              <CardDescription>
                {successCount} successful, {errorCount} failed
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4 mb-4">
                <div className="flex items-center gap-2 text-green-600">
                  <CheckCircle2 className="h-5 w-5" />
                  <span className="font-semibold">{successCount} Completed</span>
                </div>
                {errorCount > 0 && (
                  <div className="flex items-center gap-2 text-destructive">
                    <XCircle className="h-5 w-5" />
                    <span className="font-semibold">{errorCount} Failed</span>
                  </div>
                )}
              </div>

              <div className="rounded-lg border overflow-auto max-h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Status</TableHead>
                      <TableHead>Bus</TableHead>
                      <TableHead>VIN</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Image</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((r, i) => (
                      <TableRow key={i}>
                        <TableCell>
                          {r.success ? (
                            <CheckCircle2 className="h-4 w-4 text-green-600" />
                          ) : (
                            <XCircle className="h-4 w-4 text-destructive" />
                          )}
                        </TableCell>
                        <TableCell>
                          {r.bus.year} {r.bus.make} {r.bus.model}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {r.bus.vin?.slice(0, 11) || "—"}
                        </TableCell>
                        <TableCell className="font-semibold">
                          {r.price
                            ? `€${r.price.toLocaleString()}`
                            : r.error || "—"}
                        </TableCell>
                        <TableCell>
                          {r.bus.imageUrl ? (
                            <img
                              src={r.bus.imageUrl}
                              alt=""
                              className="h-8 w-12 object-cover rounded"
                            />
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell>
                          {r.valuationId && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate(`/valuation/${r.valuationId}`)}
                            >
                              View
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate("/")}>
              Go to Dashboard
            </Button>
            <Button
              onClick={() => {
                setStep("input");
                setBuses([]);
                setResults([]);
                setTextInput("");
                setCsvFile(null);
                setCsvHeaders([]);
                setCsvRows([]);
                setCsvMappings([]);
              }}
            >
              New Batch
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

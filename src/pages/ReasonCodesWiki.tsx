import { useState, useEffect } from 'react';
import { useTranslation } from '@/contexts/TranslationContext';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient, useQuery, useMutation } from '@tanstack/react-query';
import { toast } from 'sonner';
import { 
  DEFAULT_REASON_CODES, 
  REASON_CODE_CATEGORIES, 
  type ReasonCode,
  type ReasonCodeCategory 
} from '@/lib/valuation-engine/reason-codes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { 
  BookOpen, 
  Edit, 
  Save, 
  Plus,
  Search,
  Filter,
  Info,
  Calendar,
  Leaf,
  Gauge,
  AlertTriangle,
  Award,
  Sparkles,
  History,
  TrendingUp,
  User,
  Settings,
  Code,
  FileJson,
  Copy,
  CheckCircle,
  X
} from 'lucide-react';

const CATEGORY_ICONS: Record<string, React.ComponentType<any>> = {
  'calendar': Calendar,
  'leaf': Leaf,
  'gauge': Gauge,
  'alert-triangle': AlertTriangle,
  'award': Award,
  'sparkles': Sparkles,
  'history': History,
  'trending-up': TrendingUp,
  'user': User,
  'settings': Settings,
};

const ML_WEIGHT_COLORS: Record<string, string> = {
  'absolute': 'bg-red-500/10 text-red-600 border-red-500/30',
  'high': 'bg-orange-500/10 text-orange-600 border-orange-500/30',
  'medium': 'bg-yellow-500/10 text-yellow-600 border-yellow-500/30',
  'low': 'bg-blue-500/10 text-blue-600 border-blue-500/30',
  'tie-breaker': 'bg-slate-500/10 text-slate-600 border-slate-500/30',
};

const IMPACT_COLORS: Record<string, string> = {
  'positive': 'bg-emerald-500/10 text-emerald-600',
  'negative': 'bg-red-500/10 text-red-600',
  'neutral': 'bg-slate-500/10 text-slate-600',
  'variable': 'bg-purple-500/10 text-purple-600',
};

function CategoriesTable({ categories, reasonCodes, renderCategoryIcon }: { categories: ReasonCodeCategory[]; reasonCodes: ReasonCode[]; renderCategoryIcon: (icon: string) => React.ReactNode }) {
  const [search, setSearch] = useState('');
  const [sortField, setSortField] = useState<'code' | 'name' | 'count'>('code');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const data = categories.map(cat => ({
    ...cat,
    count: reasonCodes.filter(c => c.category === cat.code).length,
  }));

  const filtered = data.filter(cat => {
    if (!search) return true;
    const s = search.toLowerCase();
    return cat.code.toLowerCase().includes(s) || cat.name.toLowerCase().includes(s) || cat.description.toLowerCase().includes(s);
  });

  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    if (sortField === 'code') cmp = a.code.localeCompare(b.code);
    else if (sortField === 'name') cmp = a.name.localeCompare(b.name);
    else cmp = a.count - b.count;
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const toggleSort = (field: typeof sortField) => {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortField(field); setSortDir('asc'); }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-4">
          <CardTitle className="text-base">Reason Code Categories</CardTitle>
          <div className="relative w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Filter categories..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 h-8 text-sm" />
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10"></TableHead>
              <TableHead className="cursor-pointer w-20" onClick={() => toggleSort('code')}>
                <div className="flex items-center gap-1">Code {sortField === 'code' ? (sortDir === 'asc' ? '↑' : '↓') : ''}</div>
              </TableHead>
              <TableHead className="cursor-pointer" onClick={() => toggleSort('name')}>
                <div className="flex items-center gap-1">Name {sortField === 'name' ? (sortDir === 'asc' ? '↑' : '↓') : ''}</div>
              </TableHead>
              <TableHead>Description</TableHead>
              <TableHead className="cursor-pointer text-right w-24" onClick={() => toggleSort('count')}>
                <div className="flex items-center gap-1 justify-end">Codes {sortField === 'count' ? (sortDir === 'asc' ? '↑' : '↓') : ''}</div>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map(cat => (
              <TableRow key={cat.code}>
                <TableCell className="py-2">
                  <div className="p-1.5 rounded bg-primary/10 w-fit">{renderCategoryIcon(cat.icon)}</div>
                </TableCell>
                <TableCell className="py-2"><Badge variant="outline" className="font-mono text-xs">{cat.code}</Badge></TableCell>
                <TableCell className="py-2 font-medium text-sm">{cat.name}</TableCell>
                <TableCell className="py-2 text-sm text-muted-foreground">{cat.description}</TableCell>
                <TableCell className="py-2 text-right"><Badge variant="secondary">{cat.count}</Badge></TableCell>
              </TableRow>
            ))}
            {sorted.length === 0 && (
              <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">No categories match</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

export default function ReasonCodesWiki({ defaultTab }: { defaultTab?: string }) {
  const { t } = useTranslation();
  const [reasonCodes, setReasonCodes] = useState<ReasonCode[]>(DEFAULT_REASON_CODES);
  const [activeSubTab, setActiveSubTab] = useState(defaultTab || 'codes');

  useEffect(() => {
    if (defaultTab) setActiveSubTab(defaultTab);
  }, [defaultTab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCode, setSelectedCode] = useState<ReasonCode | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingCode, setEditingCode] = useState<ReasonCode | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  
  // Filter reason codes
  const filteredCodes = reasonCodes.filter(code => {
    const matchesSearch = searchQuery === '' || 
      code.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      code.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      code.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = selectedCategory === 'all' || code.category === selectedCategory;
    
    return matchesSearch && matchesCategory;
  });
  
  // Group codes by category
  const codesByCategory = REASON_CODE_CATEGORIES.map(category => ({
    ...category,
    codes: filteredCodes.filter(code => code.category === category.code),
  })).filter(cat => cat.codes.length > 0);
  
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    toast.success('Copied to clipboard');
    setTimeout(() => setCopied(null), 2000);
  };
  
  const handleEditCode = (code: ReasonCode) => {
    setEditingCode({ ...code });
    setIsEditDialogOpen(true);
  };
  
  const handleSaveCode = () => {
    if (!editingCode) return;
    
    const updatedCodes = reasonCodes.map(rc => 
      rc.code === editingCode.code 
        ? { ...editingCode, editedAt: new Date().toISOString(), editedBy: 'Admin' }
        : rc
    );
    
    setReasonCodes(updatedCodes);
    setIsEditDialogOpen(false);
    setEditingCode(null);
    toast.success(`Reason code ${editingCode.code} updated`);
  };
  
  const handleAddCode = () => {
    const newCode: ReasonCode = {
      code: `NEW${String(reasonCodes.length + 1).padStart(3, '0')}`,
      category: 'TEC',
      name: 'New Reason Code',
      description: 'Description of the new reason code',
      impactType: 'neutral',
      confidenceContribution: 0.02,
      priceImpactRange: { min: -0.05, max: 0.05 },
      examples: ['Example 1'],
      dataRequired: ['field1'],
      mlWeight: 'low',
    };
    
    setEditingCode(newCode);
    setIsEditDialogOpen(true);
  };
  
  const renderCategoryIcon = (iconName: string) => {
    const IconComponent = CATEGORY_ICONS[iconName] || Info;
    return <IconComponent className="w-4 h-4" />;
  };
  
  // API Response Example
  const apiResponseExample = JSON.stringify({
    success: true,
    timestamp: "2025-01-25T12:00:00Z",
    apiVersion: "2.0.0",
    pricing: {
      suggestedReservePrice: 85000,
      suggestedStartingPrice: 68000,
      suggestedBuyItNowPrice: 93500,
      expectedFinalPrice: 87500,
      ranges: {
        reserve: { low: 76500, high: 93500, confidence: 0.85 },
        final: { low: 80500, high: 94500, confidence: 0.77 }
      }
    },
    confidence: {
      overall: 0.85,
      level: "high",
      factors: {
        dataCompleteness: 0.9,
        marketDataAvailability: 0.85,
        comparableSalesCount: 0.8,
        modelAccuracy: 0.87
      }
    },
    predictors: [
      {
        code: "EUR001",
        name: "Euro 6 Premium",
        value: "Euro 6",
        impact: "positive",
        priceImpact: 40,
        confidence: 0.95,
        reasoning: "Euro 6 - +40% adjustment (city zone access impact)",
        category: "EUR",
        mlWeight: "high"
      },
      {
        code: "AGE001",
        name: "Standard Depreciation",
        value: "6 years",
        impact: "negative",
        priceImpact: -32,
        confidence: 0.88,
        reasoning: "6.0 years old - 32% depreciation",
        category: "AGE",
        mlWeight: "high"
      }
    ],
    transparency: {
      modelVersion: "2.0.0",
      trainingDataCount: 15000,
      lastTrainedAt: "2025-01-18T00:00:00Z",
      reasonCodes: ["EUR001", "AGE001", "MIL001", "BRD001"],
      decisionPath: [
        "[EUR001] Euro 6 Premium: +40% adjustment",
        "[AGE001] Standard Depreciation: -32% for 6 years",
        "[MIL001] Mileage Adjustment: 285,000 km recorded",
        "[BRD001] Premium Brand Uplift: Mercedes-Benz"
      ]
    },
    assetClassification: {
      category: "active",
      subcategory: "Long-Distance Coach"
    },
    storageData: {
      requestId: "VAL-1706183200000-ABC123XYZ",
      inputHash: "dGVzdGhhc2gx",
      responseSummary: "2019 Mercedes-Benz Tourismo valued at €85,000",
      auditTrail: [
        { timestamp: "2025-01-25T12:00:00Z", action: "REQUEST_RECEIVED", details: "Valuation request initiated" },
        { timestamp: "2025-01-25T12:00:01Z", action: "VALUATION_COMPLETE", details: "Price calculated: €85,000" }
      ]
    }
  }, null, 2);

  return (
    <div className="animate-fade-in">
      <header className="page-header">
        <h1 className="page-title flex items-center gap-2">
          <BookOpen className="w-8 h-8" />
          {t('reasonCodes.title', 'API Reason Codes Wiki')}
        </h1>
        <p className="page-description">
          {t('reasonCodes.wikiDesc', 'Documentation for valuation reason codes, transparency data, and API response structure. These codes explain pricing decisions for audit and explainability purposes.')}
        </p>
      </header>

      <Tabs value={activeSubTab} onValueChange={setActiveSubTab} className="space-y-6">
        <TabsList>
          <TabsTrigger value="codes">{t('reasonCodes.title', 'Reason Codes')}</TabsTrigger>
          <TabsTrigger value="api">{t('reasonCodes.apiResponse', 'API Response Structure')}</TabsTrigger>
          <TabsTrigger value="categories">{t('reasonCodes.categories', 'Categories')}</TabsTrigger>
        </TabsList>

        {/* Reason Codes Tab */}
        <TabsContent value="codes" className="space-y-6">
          {/* Search and Filter */}
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search codes, names, descriptions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={selectedCategory} onValueChange={setSelectedCategory}>
              <SelectTrigger className="w-[200px]">
                <Filter className="w-4 h-4 mr-2" />
                <SelectValue placeholder="Filter by category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {REASON_CODE_CATEGORIES.map(cat => (
                  <SelectItem key={cat.code} value={cat.code}>
                    {cat.code} - {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={handleAddCode} className="gap-2">
              <Plus className="w-4 h-4" />
              Add Code
            </Button>
          </div>

          {/* Codes Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredCodes.map(code => (
              <Card key={code.code} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono text-xs">
                        {code.code}
                      </Badge>
                      <Badge className={ML_WEIGHT_COLORS[code.mlWeight]}>
                        {code.mlWeight}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8"
                        onClick={() => handleCopy(code.code, code.code)}
                      >
                        {copied === code.code ? (
                          <CheckCircle className="w-4 h-4 text-success" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8"
                        onClick={() => handleEditCode(code)}
                      >
                        <Edit className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <CardTitle className="text-base">{code.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-muted-foreground">{code.description}</p>
                  
                  <div className="flex flex-wrap gap-2">
                    <Badge className={IMPACT_COLORS[code.impactType]}>
                      {code.impactType} impact
                    </Badge>
                    <Badge variant="outline">
                      {code.priceImpactRange.min > 0 ? '+' : ''}{(code.priceImpactRange.min * 100).toFixed(0)}% to {code.priceImpactRange.max > 0 ? '+' : ''}{(code.priceImpactRange.max * 100).toFixed(0)}%
                    </Badge>
                  </div>
                  
                  {code.examples.length > 0 && (
                    <div className="text-xs text-muted-foreground">
                      <span className="font-medium">Examples:</span> {code.examples[0]}
                    </div>
                  )}
                  
                  {code.editedAt && (
                    <div className="text-xs text-muted-foreground">
                      Last edited: {new Date(code.editedAt).toLocaleDateString()} by {code.editedBy}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {filteredCodes.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">
              <Info className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No reason codes match your search</p>
            </div>
          )}
        </TabsContent>

        {/* API Response Tab */}
        <TabsContent value="api" className="space-y-6">
          <Alert>
            <Code className="w-4 h-4" />
            <AlertTitle>Extended API Response (v2.0.0)</AlertTitle>
            <AlertDescription>
              The API now returns comprehensive transparency data including reason codes, 
              confidence factors, and audit trail for storage and explainability.
            </AlertDescription>
          </Alert>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Response Structure */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileJson className="w-5 h-5" />
                  Response Structure
                </CardTitle>
                <CardDescription>
                  Full API response with extended prediction data
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex justify-end mb-2">
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => handleCopy(apiResponseExample, 'api-response')}
                  >
                    {copied === 'api-response' ? (
                      <CheckCircle className="w-4 h-4 mr-1 text-success" />
                    ) : (
                      <Copy className="w-4 h-4 mr-1" />
                    )}
                    Copy
                  </Button>
                </div>
                <ScrollArea className="h-[500px]">
                  <pre className="p-4 rounded-lg bg-sidebar text-sidebar-foreground text-xs font-mono">
                    {apiResponseExample}
                  </pre>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Field Descriptions */}
            <Card>
              <CardHeader>
                <CardTitle>Field Reference</CardTitle>
                <CardDescription>
                  Description of each response field for integration
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[500px]">
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-medium text-sm mb-2">pricing</h4>
                      <p className="text-xs text-muted-foreground mb-2">
                        All price recommendations and ranges
                      </p>
                      <Table>
                        <TableBody>
                          <TableRow>
                            <TableCell className="font-mono text-xs">suggestedReservePrice</TableCell>
                            <TableCell className="text-xs">Hidden minimum price</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">suggestedStartingPrice</TableCell>
                            <TableCell className="text-xs">Public opening bid (70-80% of reserve)</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">expectedFinalPrice</TableCell>
                            <TableCell className="text-xs">ML-predicted final hammer price</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">ranges</TableCell>
                            <TableCell className="text-xs">Low/high bounds with confidence</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>

                    <Separator />

                    <div>
                      <h4 className="font-medium text-sm mb-2">predictors[]</h4>
                      <p className="text-xs text-muted-foreground mb-2">
                        Array of factors that influenced the price
                      </p>
                      <Table>
                        <TableBody>
                          <TableRow>
                            <TableCell className="font-mono text-xs">code</TableCell>
                            <TableCell className="text-xs">Reason code (e.g., EUR001)</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">priceImpact</TableCell>
                            <TableCell className="text-xs">Percentage impact on price</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">confidence</TableCell>
                            <TableCell className="text-xs">Factor-specific confidence (0-1)</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">reasoning</TableCell>
                            <TableCell className="text-xs">Human-readable explanation</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>

                    <Separator />

                    <div>
                      <h4 className="font-medium text-sm mb-2">transparency</h4>
                      <p className="text-xs text-muted-foreground mb-2">
                        Data for audit and explainability
                      </p>
                      <Table>
                        <TableBody>
                          <TableRow>
                            <TableCell className="font-mono text-xs">modelVersion</TableCell>
                            <TableCell className="text-xs">Valuation engine version</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">reasonCodes</TableCell>
                            <TableCell className="text-xs">All applied reason codes</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">decisionPath</TableCell>
                            <TableCell className="text-xs">Step-by-step reasoning trace</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">comparableSales</TableCell>
                            <TableCell className="text-xs">Similar vehicles used for pricing</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>

                    <Separator />

                    <div>
                      <h4 className="font-medium text-sm mb-2">storageData</h4>
                      <p className="text-xs text-muted-foreground mb-2">
                        Data caller should store for compliance
                      </p>
                      <Table>
                        <TableBody>
                          <TableRow>
                            <TableCell className="font-mono text-xs">requestId</TableCell>
                            <TableCell className="text-xs">Unique identifier for this valuation</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">inputHash</TableCell>
                            <TableCell className="text-xs">Hash of input for reproducibility</TableCell>
                          </TableRow>
                          <TableRow>
                            <TableCell className="font-mono text-xs">auditTrail</TableCell>
                            <TableCell className="text-xs">Timestamped processing steps</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Categories Tab */}
        <TabsContent value="categories" className="space-y-6">
          <CategoriesTable categories={REASON_CODE_CATEGORIES} reasonCodes={reasonCodes} renderCategoryIcon={renderCategoryIcon} />
        </TabsContent>
      </Tabs>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingCode?.code.startsWith('NEW') ? 'Add Reason Code' : `Edit ${editingCode?.code}`}
            </DialogTitle>
            <DialogDescription>
              Modify the reason code details. Changes are saved locally.
            </DialogDescription>
          </DialogHeader>
          
          {editingCode && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Code</Label>
                  <Input 
                    value={editingCode.code}
                    onChange={(e) => setEditingCode({ ...editingCode, code: e.target.value.toUpperCase() })}
                    placeholder="EUR001"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Select 
                    value={editingCode.category}
                    onValueChange={(v) => setEditingCode({ ...editingCode, category: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {REASON_CODE_CATEGORIES.map(cat => (
                        <SelectItem key={cat.code} value={cat.code}>{cat.code} - {cat.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Name</Label>
                <Input 
                  value={editingCode.name}
                  onChange={(e) => setEditingCode({ ...editingCode, name: e.target.value })}
                />
              </div>
              
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea 
                  value={editingCode.description}
                  onChange={(e) => setEditingCode({ ...editingCode, description: e.target.value })}
                  rows={3}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Impact Type</Label>
                  <Select 
                    value={editingCode.impactType}
                    onValueChange={(v: any) => setEditingCode({ ...editingCode, impactType: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="positive">Positive</SelectItem>
                      <SelectItem value="negative">Negative</SelectItem>
                      <SelectItem value="neutral">Neutral</SelectItem>
                      <SelectItem value="variable">Variable</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>ML Weight</Label>
                  <Select 
                    value={editingCode.mlWeight}
                    onValueChange={(v: any) => setEditingCode({ ...editingCode, mlWeight: v })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="absolute">Absolute</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                      <SelectItem value="tie-breaker">Tie-Breaker</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Price Impact Min (%)</Label>
                  <Input 
                    type="number"
                    value={editingCode.priceImpactRange.min * 100}
                    onChange={(e) => setEditingCode({ 
                      ...editingCode, 
                      priceImpactRange: { ...editingCode.priceImpactRange, min: parseFloat(e.target.value) / 100 }
                    })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Price Impact Max (%)</Label>
                  <Input 
                    type="number"
                    value={editingCode.priceImpactRange.max * 100}
                    onChange={(e) => setEditingCode({ 
                      ...editingCode, 
                      priceImpactRange: { ...editingCode.priceImpactRange, max: parseFloat(e.target.value) / 100 }
                    })}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label>Examples (one per line)</Label>
                <Textarea 
                  value={editingCode.examples.join('\n')}
                  onChange={(e) => setEditingCode({ ...editingCode, examples: e.target.value.split('\n').filter(s => s.trim()) })}
                  rows={2}
                />
              </div>
              
              <div className="space-y-2">
                <Label>Required Data Fields (comma-separated)</Label>
                <Input 
                  value={editingCode.dataRequired.join(', ')}
                  onChange={(e) => setEditingCode({ 
                    ...editingCode, 
                    dataRequired: e.target.value.split(',').map(s => s.trim()).filter(s => s)
                  })}
                />
              </div>
            </div>
          )}
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveCode} className="gap-2">
              <Save className="w-4 h-4" />
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

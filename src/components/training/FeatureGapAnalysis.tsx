import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, AlertTriangle, HelpCircle } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface EngineFeature {
  name: string;
  description: string;
  weight: string;
}

interface ResearchFeature {
  name: string;
  importance: number; // 0-1 scale
  inCurrentEngine: boolean;
  investigationNote: string;
}

const CURRENT_ENGINE_FEATURES: EngineFeature[] = [
  { name: "Euro Norm", description: "Emission standard (Euro 1–6)", weight: "High (+35% for Euro 6)" },
  { name: "Age", description: "Years since registration", weight: "High (−6.5%/year)" },
  { name: "Brand", description: "Manufacturer premium", weight: "Medium (+20% premium brands)" },
  { name: "Mileage", description: "Kilometers driven", weight: "High (−5% per 100k km)" },
  { name: "Height", description: "Vehicle height in meters", weight: "Medium (+15% for >3.4m)" },
  { name: "Condition", description: "Overall vehicle condition", weight: "Medium" },
  { name: "Scrap Status", description: "Flagged for scrap", weight: "Critical (flat rate €800–€1,500)" },
  { name: "Auction History", description: "Failed auction count", weight: "Low (−10% per failure)" },
  { name: "KW", description: "Engine power in kilowatts", weight: "Low" },
  { name: "Window Type", description: "Window configuration", weight: "Low" },
];

const RESEARCH_FEATURES: ResearchFeature[] = [
  { name: "seats", importance: 0.82, inCurrentEngine: false, investigationNote: "Strong capacity indicator — city buses vs coaches have different seat configs" },
  { name: "standingPlaces", importance: 0.79, inCurrentEngine: false, investigationNote: "Correlates with city bus type — lower value segment" },
  { name: "totalCapacity", importance: 0.85, inCurrentEngine: false, investigationNote: "Combined metric of seats + standing — may be more useful than individual counts" },
  { name: "doubleDecker", importance: 0.71, inCurrentEngine: false, investigationNote: "Premium indicator — double-deckers command higher prices in tourism markets" },
  { name: "retarder", importance: 0.68, inCurrentEngine: false, investigationNote: "Safety equipment valued in coach segment" },
  { name: "wheelchairRamp", importance: 0.65, inCurrentEngine: false, investigationNote: "Accessibility compliance — increasingly required by regulation" },
  { name: "luggageCapacity", importance: 0.63, inCurrentEngine: false, investigationNote: "Touring coach indicator — higher luggage = touring segment" },
  { name: "bodyBuilder", importance: 0.61, inCurrentEngine: false, investigationNote: "Manufacturer quality signal (e.g., Caetano, Irizar body)" },
  { name: "airConditioning", importance: 0.58, inCurrentEngine: false, investigationNote: "Standard in coaches but not city buses — segment differentiator" },
  { name: "gearboxType", importance: 0.55, inCurrentEngine: false, investigationNote: "Automatic vs manual — newer automatics correlate with higher prices" },
  { name: "euroNorm", importance: 0.91, inCurrentEngine: true, investigationNote: "Already in engine — confirmed as top predictor" },
  { name: "mileage", importance: 0.88, inCurrentEngine: true, investigationNote: "Already in engine — confirmed as high-impact" },
  { name: "year/age", importance: 0.86, inCurrentEngine: true, investigationNote: "Already in engine — confirmed" },
  { name: "kw", importance: 0.72, inCurrentEngine: true, investigationNote: "Already in engine" },
  { name: "height", importance: 0.67, inCurrentEngine: true, investigationNote: "Already in engine" },
];

function ImportanceBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 rounded-full bg-muted overflow-hidden">
        <div 
          className="h-full rounded-full bg-primary transition-all"
          style={{ width: `${value * 100}%` }}
        />
      </div>
      <span className="font-mono text-xs text-muted-foreground w-10 text-right">
        {(value * 100).toFixed(0)}%
      </span>
    </div>
  );
}

export function FeatureGapAnalysis() {
  const gapFeatures = RESEARCH_FEATURES.filter(f => !f.inCurrentEngine);
  const confirmedFeatures = RESEARCH_FEATURES.filter(f => f.inCurrentEngine);

  return (
    <div className="space-y-6">
      {/* Gap Features */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Feature Gaps
            <Badge variant="secondary">{gapFeatures.length} missing</Badge>
          </CardTitle>
          <CardDescription>
            Features found significant in the external analysis that are NOT currently used in the valuation engine.
            These are candidates for future model improvements (after proper bundle-filtered retraining).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Feature</TableHead>
                <TableHead className="w-[200px]">Research Importance</TableHead>
                <TableHead>Investigation Notes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {gapFeatures
                .sort((a, b) => b.importance - a.importance)
                .map((feature) => (
                  <TableRow key={feature.name}>
                    <TableCell>
                      <code className="px-2 py-0.5 rounded bg-muted text-foreground font-medium">
                        {feature.name}
                      </code>
                    </TableCell>
                    <TableCell>
                      <ImportanceBar value={feature.importance} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {feature.investigationNote}
                    </TableCell>
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Confirmed Features */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            Confirmed Features
            <Badge variant="outline">{confirmedFeatures.length} validated</Badge>
          </CardTitle>
          <CardDescription>
            Features already in the current engine that were also found significant by the external analysis.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Feature</TableHead>
                <TableHead className="w-[200px]">Research Importance</TableHead>
                <TableHead>Current Engine Weight</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {confirmedFeatures
                .sort((a, b) => b.importance - a.importance)
                .map((feature) => {
                  const engineFeature = CURRENT_ENGINE_FEATURES.find(
                    ef => ef.name.toLowerCase().includes(feature.name.replace(/[/_]/g, '').toLowerCase()) ||
                          feature.name.toLowerCase().includes(ef.name.toLowerCase().replace(/\s/g, ''))
                  );
                  return (
                    <TableRow key={feature.name}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <code className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-medium">
                            {feature.name}
                          </code>
                          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <ImportanceBar value={feature.importance} />
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {engineFeature?.weight || "In engine"}
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Current Engine Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-muted-foreground" />
            Current Engine Factors (10)
          </CardTitle>
          <CardDescription>
            All factors currently used in the multiplicative valuation engine (calculator.ts).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CURRENT_ENGINE_FEATURES.map((feature) => (
              <div key={feature.name} className="flex items-start gap-3 p-3 rounded-lg border">
                <CheckCircle2 className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-medium text-sm">{feature.name}</p>
                  <p className="text-xs text-muted-foreground">{feature.description}</p>
                  <p className="text-xs font-mono text-primary mt-1">{feature.weight}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

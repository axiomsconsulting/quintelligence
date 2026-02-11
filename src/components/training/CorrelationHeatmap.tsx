import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface CorrelationPair {
  feature1: string;
  feature2: string;
  correlation: number;
  interpretation: string;
}

const CORRELATION_DATA: CorrelationPair[] = [
  { feature1: "seats", feature2: "standingPlaces", correlation: 0.92, interpretation: "Capacity features are strongly linked — city buses have more standing places" },
  { feature1: "seats", feature2: "totalCapacity", correlation: 0.96, interpretation: "Total capacity is almost entirely derived from seat count" },
  { feature1: "standingPlaces", feature2: "totalCapacity", correlation: 0.95, interpretation: "Standing places contribute heavily to total capacity" },
  { feature1: "kw", feature2: "engineDisplacement", correlation: 0.87, interpretation: "Engine power and displacement scale together" },
  { feature1: "height", feature2: "doubleDecker", correlation: 0.83, interpretation: "Double-deckers are taller — height is a proxy for vehicle type" },
  { feature1: "euroNorm", feature2: "year", correlation: 0.81, interpretation: "Newer buses meet higher emission standards" },
  { feature1: "mileage", feature2: "age", correlation: 0.78, interpretation: "Older vehicles tend to have higher mileage" },
  { feature1: "wheelsSizeAxle3", feature2: "batteryPower", correlation: 1.0, interpretation: "⚠️ Data artifact — likely missing-value encoding collision, not a real relationship" },
  { feature1: "luggageCapacity", feature2: "bodyType_coach", correlation: 0.76, interpretation: "Coaches have dedicated luggage compartments" },
  { feature1: "retarder", feature2: "kw", correlation: 0.71, interpretation: "More powerful engines more likely to have retarders" },
  { feature1: "wheelchairRamp", feature2: "cityBus", correlation: 0.69, interpretation: "City buses are more likely to have wheelchair accessibility" },
  { feature1: "airConditioning", feature2: "bodyType_coach", correlation: 0.74, interpretation: "Coaches almost always have air conditioning" },
  { feature1: "fuelType_diesel", feature2: "euroNorm_below5", correlation: 0.68, interpretation: "Older diesel buses tend to have lower Euro norms" },
  { feature1: "gearbox_automatic", feature2: "year", correlation: 0.65, interpretation: "Newer buses increasingly use automatic transmission" },
  { feature1: "breathalyzer", feature2: "region_nordic", correlation: 0.62, interpretation: "Breathalyzers mandated in Nordic countries" },
];

function getCorrelationColor(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 0.9) return "bg-red-500/80 dark:bg-red-600/80";
  if (abs >= 0.8) return "bg-orange-500/70 dark:bg-orange-600/70";
  if (abs >= 0.7) return "bg-amber-500/60 dark:bg-amber-600/60";
  return "bg-yellow-500/40 dark:bg-yellow-600/40";
}

function getCorrelationTextColor(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 0.8) return "text-white";
  return "text-foreground";
}

export function CorrelationHeatmap() {
  const [selectedPair, setSelectedPair] = useState<CorrelationPair | null>(null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Feature Correlation Matrix
          <Badge variant="outline" className="text-xs">External Research</Badge>
        </CardTitle>
        <CardDescription>
          Top correlated feature pairs from the external analysis (5,834 records). 
          High correlations (≥0.8) may indicate redundant features.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Legend */}
        <div className="flex items-center gap-4 mb-6 text-sm">
          <span className="text-muted-foreground">Correlation strength:</span>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded bg-yellow-500/40" />
            <span>0.6–0.7</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded bg-amber-500/60" />
            <span>0.7–0.8</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded bg-orange-500/70" />
            <span>0.8–0.9</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-4 h-4 rounded bg-red-500/80" />
            <span>≥0.9</span>
          </div>
        </div>

        {/* Heatmap grid */}
        <TooltipProvider>
          <div className="space-y-2">
            {CORRELATION_DATA.map((pair, i) => (
              <Tooltip key={i}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setSelectedPair(selectedPair === pair ? null : pair)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-all hover:shadow-sm ${
                      selectedPair === pair ? "ring-2 ring-primary border-primary" : "border-border"
                    }`}
                  >
                    <div className={`px-3 py-1.5 rounded-md font-mono text-sm font-semibold min-w-[64px] text-center ${getCorrelationColor(pair.correlation)} ${getCorrelationTextColor(pair.correlation)}`}>
                      {pair.correlation.toFixed(2)}
                    </div>
                    <div className="flex-1 flex items-center gap-2 text-sm">
                      <code className="px-2 py-0.5 rounded bg-muted text-foreground">{pair.feature1}</code>
                      <span className="text-muted-foreground">↔</span>
                      <code className="px-2 py-0.5 rounded bg-muted text-foreground">{pair.feature2}</code>
                    </div>
                    {pair.correlation >= 0.95 && (
                      <Badge variant="destructive" className="text-xs">Artifact?</Badge>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="max-w-xs">
                  <p>{pair.interpretation}</p>
                </TooltipContent>
              </Tooltip>
            ))}
          </div>
        </TooltipProvider>

        {/* Selected pair detail */}
        {selectedPair && (
          <div className="mt-4 p-4 rounded-lg bg-muted/50 border">
            <div className="flex items-center gap-2 mb-2">
              <code className="font-semibold">{selectedPair.feature1}</code>
              <span className="text-muted-foreground">↔</span>
              <code className="font-semibold">{selectedPair.feature2}</code>
              <span className="text-muted-foreground">•</span>
              <span className="font-mono font-bold">{selectedPair.correlation.toFixed(2)}</span>
            </div>
            <p className="text-sm text-muted-foreground">{selectedPair.interpretation}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

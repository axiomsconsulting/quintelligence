import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, FlaskConical, BarChart3, GitCompare, Info } from "lucide-react";
import { CorrelationHeatmap } from "./CorrelationHeatmap";
import { FeatureGapAnalysis } from "./FeatureGapAnalysis";

export function ResearchInsightsPanel() {
  return (
    <div className="space-y-6">
      {/* Warning Banner */}
      <Alert variant="destructive" className="border-amber-500/50 bg-amber-500/10 text-foreground">
        <AlertTriangle className="h-5 w-5 text-amber-500" />
        <AlertTitle className="text-amber-700 dark:text-amber-400">External Research — Use as Directional Guidance Only</AlertTitle>
        <AlertDescription className="text-muted-foreground">
          This analysis is from external research on <strong>unfiltered data</strong> (5,834 records including bundle sales where multiple buses were sold as a single lot). 
          Bundle prices were NOT separated into per-unit prices, which inflates price correlations. 
          Use these findings to identify <em>which features to investigate</em>, not as validated model outputs.
        </AlertDescription>
      </Alert>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <FlaskConical className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Data Points Analyzed</p>
                <p className="text-2xl font-bold font-mono">5,834</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Static snapshot from Fleequid auction exports</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-amber-500/10">
                <BarChart3 className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Features Evaluated</p>
                <p className="text-2xl font-bold font-mono">180 → 80</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">One-hot encoded from 129 raw columns, filtered to 80 via SelectKBest</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2 rounded-lg bg-blue-500/10">
                <GitCompare className="w-5 h-5 text-blue-500" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Models Tested</p>
                <p className="text-2xl font-bold font-mono">2</p>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Linear Regression + Random Forest (with grid search)</p>
          </CardContent>
        </Card>
      </div>

      {/* Data Limitations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="w-5 h-5 text-muted-foreground" />
            Known Data Limitations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { label: "Bundle Sales Not Filtered", description: "Multi-bus lots use raw total prices instead of per-unit prices, inflating apparent values", severity: "critical" as const },
              { label: "No Scrap Segregation", description: "Scrap vehicles mixed with operational vehicles — distorts the low end of the price distribution", severity: "high" as const },
              { label: "No Temporal Weighting", description: "All records weighted equally regardless of age — older sales may not reflect current market", severity: "medium" as const },
              { label: "Final Model Unavailable", description: "Notebook 5 failed (FileNotFoundError) — final model accuracy metrics are unknown", severity: "high" as const },
              { label: "Lasso Convergence Warning", description: "Feature space may be noisy — Lasso regression did not fully converge", severity: "medium" as const },
              { label: "Static Dataset", description: "Analysis based on a single export snapshot — does not adapt to new data", severity: "low" as const },
            ].map((item) => (
              <div key={item.label} className="flex items-start gap-3 p-3 rounded-lg border">
                <Badge 
                  variant={item.severity === "critical" ? "destructive" : "outline"}
                  className="mt-0.5 text-xs flex-shrink-0"
                >
                  {item.severity}
                </Badge>
                <div>
                  <p className="font-medium text-sm">{item.label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Methodology */}
      <Card>
        <CardHeader>
          <CardTitle>External Analysis Methodology</CardTitle>
          <CardDescription>Pipeline used in Notebooks 1–5</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-3">
            {[
              { step: 1, title: "Data Analysis", detail: "EDA on 129 columns — checked distributions, missing values, and outliers" },
              { step: 2, title: "One-Hot Encoding", detail: "Categorical features (fuel type, euro norm, condition, gearbox) encoded into 180 binary columns" },
              { step: 3, title: "Stratified Split", detail: "80/20 train-test split preserving price distribution across folds" },
              { step: 4, title: "Correlation Analysis", detail: "Identified highly correlated feature groups (threshold > 0.8) for redundancy detection" },
              { step: 5, title: "Feature Selection & Modeling", detail: "Variance threshold → SelectKBest (80 features) → Lasso → Linear Regression + Random Forest with grid search" },
            ].map((item) => (
              <div key={item.step} className="flex items-start gap-4 p-3 rounded-lg bg-muted/30">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-bold text-primary">{item.step}</span>
                </div>
                <div>
                  <p className="font-medium text-sm">{item.title}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Correlation Heatmap */}
      <CorrelationHeatmap />

      {/* Feature Gap Analysis */}
      <FeatureGapAnalysis />
    </div>
  );
}

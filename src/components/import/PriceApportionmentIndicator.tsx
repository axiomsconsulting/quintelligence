import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from "@/components/ui/tooltip";
import { Package, AlertTriangle, Info } from "lucide-react";

interface CSVRow {
  [key: string]: string;
}

interface PriceApportionmentIndicatorProps {
  row: CSVRow;
  showDetails?: boolean;
}

export function PriceApportionmentIndicator({ row, showDetails = true }: PriceApportionmentIndicatorProps) {
  // Check for assets_in_sale_event or similar fields
  const assetsInEvent = parseInt(
    row.assets_in_sale_event || row.assetsInSaleEvent || row.bundle_size || "1"
  );
  
  const isBundled = assetsInEvent > 1;
  
  if (!isBundled) return null;

  // Calculate derived per-unit price if total price is available
  const totalPrice = parseFloat(
    (row.total_price || row.totalPrice || row.final_price || row.price || "0").replace(/[^\d.]/g, "")
  );
  const perUnitPrice = totalPrice > 0 ? Math.round(totalPrice / assetsInEvent) : null;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge 
            variant="secondary" 
            className="bg-amber-500/10 text-amber-600 border-amber-500/20 gap-1 cursor-help"
          >
            <Package className="w-3 h-3" />
            Bundle ({assetsInEvent})
          </Badge>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="font-medium">Bundled Lot Sale</span>
            </div>
            <p className="text-sm text-muted-foreground">
              This record is part of a bundle with {assetsInEvent} assets sold together.
            </p>
            {perUnitPrice && perUnitPrice > 0 && (
              <div className="pt-2 border-t">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Total bundle price:</span>
                  <span className="font-mono">€{totalPrice.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Derived per-unit:</span>
                  <span className="font-mono text-amber-600">
                    ≈ €{perUnitPrice.toLocaleString()}
                  </span>
                </div>
              </div>
            )}
            <p className="text-xs text-muted-foreground flex items-start gap-1 pt-1">
              <Info className="w-3 h-3 mt-0.5 flex-shrink-0" />
              Per-unit prices from bundles are estimates and may not reflect individual asset value.
            </p>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// Helper to check if any rows in dataset have bundle pricing
export function hasBundledRows(data: CSVRow[]): boolean {
  return data.some((row) => {
    const assetsInEvent = parseInt(
      row.assets_in_sale_event || row.assetsInSaleEvent || row.bundle_size || "1"
    );
    return assetsInEvent > 1;
  });
}

// Get bundle statistics for dataset
export function getBundleStats(data: CSVRow[]): {
  bundledRows: number;
  totalBundleAssets: number;
  avgBundleSize: number;
} {
  let bundledRows = 0;
  let totalBundleAssets = 0;

  data.forEach((row) => {
    const assetsInEvent = parseInt(
      row.assets_in_sale_event || row.assetsInSaleEvent || row.bundle_size || "1"
    );
    if (assetsInEvent > 1) {
      bundledRows++;
      totalBundleAssets += assetsInEvent;
    }
  });

  return {
    bundledRows,
    totalBundleAssets,
    avgBundleSize: bundledRows > 0 ? Math.round(totalBundleAssets / bundledRows) : 0,
  };
}

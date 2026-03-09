import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Search,
  SlidersHorizontal,
  X,
  ArrowUpDown,
} from "lucide-react";

export interface VINQualityFilterState {
  search: string;
  outcome: string; // "all" | "sold_alone" | "sold_bundle" | "scrapped" | "unsold"
  minAttempts: string;
  maxAttempts: string;
  bundle: string; // "all" | "bundle" | "no_bundle"
  minListingPrice: string;
  maxListingPrice: string;
  minFinalPrice: string;
  maxFinalPrice: string;
  grade: string; // "all" | "A" | "B" | "C" | "D" | "F"
  sortBy: string; // "quality_asc" | "quality_desc" | "attempts_asc" | "attempts_desc" | "price_asc" | "price_desc" | "vin_asc"
}

export const defaultFilters: VINQualityFilterState = {
  search: "",
  outcome: "all",
  minAttempts: "",
  maxAttempts: "",
  bundle: "all",
  minListingPrice: "",
  maxListingPrice: "",
  minFinalPrice: "",
  maxFinalPrice: "",
  grade: "all",
  sortBy: "quality_asc",
};

interface Props {
  filters: VINQualityFilterState;
  onChange: (filters: VINQualityFilterState) => void;
  totalCount: number;
  filteredCount: number;
}

export function VINQualityFilters({ filters, onChange, totalCount, filteredCount }: Props) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  const update = (partial: Partial<VINQualityFilterState>) => {
    onChange({ ...filters, ...partial });
  };

  const activeFilterCount = [
    filters.outcome !== "all",
    filters.minAttempts !== "",
    filters.maxAttempts !== "",
    filters.bundle !== "all",
    filters.minListingPrice !== "",
    filters.maxListingPrice !== "",
    filters.minFinalPrice !== "",
    filters.maxFinalPrice !== "",
    filters.grade !== "all",
  ].filter(Boolean).length;

  const clearFilters = () => {
    onChange({ ...defaultFilters, search: filters.search, sortBy: filters.sortBy });
  };

  return (
    <div className="space-y-3">
      {/* Search + Sort Row */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by VIN, make, model, or grade..."
            value={filters.search}
            onChange={(e) => update({ search: e.target.value })}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <Select value={filters.sortBy} onValueChange={(v) => update({ sortBy: v })}>
            <SelectTrigger className="w-[180px]">
              <ArrowUpDown className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="quality_asc">Quality ↑ (worst first)</SelectItem>
              <SelectItem value="quality_desc">Quality ↓ (best first)</SelectItem>
              <SelectItem value="attempts_desc">Most attempts</SelectItem>
              <SelectItem value="attempts_asc">Fewest attempts</SelectItem>
              <SelectItem value="price_desc">Highest price</SelectItem>
              <SelectItem value="price_asc">Lowest price</SelectItem>
              <SelectItem value="vin_asc">VIN A→Z</SelectItem>
            </SelectContent>
          </Select>

          <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="default" className="gap-2">
                <SlidersHorizontal className="w-4 h-4" />
                Filters
                {activeFilterCount > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs px-1.5 py-0">
                    {activeFilterCount}
                  </Badge>
                )}
              </Button>
            </CollapsibleTrigger>
          </Collapsible>
        </div>
      </div>

      {/* Expandable Filters Panel */}
      <Collapsible open={filtersOpen} onOpenChange={setFiltersOpen}>
        <CollapsibleContent>
          <div className="p-4 rounded-lg border bg-muted/30 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">Advanced Filters</p>
              {activeFilterCount > 0 && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs gap-1">
                  <X className="w-3 h-3" /> Clear all
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {/* Outcome */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Outcome</label>
                <Select value={filters.outcome} onValueChange={(v) => update({ outcome: v })}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Outcomes</SelectItem>
                    <SelectItem value="sold_alone">Sold Individually</SelectItem>
                    <SelectItem value="sold_bundle">Sold in Bundle</SelectItem>
                    <SelectItem value="unsold">Unsold</SelectItem>
                    <SelectItem value="scrapped">Scrapped</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Grade */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Quality Grade</label>
                <Select value={filters.grade} onValueChange={(v) => update({ grade: v })}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Grades</SelectItem>
                    <SelectItem value="A">A – Excellent</SelectItem>
                    <SelectItem value="B">B – Good</SelectItem>
                    <SelectItem value="C">C – Average</SelectItem>
                    <SelectItem value="D">D – Below Avg</SelectItem>
                    <SelectItem value="F">F – Poor</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Bundle */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Bundle Status</label>
                <Select value={filters.bundle} onValueChange={(v) => update({ bundle: v })}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="bundle">Part of Bundle</SelectItem>
                    <SelectItem value="no_bundle">Not in Bundle</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Attempts Range */}
              <div className="space-y-1">
                <label className="text-xs text-muted-foreground">Attempts</label>
                <div className="flex gap-1">
                  <Input
                    type="number"
                    placeholder="Min"
                    value={filters.minAttempts}
                    onChange={(e) => update({ minAttempts: e.target.value })}
                    className="h-9 text-xs"
                    min={1}
                  />
                  <Input
                    type="number"
                    placeholder="Max"
                    value={filters.maxAttempts}
                    onChange={(e) => update({ maxAttempts: e.target.value })}
                    className="h-9 text-xs"
                    min={1}
                  />
                </div>
              </div>

              {/* Listing Price Range */}
              <div className="space-y-1 col-span-2 md:col-span-1">
                <label className="text-xs text-muted-foreground">Listing Price (€)</label>
                <div className="flex gap-1">
                  <Input
                    type="number"
                    placeholder="Min"
                    value={filters.minListingPrice}
                    onChange={(e) => update({ minListingPrice: e.target.value })}
                    className="h-9 text-xs"
                    min={0}
                  />
                  <Input
                    type="number"
                    placeholder="Max"
                    value={filters.maxListingPrice}
                    onChange={(e) => update({ maxListingPrice: e.target.value })}
                    className="h-9 text-xs"
                    min={0}
                  />
                </div>
              </div>

              {/* Final Price Range */}
              <div className="space-y-1 col-span-2 md:col-span-1">
                <label className="text-xs text-muted-foreground">Final Price (€)</label>
                <div className="flex gap-1">
                  <Input
                    type="number"
                    placeholder="Min"
                    value={filters.minFinalPrice}
                    onChange={(e) => update({ minFinalPrice: e.target.value })}
                    className="h-9 text-xs"
                    min={0}
                  />
                  <Input
                    type="number"
                    placeholder="Max"
                    value={filters.maxFinalPrice}
                    onChange={(e) => update({ maxFinalPrice: e.target.value })}
                    className="h-9 text-xs"
                    min={0}
                  />
                </div>
              </div>
            </div>
          </div>
        </CollapsibleContent>
      </Collapsible>

      {/* Active filter summary */}
      {(activeFilterCount > 0 || filters.search) && (
        <p className="text-xs text-muted-foreground">
          Showing {filteredCount} of {totalCount} VINs
        </p>
      )}
    </div>
  );
}

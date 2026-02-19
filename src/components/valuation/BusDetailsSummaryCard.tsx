import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Bus,
  Pencil,
  Trash2,
  Fuel,
  Gauge,
  Calendar,
  Hash,
  Armchair,
  Ruler,
  Zap,
  Sparkles,
  Code,
  Shield,
} from 'lucide-react';

interface BusDetailsSummaryProps {
  values: {
    vin?: string;
    brand?: string;
    model?: string;
    year?: number;
    mileage?: number;
    euroNorm?: string;
    height?: number;
    kw?: number;
    conditionRating?: number;
    serviceHistoryType?: string;
    seats?: number;
    standingPlaces?: number;
    fuelType?: string;
    transmission?: string;
    scrapFlg?: boolean;
    wifi?: boolean;
    toilet?: boolean;
    acPassengers?: boolean;
    wheelchairRamp?: boolean;
    usbCharging?: boolean;
    luggageCompartment?: boolean;
  };
  imageUrl?: string | null;
  dataSource?: 'fetch' | 'manual' | null;
  onEdit: () => void;
  onDelete: () => void;
  extractionSources?: Record<string, string>;
}

function SourceBadge({ source }: { source?: string }) {
  if (source === 'ai') return (
    <Badge variant="secondary" className="text-[10px] gap-0.5 h-4 px-1 bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300">
      <Sparkles className="h-2.5 w-2.5" />AI
    </Badge>
  );
  if (source === 'regex') return (
    <Badge variant="secondary" className="text-[10px] gap-0.5 h-4 px-1 bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
      <Code className="h-2.5 w-2.5" />Pattern
    </Badge>
  );
  return null;
}

export function BusDetailsSummaryCard({
  values,
  imageUrl,
  dataSource,
  onEdit,
  onDelete,
  extractionSources = {},
}: BusDetailsSummaryProps) {
  const features = [
    values.wifi && 'WiFi',
    values.toilet && 'Toilet',
    values.acPassengers && 'A/C',
    values.wheelchairRamp && 'Wheelchair',
    values.usbCharging && 'USB',
    values.luggageCompartment && 'Luggage',
  ].filter(Boolean);

  return (
    <Card className="overflow-hidden">
      <CardContent className="p-0">
        <div className="flex flex-col sm:flex-row">
          {/* Image */}
          {imageUrl ? (
            <div className="sm:w-40 h-32 sm:h-auto flex-shrink-0">
              <img
                src={imageUrl}
                alt={`${values.brand} ${values.model}`}
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="sm:w-40 h-32 sm:h-auto flex-shrink-0 bg-muted flex items-center justify-center">
              <Bus className="w-10 h-10 text-muted-foreground/50" />
            </div>
          )}

          {/* Details */}
          <div className="flex-1 p-4">
            {/* Header row */}
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold">
                    {values.year} {values.brand} {values.model}
                  </h3>
                  {dataSource === 'fetch' && (
                    <Badge variant="outline" className="text-[10px] h-5">Fetched</Badge>
                  )}
                  {values.scrapFlg && (
                    <Badge variant="destructive" className="text-[10px] h-5">SCRAP</Badge>
                  )}
                </div>
                {values.vin && (
                  <p className="text-xs text-muted-foreground font-mono mt-0.5">
                    VIN: {values.vin}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-1 flex-shrink-0">
                <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onEdit}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={onDelete}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Key specs grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2 text-sm">
              <div className="flex items-center gap-1.5">
                <Gauge className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Mileage:</span>
                <span className="font-medium">{values.mileage?.toLocaleString()} km</span>
                <SourceBadge source={extractionSources.mileage} />
              </div>
              {values.euroNorm && (
                <div className="flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">Euro:</span>
                  <span className="font-medium">{values.euroNorm}</span>
                </div>
              )}
              {values.kw && (
                <div className="flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">Power:</span>
                  <span className="font-medium">{values.kw} kW</span>
                </div>
              )}
              {values.seats && (
                <div className="flex items-center gap-1.5">
                  <Armchair className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">Seats:</span>
                  <span className="font-medium">{values.seats}</span>
                </div>
              )}
              {values.height && (
                <div className="flex items-center gap-1.5">
                  <Ruler className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">Height:</span>
                  <span className="font-medium">{values.height}m</span>
                </div>
              )}
              {values.fuelType && (
                <div className="flex items-center gap-1.5">
                  <Fuel className="h-3.5 w-3.5 text-muted-foreground" />
                  <span className="text-muted-foreground">Fuel:</span>
                  <span className="font-medium capitalize">{values.fuelType}</span>
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <Hash className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Condition:</span>
                <span className="font-medium">{values.conditionRating}/10</span>
              </div>
              <div className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Service:</span>
                <span className="font-medium capitalize">{values.serviceHistoryType}</span>
              </div>
            </div>

            {/* Features row */}
            {features.length > 0 && (
              <>
                <Separator className="my-2" />
                <div className="flex flex-wrap gap-1.5">
                  {features.map((f) => (
                    <Badge key={f as string} variant="outline" className="text-[10px] h-5 font-normal">
                      {f}
                    </Badge>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

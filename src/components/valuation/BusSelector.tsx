import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bus, Calendar, Gauge, Award, Leaf } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type BusRecord = Tables<"buses">;

interface BusSelectorProps {
  onSelect: (bus: BusRecord | null) => void;
  selectedBusId?: string;
}

export function BusSelector({ onSelect, selectedBusId }: BusSelectorProps) {
  const { data: buses, isLoading } = useQuery({
    queryKey: ["buses-for-scenario"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("buses")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      
      if (error) throw error;
      return data as BusRecord[];
    },
  });

  const selectedBus = buses?.find(b => b.id === selectedBusId);

  const handleSelect = (busId: string) => {
    const bus = buses?.find(b => b.id === busId) || null;
    onSelect(bus);
  };

  if (isLoading) {
    return <Skeleton className="h-10 w-full" />;
  }

  return (
    <div className="space-y-4">
      <Select value={selectedBusId || ""} onValueChange={handleSelect}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select a bus from your inventory..." />
        </SelectTrigger>
        <SelectContent>
          {buses?.length === 0 ? (
            <div className="px-4 py-3 text-sm text-muted-foreground">
              No buses found. List a bus first via "List My Bus".
            </div>
          ) : (
            buses?.map((bus) => (
              <SelectItem key={bus.id} value={bus.id}>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{bus.year} {bus.make} {bus.model}</span>
                  {bus.euro_norm && (
                    <Badge variant="outline" className="text-xs">
                      {bus.euro_norm}
                    </Badge>
                  )}
                </div>
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>

      {selectedBus && (
        <Card className="bg-muted/50">
          <CardContent className="pt-4">
            <div className="flex items-start gap-4">
              <div className="p-3 rounded-lg bg-primary/10">
                <Bus className="h-6 w-6 text-primary" />
              </div>
              <div className="flex-1 space-y-3">
                <div>
                  <h4 className="font-semibold text-lg">
                    {selectedBus.year} {selectedBus.make} {selectedBus.model}
                  </h4>
                  {selectedBus.vin && (
                    <p className="text-xs font-mono text-muted-foreground">VIN: {selectedBus.vin}</p>
                  )}
                </div>
                
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedBus.year}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm">
                    <Gauge className="h-4 w-4 text-muted-foreground" />
                    <span>{selectedBus.mileage?.toLocaleString()} km</span>
                  </div>
                  {selectedBus.euro_norm && (
                    <div className="flex items-center gap-2 text-sm">
                      <Leaf className="h-4 w-4 text-muted-foreground" />
                      <span>{selectedBus.euro_norm}</span>
                    </div>
                  )}
                  {selectedBus.condition_rating && (
                    <div className="flex items-center gap-2 text-sm">
                      <Award className="h-4 w-4 text-muted-foreground" />
                      <span>Condition: {selectedBus.condition_rating}/10</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedBus.scrap_flg && (
                    <Badge variant="destructive">Scrap Asset</Badge>
                  )}
                  {selectedBus.height && selectedBus.height > 3.4 && (
                    <Badge variant="secondary">Luxury Coach</Badge>
                  )}
                  {selectedBus.service_history_type && (
                    <Badge variant="outline" className="capitalize">
                      {selectedBus.service_history_type} Service History
                    </Badge>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

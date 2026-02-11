import { useState, useCallback } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  GripVertical, X, Plus, Settings2, Lock, Unlock,
} from "lucide-react";
import { DashboardLayoutItem, getCardById, SectionPage } from "@/lib/card-registry";
import { CardContentRenderer, getIconComponent } from "./CardContent";
import { CardPicker } from "./CardPicker";
import { toast } from "sonner";

interface DashboardGridProps {
  layout: DashboardLayoutItem[];
  onLayoutChange: (layout: DashboardLayoutItem[]) => void;
  isSaving: boolean;
  /** If set, filters the card picker to this section */
  section?: SectionPage;
}

export function DashboardGrid({ layout, onLayoutChange, isSaving, section }: DashboardGridProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);

  const removeCard = (cardId: string) => {
    onLayoutChange(layout.filter((item) => item.cardId !== cardId));
    toast.success("Card removed");
  };

  const addCards = (cardIds: string[]) => {
    const newItems: DashboardLayoutItem[] = cardIds.map((id) => {
      const card = getCardById(id);
      return {
        cardId: id,
        x: 0, y: 0,
        w: card?.defaultSize.w || 4,
        h: card?.defaultSize.h || 2,
      };
    });
    onLayoutChange([...layout, ...newItems]);
    toast.success(`Added ${cardIds.length} card${cardIds.length > 1 ? "s" : ""}`);
  };

  const handleDragStart = (idx: number) => {
    setDraggedIdx(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    setDragOverIdx(idx);
  };

  const handleDrop = (idx: number) => {
    if (draggedIdx === null || draggedIdx === idx) {
      setDraggedIdx(null);
      setDragOverIdx(null);
      return;
    }
    const newLayout = [...layout];
    const [moved] = newLayout.splice(draggedIdx, 1);
    newLayout.splice(idx, 0, moved);
    onLayoutChange(newLayout);
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const getSpanClass = (w: number) => {
    if (w >= 8) return "md:col-span-3";
    if (w >= 6) return "md:col-span-2";
    return "md:col-span-1";
  };

  const getRowSpan = (h: number) => {
    if (h >= 3) return "row-span-2";
    return "row-span-1";
  };

  const activeCardIds = layout.map((l) => l.cardId);

  return (
    <div>
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-semibold">My Dashboard</h2>
          {isSaving && (
            <Badge variant="outline" className="text-xs animate-pulse">Saving...</Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setPickerOpen(true)}>
            <Plus className="w-4 h-4" />
            Add Card
          </Button>
          <Button
            variant={isEditing ? "default" : "outline"}
            size="sm"
            className="gap-2"
            onClick={() => setIsEditing(!isEditing)}
          >
            {isEditing ? (
              <><Lock className="w-4 h-4" /> Lock Layout</>
            ) : (
              <><Unlock className="w-4 h-4" /> Edit Layout</>
            )}
          </Button>
        </div>
      </div>

      {isEditing && (
        <div className="mb-4 p-3 rounded-lg bg-primary/5 border border-primary/20 text-sm text-foreground">
          <strong>Edit mode:</strong> Drag cards to reorder, or remove cards with the × button. Click "Lock Layout" when done.
        </div>
      )}

      {layout.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Settings2 className="w-12 h-12 text-muted-foreground mb-4" />
          <h3 className="text-lg font-semibold mb-2">No cards yet</h3>
          <p className="text-muted-foreground mb-4">Add cards to build your personalised dashboard</p>
          <Button onClick={() => setPickerOpen(true)} className="gap-2">
            <Plus className="w-4 h-4" /> Add Your First Card
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 auto-rows-[160px]">
          {layout.map((item, idx) => {
            const card = getCardById(item.cardId);
            if (!card) return null;
            const Icon = getIconComponent(card.icon);
            const isDragOver = dragOverIdx === idx && draggedIdx !== idx;

            return (
              <div
                key={item.cardId}
                className={`${getSpanClass(item.w)} ${getRowSpan(item.h)} transition-all ${
                  isDragOver ? "ring-2 ring-primary ring-offset-2" : ""
                } ${draggedIdx === idx ? "opacity-50" : ""}`}
                draggable={isEditing}
                onDragStart={() => handleDragStart(idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDrop={() => handleDrop(idx)}
                onDragEnd={() => { setDraggedIdx(null); setDragOverIdx(null); }}
              >
                <Card className="h-full flex flex-col overflow-hidden">
                  <CardHeader className="pb-2 flex-shrink-0">
                    <div className="flex items-center gap-2">
                      {isEditing && (
                        <div className="cursor-grab active:cursor-grabbing p-1 -ml-1 rounded hover:bg-muted">
                          <GripVertical className="w-4 h-4 text-muted-foreground" />
                        </div>
                      )}
                      <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                      <CardTitle className="text-sm flex-1 truncate">{card.title}</CardTitle>
                      {isEditing && (
                        <button
                          onClick={() => removeCard(item.cardId)}
                          className="p-1 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-hidden pt-0">
                    <CardContentRenderer cardId={item.cardId} route={card.route} />
                  </CardContent>
                </Card>
              </div>
            );
          })}
        </div>
      )}

      <CardPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        activeCardIds={activeCardIds}
        onAddCards={addCards}
        section={section}
      />
    </div>
  );
}

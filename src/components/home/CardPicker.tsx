import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Search, Plus } from "lucide-react";
import {
  CardDefinition,
  CARD_CATEGORIES,
  getAvailableCards,
  getCardsForSection,
  CardCategory,
  SectionPage,
} from "@/lib/card-registry";
import { getIconComponent } from "./CardContent";
import { useRolePermissions } from "@/hooks/useRolePermissions";

interface CardPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeCardIds: string[];
  onAddCards: (cardIds: string[]) => void;
  /** If set, only show cards relevant to this section */
  section?: SectionPage;
}

export function CardPicker({ open, onOpenChange, activeCardIds, onAddCards, section }: CardPickerProps) {
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<CardCategory | "all">("all");
  const { isAdmin } = useRolePermissions();

  const availableCards = useMemo(() => {
    const cards = section ? getCardsForSection(section, isAdmin) : getAvailableCards(isAdmin);
    return cards.filter((c) => !activeCardIds.includes(c.id));
  }, [isAdmin, activeCardIds, section]);

  const filteredCards = useMemo(() => {
    return availableCards.filter((c) => {
      const matchesSearch =
        !search ||
        c.title.toLowerCase().includes(search.toLowerCase()) ||
        c.description.toLowerCase().includes(search.toLowerCase());
      const matchesCategory = categoryFilter === "all" || c.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [availableCards, search, categoryFilter]);

  const grouped = useMemo(() => {
    const groups: Record<string, CardDefinition[]> = {};
    filteredCards.forEach((c) => {
      if (!groups[c.category]) groups[c.category] = [];
      groups[c.category].push(c);
    });
    return groups;
  }, [filteredCards]);

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleAdd = () => {
    onAddCards(selectedIds);
    setSelectedIds([]);
    setSearch("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Add Cards to Dashboard</DialogTitle>
          <DialogDescription>
            Choose cards from any section of the app to add to your personalised home page.
          </DialogDescription>
        </DialogHeader>

        {/* Search and filters */}
        <div className="flex flex-col gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search cards..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge
              variant={categoryFilter === "all" ? "default" : "outline"}
              className="cursor-pointer"
              onClick={() => setCategoryFilter("all")}
            >
              All
            </Badge>
            {Object.entries(CARD_CATEGORIES).map(([key, cat]) => (
              <Badge
                key={key}
                variant={categoryFilter === key ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setCategoryFilter(key as CardCategory)}
              >
                {cat.label}
              </Badge>
            ))}
          </div>
        </div>

        {/* Card list */}
        <ScrollArea className="h-[400px] pr-4">
          <div className="space-y-6">
            {Object.entries(grouped).map(([category, cards]) => {
              const cat = CARD_CATEGORIES[category as CardCategory];
              return (
                <div key={category}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`w-2 h-2 rounded-full ${cat.color}`} />
                    <h3 className="text-sm font-semibold text-foreground">{cat.label}</h3>
                    <span className="text-xs text-muted-foreground">({cards.length})</span>
                  </div>
                  <div className="space-y-2">
                    {cards.map((card) => {
                      const Icon = getIconComponent(card.icon);
                      const selected = selectedIds.includes(card.id);
                      return (
                        <button
                          key={card.id}
                          onClick={() => toggle(card.id)}
                          className={`w-full flex items-center gap-3 p-3 rounded-lg border transition-all text-left ${
                            selected
                              ? "border-primary bg-primary/5 ring-1 ring-primary"
                              : "border-border hover:border-primary/50 hover:bg-muted/30"
                          }`}
                        >
                          <Checkbox checked={selected} className="pointer-events-none" />
                          <div className="p-1.5 rounded-md bg-muted">
                            <Icon className="w-4 h-4 text-foreground" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm">{card.title}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {card.description}
                            </p>
                          </div>
                          {card.adminOnly && (
                            <Badge variant="outline" className="text-xs flex-shrink-0">
                              Admin
                            </Badge>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {filteredCards.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                {activeCardIds.length === availableCards.length + activeCardIds.length
                  ? "All available cards are already on your dashboard!"
                  : "No cards match your search."}
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2 border-t">
          <p className="text-sm text-muted-foreground">
            {selectedIds.length} card{selectedIds.length !== 1 ? "s" : ""} selected
          </p>
          <Button onClick={handleAdd} disabled={selectedIds.length === 0} className="gap-2">
            <Plus className="w-4 h-4" />
            Add to Dashboard
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

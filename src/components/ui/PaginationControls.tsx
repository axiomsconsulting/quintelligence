import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from 'lucide-react';

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
  onFirst: () => void;
  onPrev: () => void;
  onNext: () => void;
  onLast: () => void;
  onGoToPage: (page: number) => void;
}

export function PaginationControls({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onFirst,
  onPrev,
  onNext,
  onLast,
  onGoToPage,
}: PaginationControlsProps) {
  const [goToValue, setGoToValue] = useState('');

  if (totalPages <= 1) return null;

  const handleGoTo = () => {
    const page = parseInt(goToValue);
    if (page >= 1 && page <= totalPages) {
      onGoToPage(page);
      setGoToValue('');
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
      <span className="text-xs text-muted-foreground">
        {startIndex + 1}–{endIndex} of {totalItems}
      </span>

      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onFirst} disabled={currentPage === 1}>
          <ChevronsLeft className="h-3.5 w-3.5" />
        </Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onPrev} disabled={currentPage === 1}>
          <ChevronLeft className="h-3.5 w-3.5" />
        </Button>

        <span className="text-xs px-2 text-muted-foreground whitespace-nowrap">
          Page {currentPage} of {totalPages}
        </span>

        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onNext} disabled={currentPage === totalPages}>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
        <Button variant="outline" size="icon" className="h-7 w-7" onClick={onLast} disabled={currentPage === totalPages}>
          <ChevronsRight className="h-3.5 w-3.5" />
        </Button>

        <div className="flex items-center gap-1 ml-2">
          <Input
            type="number"
            min={1}
            max={totalPages}
            value={goToValue}
            onChange={(e) => setGoToValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleGoTo()}
            placeholder="#"
            className="h-7 w-12 text-xs px-1.5 text-center"
          />
          <Button variant="outline" size="sm" className="h-7 text-xs px-2" onClick={handleGoTo}>
            Go
          </Button>
        </div>
      </div>
    </div>
  );
}

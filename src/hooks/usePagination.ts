import { useState, useMemo, useEffect, useRef } from 'react';

interface UsePaginationOptions<T> {
  items: T[];
  pageSize?: number;
  resetDeps?: unknown[];
}

export interface UsePaginationReturn<T> {
  paginatedItems: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  setCurrentPage: (page: number) => void;
  goFirst: () => void;
  goPrev: () => void;
  goNext: () => void;
  goLast: () => void;
  goToPage: (page: number) => void;
  startIndex: number;
  endIndex: number;
}

export function usePagination<T>({ items, pageSize = 8, resetDeps = [] }: UsePaginationOptions<T>): UsePaginationReturn<T> {
  const [currentPage, setCurrentPage] = useState(1);
  const prevItemsLength = useRef(items.length);

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));

  // Auto-reset to page 1 when items change or resetDeps change
  useEffect(() => {
    if (prevItemsLength.current !== items.length) {
      setCurrentPage(1);
      prevItemsLength.current = items.length;
    }
  }, [items.length]);

  useEffect(() => {
    setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, resetDeps);

  // Clamp current page
  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  if (safePage !== currentPage) {
    setCurrentPage(safePage);
  }

  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, items.length);

  const paginatedItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex]
  );

  const goToPage = (page: number) => {
    const clamped = Math.min(Math.max(1, page), totalPages);
    setCurrentPage(clamped);
  };

  return {
    paginatedItems,
    currentPage: safePage,
    totalPages,
    totalItems: items.length,
    setCurrentPage,
    goFirst: () => setCurrentPage(1),
    goPrev: () => setCurrentPage(p => Math.max(1, p - 1)),
    goNext: () => setCurrentPage(p => Math.min(totalPages, p + 1)),
    goLast: () => setCurrentPage(totalPages),
    goToPage,
    startIndex,
    endIndex,
  };
}

'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { filterRows, paginateRows, sortRows, type SortDirection } from '../headless/data.js';

export interface UseTableStateOptions<T> {
  rows: readonly T[];
  pageSize?: number;
  initialSortKey?: string | null;
  initialSortDirection?: SortDirection;
  getSearchText?: (row: T) => string;
  getSortValue?: (row: T, key: string) => string | number | null | undefined;
  matchesFacet?: (row: T, facetKey: string, facetValue: string) => boolean;
}

/** Headless search, multi-facet filter, sort, and auto-reset pagination state. */
export function useTableState<T>({
  rows,
  pageSize = 25,
  initialSortKey = null,
  initialSortDirection = 'desc',
  getSearchText,
  getSortValue,
  matchesFacet,
}: UseTableStateOptions<T>) {
  const [query, setQuery] = useState('');
  const [facets, setFacets] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>(initialSortKey);
  const [sortDirection, setSortDirection] = useState<SortDirection>(initialSortDirection);
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [rows, query, facets, sortKey, sortDirection]);

  const filtered = useMemo(
    () => filterRows(rows, { query, getSearchText, facets, matchesFacet }),
    [rows, query, getSearchText, facets, matchesFacet],
  );

  const sorted = useMemo(
    () =>
      sortKey && getSortValue
        ? sortRows(filtered, { key: sortKey, direction: sortDirection, getValue: (row) => getSortValue(row, sortKey) })
        : filtered,
    [filtered, sortKey, sortDirection, getSortValue],
  );

  const paged = useMemo(() => paginateRows(sorted, page, pageSize), [sorted, page, pageSize]);

  const setFacet = useCallback((key: string, value: string) => {
    setFacets((prev) => ({ ...prev, [key]: value }));
  }, []);

  const toggleSort = useCallback(
    (key: string) => {
      if (sortKey === key) {
        setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortKey(key);
        setSortDirection('desc');
      }
    },
    [sortKey],
  );

  const reset = useCallback(() => {
    setQuery('');
    setFacets({});
    setPage(1);
  }, []);

  return {
    query,
    setQuery,
    facets,
    setFacet,
    sortKey,
    sortDirection,
    toggleSort,
    reset,
    filteredRows: sorted,
    page: paged.page,
    pageSize: paged.pageSize,
    totalItems: paged.totalItems,
    totalPages: paged.totalPages,
    items: paged.items,
    setPage,
  };
}

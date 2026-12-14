export type SortDirection = 'asc' | 'desc';

export interface SortSpec<T> {
  key: string;
  direction: SortDirection;
  getValue: (row: T) => string | number | null | undefined;
}

export interface FilterSpec<T> {
  query?: string;
  getSearchText?: (row: T) => string;
  facets?: Record<string, string | null | undefined>;
  matchesFacet?: (row: T, facetKey: string, facetValue: string) => boolean;
}

export interface PageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

/** Pure, unstyled row filtering by free-text query and facet selections. */
export function filterRows<T>(rows: readonly T[], spec: FilterSpec<T>): T[] {
  const q = (spec.query ?? '').trim().toLowerCase();
  const activeFacets = Object.entries(spec.facets ?? {}).filter(
    (entry): entry is [string, string] => Boolean(entry[1] && entry[1] !== 'all'),
  );
  if (!q && activeFacets.length === 0) return [...rows];

  return rows.filter((row) => {
    if (q && spec.getSearchText) {
      if (!spec.getSearchText(row).toLowerCase().includes(q)) return false;
    }
    if (activeFacets.length > 0 && spec.matchesFacet) {
      for (const [k, v] of activeFacets) {
        if (!spec.matchesFacet(row, k, v)) return false;
      }
    }
    return true;
  });
}

/** Pure, unstyled stable sort handling numbers, strings, and nulls cleanly. */
export function sortRows<T>(rows: readonly T[], spec: SortSpec<T> | null): T[] {
  if (!spec) return [...rows];
  const dir = spec.direction === 'asc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const va = spec.getValue(a);
    const vb = spec.getValue(b);
    if (va == null && vb == null) return 0;
    if (va == null) return 1;
    if (vb == null) return -1;
    if (typeof va === 'number' && typeof vb === 'number') {
      return (va - vb) * dir;
    }
    return String(va).localeCompare(String(vb), undefined, { numeric: true, sensitivity: 'base' }) * dir;
  });
}

/** Pure pagination helper that safely clamps page into [1, totalPages]. */
export function paginateRows<T>(rows: readonly T[], page: number, pageSize: number): PageResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  const start = (safePage - 1) * safeSize;
  return {
    items: rows.slice(start, start + safeSize),
    page: safePage,
    pageSize: safeSize,
    totalItems,
    totalPages,
  };
}

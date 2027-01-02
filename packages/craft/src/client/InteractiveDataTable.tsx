'use client';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Column } from '../table/DataTable.js';
import { resolveColumns } from '../table/columns.js';

export interface InteractiveColumn<T> extends Column<T> {
  sortable?: boolean;
  /** Custom value used for sorting. Defaults to `row[col.key]`. */
  sortValue?: (row: T) => string | number | null | undefined;
  /** Preferred initial sort direction when clicking this header (defaults to 'desc' for numeric, 'asc' for text). */
  defaultDir?: 'asc' | 'desc';
}

export interface FacetOption {
  value: string;
  label: string;
}

export interface InteractiveFacet<T> {
  id: string;
  label: string;
  options: FacetOption[];
  match: (row: T, value: string) => boolean;
  defaultValue?: string;
  allLabel?: string;
}

export interface InteractiveDataTableProps<T extends Record<string, unknown>> {
  columns: InteractiveColumn<T>[];
  rows: T[];
  caption?: ReactNode;
  kicker?: ReactNode;
  collapse?: 'cards' | 'scroll';
  sticky?: boolean;
  stickyTop?: string;
  rowKey?: (row: T, index: number) => string | number;
  highlight?: (row: T, index: number) => boolean;
  ranked?: boolean;
  max?: number;
  className?: string;
  id?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  getSearchText?: (row: T) => string;
  facets?: InteractiveFacet<T>[];
  defaultSort?: { key: string; dir: 'asc' | 'desc' };
  /** Paginate visible rows on client/SSR while keeping search & facets across the full dataset. */
  pageSize?: number;
  /**
   * Initial visible rows when `pageSize` is omitted. Defaults to 25.
   * Pass `0` to show every matching row (previous unbounded default).
   */
  initialRows?: number;
  emptyMessage?: string;
  headerActions?: ReactNode;
}

const text = (v: unknown): string => (v == null ? '' : typeof v === 'object' ? '' : String(v));

function compareVals(a: unknown, b: unknown, dir: 'asc' | 'desc'): number {
  const aNil = a == null || a === '';
  const bNil = b == null || b === '';
  if (aNil && bNil) return 0;
  if (aNil) return 1;
  if (bNil) return -1;
  const mul = dir === 'asc' ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return (a - b) * mul;
  const an = Number(String(a).replace(/[,%$\s]/g, ''));
  const bn = Number(String(b).replace(/[,%$\s]/g, ''));
  if (Number.isFinite(an) && Number.isFinite(bn) && String(a).trim() !== '' && String(b).trim() !== '') {
    return (an - bn) * mul;
  }
  return String(a).localeCompare(String(b), undefined, { sensitivity: 'base', numeric: true }) * mul;
}

export function InteractiveDataTable<T extends Record<string, unknown>>({
  columns,
  rows,
  caption,
  kicker,
  collapse = 'cards',
  sticky = true,
  stickyTop,
  rowKey,
  highlight,
  ranked,
  max,
  className,
  id,
  searchable = true,
  searchPlaceholder = 'Filter rows…',
  getSearchText,
  facets,
  defaultSort,
  pageSize,
  initialRows = 25,
  emptyMessage = 'No matching records.',
  headerActions,
}: InteractiveDataTableProps<T>) {
  const bound = pageSize ?? (initialRows > 0 ? initialRows : undefined);
  const [query, setQuery] = useState('');
  const [facetValues, setFacetValues] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    for (const f of facets ?? []) init[f.id] = f.defaultValue ?? 'all';
    return init;
  });
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(defaultSort ?? null);
  const [page, setPage] = useState(1);
  const prevRowsRef = useRef(rows);

  useEffect(() => {
    if (prevRowsRef.current !== rows) {
      prevRowsRef.current = rows;
      setPage(1);
    }
  }, [rows]);

  const normQuery = query.trim().toLowerCase();

  const matchesQuery = (row: T): boolean => {
    if (!normQuery) return true;
    if (getSearchText) return getSearchText(row).toLowerCase().includes(normQuery);
    return columns.some((c) => text(row[c.key]).toLowerCase().includes(normQuery));
  };

  const filtered = useMemo(() => {
    return rows.filter((row) => {
      if (!matchesQuery(row)) return false;
      for (const f of facets ?? []) {
        const sel = facetValues[f.id] ?? 'all';
        if (sel !== 'all' && !f.match(row, sel)) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, normQuery, facetValues, facets, getSearchText, columns]);

  const sorted = useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filtered;
    const valOf = (r: T) => (col.sortValue ? col.sortValue(r) : r[col.key]);
    return [...filtered].sort((a, b) => compareVals(valOf(a), valOf(b), sort.dir));
  }, [filtered, sort, columns]);

  const totalPages = bound ? Math.max(1, Math.ceil(sorted.length / bound)) : 1;
  const safePage = Math.min(page, totalPages);
  const visible = bound ? sorted.slice((safePage - 1) * bound, safePage * bound) : sorted;

  const hasFilters = normQuery.length > 0 || Object.values(facetValues).some((v) => v !== 'all');

  const toggleSort = (col: InteractiveColumn<T>) => {
    if (!col.sortable) return;
    setPage(1);
    setSort((prev) => {
      if (prev?.key === col.key) {
        return { key: col.key, dir: prev.dir === 'asc' ? 'desc' : 'asc' };
      }
      return { key: col.key, dir: col.defaultDir ?? (col.num ? 'desc' : 'asc') };
    });
  };

  const resetAll = () => {
    setQuery('');
    const next: Record<string, string> = {};
    for (const f of facets ?? []) next[f.id] = 'all';
    setFacetValues(next);
    setPage(1);
  };

  const resolved = resolveColumns(columns, rows).map((r, i) => ({ ...columns[i], ...r }));
  const style = stickyTop ? ({ '--craft-sticky-top': stickyTop } as CSSProperties) : undefined;

  return (
    <div className={['craft-itable', className].filter(Boolean).join(' ')}>
      {(searchable || (facets && facets.length > 0) || headerActions) ? (
        <div className="craft-itable__toolbar">
          <div className="craft-itable__top">
            {searchable ? (
              <div className="craft-itable__search-wrap">
                <input
                  type="search"
                  className="craft-itable__search"
                  data-craft-search=""
                  value={query}
                  placeholder={searchPlaceholder}
                  aria-label={searchPlaceholder}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                />
                {query ? (
                  <button
                    type="button"
                    className="craft-itable__clear"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery('');
                      setPage(1);
                    }}
                  >
                    ×
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className="craft-itable__meta">
              <span className="craft-itable__state" data-craft-state="" aria-live="polite">
                {sorted.length === rows.length
                  ? `${rows.length.toLocaleString('en-US')} total`
                  : `${sorted.length.toLocaleString('en-US')} of ${rows.length.toLocaleString('en-US')}`}
              </span>
              {hasFilters ? (
                <button type="button" className="craft-itable__reset" onClick={resetAll}>
                  Reset
                </button>
              ) : null}
              {headerActions}
            </div>
          </div>

          {facets && facets.length > 0 ? (
            <div className="craft-itable__facets">
              {facets.map((f) => {
                const current = facetValues[f.id] ?? 'all';
                return (
                  <div key={f.id} className="craft-itable__facet" role="group" aria-label={f.label}>
                    <span className="craft-itable__facet-label">{f.label}</span>
                    <div className="craft-itable__pills">
                      <button
                        type="button"
                        className="craft-pill craft-press"
                        aria-pressed={current === 'all'}
                        onClick={() => {
                          setFacetValues((prev) => ({ ...prev, [f.id]: 'all' }));
                          setPage(1);
                        }}
                      >
                        {f.allLabel ?? 'All'}
                      </button>
                      {f.options.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          className="craft-pill craft-press"
                          aria-pressed={current === opt.value}
                          onClick={() => {
                            setFacetValues((prev) => ({ ...prev, [f.id]: opt.value }));
                            setPage(1);
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="craft-table-wrap craft-itable__wrap" data-collapse={collapse} data-sticky={sticky ? '' : undefined} data-cols={String(columns.length + (ranked ? 1 : 0))}>
        <table className="craft-table" data-craft-table="" id={id} style={style}>
          {caption || kicker ? (
            <caption>
              {kicker ? <span className="craft-kicker">{kicker}</span> : null}
              {caption}
            </caption>
          ) : null}
          <thead>
            <tr>
              {ranked ? (
                <th scope="col" className="craft-table__rank" aria-label="Rank" data-align="right">
                  #
                </th>
              ) : null}
              {resolved.map((c) => {
                const active = sort?.key === c.key;
                const ariaSort = c.sortable ? (active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none') : undefined;
                return (
                  <th
                    key={c.key}
                    scope="col"
                    data-num={c.numeric ? '' : undefined}
                    data-align={c.align}
                    aria-sort={ariaSort}
                    style={c.width ? { width: c.width } : undefined}
                  >
                    {c.sortable ? (
                      <button
                        type="button"
                        className="craft-table__sort"
                        data-active={active ? '' : undefined}
                        onClick={() => toggleSort(c)}
                      >
                        <span>{c.header}</span>
                        <span className="craft-table__sort-icon" aria-hidden="true">
                          {active ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}
                        </span>
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={columns.length + (ranked ? 1 : 0)} className="craft-itable__empty">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              visible.map((row, i) => {
                const absIndex = bound ? (safePage - 1) * bound + i : i;
                return (
                  <tr key={rowKey ? rowKey(row, absIndex) : absIndex} data-hl={highlight?.(row, absIndex) ? '' : undefined}>
                    {ranked ? (
                      <td className="craft-table__rank" data-label="Rank" data-rank="">
                        {absIndex + 1}
                      </td>
                    ) : null}
                    {resolved.map((c) => {
                      const raw = row[c.key];
                      const content = c.render ? c.render(row, absIndex) : text(raw);
                      const barMax = typeof c.bar === 'object' ? c.bar.max : max;
                      const n = typeof raw === 'number' ? raw : Number(text(raw).replace(/[,%\s]/g, ''));
                      const bar =
                        c.bar && barMax && Number.isFinite(n) ? (
                          <span
                            className="craft-bar"
                            style={{ '--w': `${Math.max(0, Math.min(100, (n / barMax) * 100))}%` } as CSSProperties}
                            aria-hidden="true"
                          />
                        ) : null;
                      const meta = !c.primary && !c.metric;
                      return (
                        <td
                          key={c.key}
                          data-label={c.label ?? (typeof c.header === 'string' ? c.header : undefined)}
                          data-num={c.numeric ? '' : undefined}
                          data-align={c.align}
                          data-lead={c.primary ? '' : undefined}
                          data-primary={c.primary ? '' : undefined}
                          data-metric={c.metric ? '' : undefined}
                          data-meta={meta ? '' : undefined}
                          data-hide-mobile={c.hideOnMobile ? '' : undefined}
                        >
                          {bar}
                          {content}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {bound && totalPages > 1 ? (
        <div className="craft-itable__pager" role="navigation" aria-label="Table pagination">
          <span className="craft-itable__pager-info">
            Page {safePage} of {totalPages} ({((safePage - 1) * bound + 1).toLocaleString('en-US')}–
            {Math.min(safePage * bound, sorted.length).toLocaleString('en-US')} of {sorted.length.toLocaleString('en-US')})
          </span>
          <div className="craft-itable__pager-btns">
            <button
              type="button"
              className="craft-pill craft-press"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              ← Prev
            </button>
            <button
              type="button"
              className="craft-pill craft-press"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next →
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

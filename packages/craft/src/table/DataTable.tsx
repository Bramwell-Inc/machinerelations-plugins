import { useId, type CSSProperties, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TableWrap } from '../article/components.js';
import { TableShowMore } from '../client/TableShowMore.js';

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Numeric: right-aligned, mono, tabular. */
  num?: boolean;
  /** The row's name: full width on phone cards. Defaults to the first non-numeric column. */
  lead?: boolean;
  /** Draw a proportional bar before the value (needs `max` on the table or in the column). */
  bar?: boolean | { max: number };
  render?: (row: T, index: number) => ReactNode;
  width?: string;
  /** Short header for phone cards. */
  label?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  caption?: ReactNode;
  kicker?: ReactNode;
  collapse?: 'cards' | 'scroll';
  sticky?: boolean;
  /** Top offset for the sticky header, e.g. the site nav height. */
  stickyTop?: string;
  rowKey?: (row: T, index: number) => string | number;
  highlight?: (row: T, index: number) => boolean;
  /** Shows 1-based rank in a leading column. */
  ranked?: boolean;
  max?: number;
  className?: string;
  id?: string;
  /**
   * Rows rendered in the initial HTML. Defaults to 25 so unbounded datasets stay small.
   * Pass `0` or `Infinity` to render every row.
   */
  initialRows?: number;
}

const text = (v: unknown): string => (v == null ? '' : typeof v === 'object' ? '' : String(v));

export function boundRows<T>(rows: T[], initialRows = 25): { visible: T[]; rest: T[]; limit: number } {
  if (!Number.isFinite(initialRows) || initialRows <= 0) return { visible: rows, rest: [], limit: rows.length };
  const limit = Math.max(1, Math.floor(initialRows));
  return { visible: rows.slice(0, limit), rest: rows.slice(limit), limit };
}

function cell<T extends Record<string, unknown>>(
  c: Column<T>,
  row: T,
  i: number,
  ci: number,
  leadIndex: number,
  max?: number,
) {
  const raw = row[c.key];
  const content = c.render ? c.render(row, i) : text(raw);
  const barMax = typeof c.bar === 'object' ? c.bar.max : max;
  const n = typeof raw === 'number' ? raw : Number(text(raw).replace(/[,%\s]/g, ''));
  const bar = c.bar && barMax && Number.isFinite(n) ? <span className="craft-bar" style={{ '--w': `${Math.max(0, Math.min(100, (n / barMax) * 100))}%` } as CSSProperties} aria-hidden="true" /> : null;
  return (
    <td key={c.key} data-label={c.label ?? (typeof c.header === 'string' ? c.header : undefined)} data-num={c.num ? '' : undefined} data-lead={ci === leadIndex ? '' : undefined}>
      {bar}{content}
    </td>
  );
}

function TableRow<T extends Record<string, unknown>>({
  row, i, columns, ranked, highlight, rowKey, leadIndex, max,
}: {
  row: T; i: number; columns: Column<T>[]; ranked?: boolean; highlight?: (row: T, index: number) => boolean;
  rowKey?: (row: T, index: number) => string | number; leadIndex: number; max?: number;
}) {
  return (
    <tr key={rowKey ? rowKey(row, i) : i} data-hl={highlight?.(row, i) ? '' : undefined}>
      {ranked ? <td className="craft-table__rank" data-label="Rank">{i + 1}</td> : null}
      {columns.map((c, ci) => cell(c, row, i, ci, leadIndex, max))}
    </tr>
  );
}

/** A server-rendered table with a sticky header, mono numerics and phone card collapse. */
export function DataTable<T extends Record<string, unknown>>(props: DataTableProps<T>) {
  const { columns, rows, caption, kicker, collapse = 'cards', sticky, stickyTop, rowKey, highlight, ranked, max, className, id, initialRows = 25 } = props;
  const leadIndex = columns.findIndex((c) => c.lead) >= 0 ? columns.findIndex((c) => c.lead) : columns.findIndex((c) => !c.num);
  const style = stickyTop ? ({ '--craft-sticky-top': stickyTop } as CSSProperties) : undefined;
  const cols = columns.length + (ranked ? 1 : 0);
  const { visible, rest } = boundRows(rows, initialRows);
  const uid = useId();
  const tbodyId = `${uid}-body`;
  const restHtml = rest.map((row, j) => {
    const i = visible.length + j;
    return renderToStaticMarkup(
      <TableRow row={row} i={i} columns={columns} ranked={ranked} highlight={highlight} rowKey={rowKey} leadIndex={leadIndex} max={max} />,
    );
  });
  return (
    <TableWrap collapse={collapse} sticky={sticky} cols={cols} className={className}>
      <table className="craft-table" id={id} style={style}>
        {caption || kicker ? <caption>{kicker ? <span className="craft-kicker">{kicker}</span> : null}{caption}</caption> : null}
        <thead>
          <tr>
            {ranked ? <th scope="col" className="craft-table__rank" aria-label="Rank">#</th> : null}
            {columns.map((c) => <th key={c.key} scope="col" data-num={c.num ? '' : undefined} style={c.width ? { width: c.width } : undefined}>{c.header}</th>)}
          </tr>
        </thead>
        <tbody id={tbodyId}>
          {visible.map((row, i) => (
            <TableRow key={rowKey ? rowKey(row, i) : i} row={row} i={i} columns={columns} ranked={ranked} highlight={highlight} rowKey={rowKey} leadIndex={leadIndex} max={max} />
          ))}
        </tbody>
      </table>
      {rest.length ? (
        <>
          <TableShowMore tbodyId={tbodyId} rowsHtml={restHtml} shown={visible.length} total={rows.length} step={initialRows > 0 && Number.isFinite(initialRows) ? initialRows : 25} />
          <noscript>
            <p>{rest.length.toLocaleString('en-US')} more rows. Enable JavaScript to expand this table, or open the dataset download.</p>
          </noscript>
        </>
      ) : null}
    </TableWrap>
  );
}

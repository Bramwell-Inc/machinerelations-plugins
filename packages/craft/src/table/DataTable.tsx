import { useId, type CSSProperties, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TableWrap } from '../article/components.js';
import { TableShowMore } from '../client/TableShowMore.js';
import { resolveColumns, type ColumnAlign, type ResolvedColumn } from './columns.js';

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Numeric: right-aligned, tabular. Inferred from the data when omitted. */
  num?: boolean;
  /** Alias for `num`. */
  numeric?: boolean;
  /** Header and cell alignment. Defaults to right for numeric columns, otherwise left. */
  align?: ColumnAlign;
  /** The row's name: full width on phone cards. Defaults to the first non-numeric column. */
  lead?: boolean;
  /** Phone card title column. Defaults to `lead` or the first text column. */
  primary?: boolean;
  /** Phone card key figure, right-aligned on the title line. Defaults to the first numeric column. */
  metric?: boolean;
  /** Drop this column from the phone card. */
  hideOnMobile?: boolean;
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
  c: Column<T> & ResolvedColumn<T>,
  row: T,
  i: number,
  max?: number,
) {
  const raw = row[c.key];
  const content = c.render ? c.render(row, i) : text(raw);
  const barMax = typeof c.bar === 'object' ? c.bar.max : max;
  const n = typeof raw === 'number' ? raw : Number(text(raw).replace(/[,%\s]/g, ''));
  const bar = c.bar && barMax && Number.isFinite(n) ? <span className="craft-bar" style={{ '--w': `${Math.max(0, Math.min(100, (n / barMax) * 100))}%` } as CSSProperties} aria-hidden="true" /> : null;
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
      {bar}{content}
    </td>
  );
}

function TableRow<T extends Record<string, unknown>>({
  row, i, columns, ranked, highlight, rowKey, max,
}: {
  row: T; i: number; columns: Array<Column<T> & ResolvedColumn<T>>; ranked?: boolean; highlight?: (row: T, index: number) => boolean;
  rowKey?: (row: T, index: number) => string | number; max?: number;
}) {
  return (
    <tr key={rowKey ? rowKey(row, i) : i} data-hl={highlight?.(row, i) ? '' : undefined}>
      {ranked ? <td className="craft-table__rank" data-label="Rank" data-rank="">{i + 1}</td> : null}
      {columns.map((c) => cell(c, row, i, max))}
    </tr>
  );
}

/** A server-rendered table with a sticky header, aligned numerics and compact phone cards. */
export function DataTable<T extends Record<string, unknown>>(props: DataTableProps<T>) {
  const { columns, rows, caption, kicker, collapse = 'cards', sticky = true, stickyTop, rowKey, highlight, ranked, max, className, id, initialRows = 25 } = props;
  const resolved = resolveColumns(columns, rows).map((r, i) => ({ ...columns[i], ...r }));
  const style = stickyTop ? ({ '--craft-sticky-top': stickyTop } as CSSProperties) : undefined;
  const cols = columns.length + (ranked ? 1 : 0);
  const { visible, rest } = boundRows(rows, initialRows);
  const uid = useId();
  const tbodyId = `${uid}-body`;
  const restHtml = rest.map((row, j) => {
    const i = visible.length + j;
    return renderToStaticMarkup(
      <TableRow row={row} i={i} columns={resolved} ranked={ranked} highlight={highlight} rowKey={rowKey} max={max} />,
    );
  });
  return (
    <TableWrap collapse={collapse} sticky={sticky} cols={cols} className={className}>
      <table className="craft-table" id={id} style={style}>
        {caption || kicker ? <caption>{kicker ? <span className="craft-kicker">{kicker}</span> : null}{caption}</caption> : null}
        <thead>
          <tr>
            {ranked ? <th scope="col" className="craft-table__rank" aria-label="Rank" data-align="right">#</th> : null}
            {resolved.map((c) => (
              <th key={c.key} scope="col" data-num={c.numeric ? '' : undefined} data-align={c.align} style={c.width ? { width: c.width } : undefined}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody id={tbodyId}>
          {visible.map((row, i) => (
            <TableRow key={rowKey ? rowKey(row, i) : i} row={row} i={i} columns={resolved} ranked={ranked} highlight={highlight} rowKey={rowKey} max={max} />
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

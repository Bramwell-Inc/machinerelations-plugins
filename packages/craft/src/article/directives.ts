/**
 * Authoring contract: articles stay Markdown. Five fenced directives add the visual blocks, and
 * anything that is not one of them is left exactly as written (an unknown `:word` is text, never dropped).
 *
 *   :::callout{kind="insight" title="What this means"}      kinds: note (default) insight method evidence result warning
 *   body paragraphs
 *   :::
 *
 *   :::pullquote{by="Jaxon Parrott" role="Founder"}
 *   One sentence from the piece.
 *   :::
 *
 *   :::figure{src="/images/x.png" alt="..." wide}            caption is the body; omit the body for no caption
 *   Caption text with *markdown*.
 *   :::
 *
 *   :::chart{type="bars" unit="%" title="..." max=100}       type: bars (default) line heat spark
 *   | Source | Rate |                                        first column labels; the rest are numeric series
 *   | reddit.com | 6.2 |
 *   caption paragraph (optional, after the table)
 *   :::
 *
 *   :::stat{value="57 of 688" label="funded startups cited by name" delta="+3" dir="up"}
 *   :::stats                                                  a row of stats from a table: value | label | delta
 *   | Value | Label | Delta |
 *   | --- | --- | --- |
 *   | 57 of 688 | cited by name | +3 |
 *   :::
 */
import type { Root, RootContent, Table, Code, Text } from 'mdast';
import type { ContainerDirective, LeafDirective, TextDirective } from 'mdast-util-directive';
import { visit, SKIP } from 'unist-util-visit';
import { toString } from 'mdast-util-to-string';

export type ChartType = 'bars' | 'line' | 'heat' | 'spark';
export interface ChartRow { label: string; values: Array<number | null>; href?: string }
export interface ChartData { columns: string[]; rows: ChartRow[] }

export const DIRECTIVES = new Set(['callout', 'pullquote', 'figure', 'chart', 'stat', 'stats']);

/** "6.2%", "1,204", "$9M", "—" → 6.2, 1204, 9, null. */
export function parseNumber(raw: string): number | null {
  const s = raw.trim().replace(/[,\s%$€£]/g, '').replace(/^\+/, '');
  if (!s || !/^[-−]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?[kKmMbB]?$/.test(s)) return null;
  const mult = /[kK]$/.test(s) ? 1e3 : /[mM]$/.test(s) ? 1e6 : /[bB]$/.test(s) ? 1e9 : 1;
  const n = parseFloat(s.replace('−', '-').replace(/[kKmMbB]$/, ''));
  return Number.isFinite(n) ? n * mult : null;
}

export function tableData(table: Table): ChartData {
  const [head, ...body] = table.children;
  const columns = head ? head.children.map((c) => toString(c).trim()) : [];
  const rows: ChartRow[] = body.map((r) => {
    const cells = r.children.map((c) => toString(c).trim());
    const first = r.children[0];
    const link = first ? findLink(first) : undefined;
    return { label: cells[0] ?? '', values: cells.slice(1).map(parseNumber), ...(link ? { href: link } : {}) };
  });
  return { columns, rows };
}
function findLink(node: unknown): string | undefined {
  let href: string | undefined;
  visit(node as Root, 'link', (l) => { href = l.url; return SKIP; });
  return href;
}

/** Every cell as written, for blocks that are not numeric series (stats). */
export function rawTable(table: Table): string[][] {
  return table.children.slice(1).map((r) => r.children.map((c) => toString(c).trim()));
}

export function codeData(code: Code): ChartData {
  const lang = (code.lang || '').toLowerCase();
  if (lang === 'json') {
    const parsed = JSON.parse(code.value) as unknown;
    if (Array.isArray(parsed)) {
      const [head, ...body] = parsed as string[][];
      return { columns: head.map(String), rows: body.map((r) => ({ label: String(r[0] ?? ''), values: r.slice(1).map((v) => (typeof v === 'number' ? v : parseNumber(String(v)))) })) };
    }
    const obj = parsed as { columns: string[]; rows: Array<{ label: string; values: Array<number | null>; href?: string }> };
    return { columns: obj.columns, rows: obj.rows };
  }
  const lines = code.value.split('\n').map((l) => l.trim()).filter(Boolean);
  const split = (l: string) => l.split(lang === 'tsv' ? '\t' : ',').map((c) => c.trim().replace(/^"|"$/g, ''));
  const [head, ...body] = lines.map(split);
  return { columns: head ?? [], rows: body.map((r) => ({ label: r[0] ?? '', values: r.slice(1).map(parseNumber) })) };
}

function isDirective(node: RootContent): node is ContainerDirective | LeafDirective {
  return node.type === 'containerDirective' || node.type === 'leafDirective';
}

/** Lifts the chart or stats data out of a directive's children; what remains is the caption. */
export function extractData(node: ContainerDirective | LeafDirective): { data: ChartData | null; rest: RootContent[] } {
  const children = (node.children ?? []) as RootContent[];
  const i = children.findIndex((c) => c.type === 'table' || (c.type === 'code' && /^(json|csv|tsv)?$/.test(c.lang || '')));
  if (i < 0) return { data: null, rest: children };
  const picked = children[i];
  const data = picked.type === 'table' ? tableData(picked) : codeData(picked as Code);
  return { data, rest: [...children.slice(0, i), ...children.slice(i + 1)] };
}

/** remark plugin: craft directives become `craft-*` hast elements; unknown directives become the text they were. */
export function remarkCraftDirectives() {
  return (tree: Root) => {
    visit(tree, (node, index, parent) => {
      if (node.type === 'textDirective') {
        const d = node as TextDirective;
        const text: Text = { type: 'text', value: `:${d.name}${d.children?.length ? `[${toString(d)}]` : ''}` };
        if (parent && typeof index === 'number') (parent.children as RootContent[])[index] = text as RootContent;
        return SKIP;
      }
      if (!isDirective(node as RootContent)) return;
      const d = node as ContainerDirective | LeafDirective;
      if (!DIRECTIVES.has(d.name)) {
        const text: Text = { type: 'text', value: `${node.type === 'containerDirective' ? ':::' : '::'}${d.name}` };
        if (parent && typeof index === 'number') (parent.children as RootContent[])[index] = { type: 'paragraph', children: [text] } as RootContent;
        return SKIP;
      }
      const data = (d.data ??= {});
      const props: Record<string, string> = {};
      for (const [k, v] of Object.entries(d.attributes ?? {})) props[k] = v == null || v === '' ? 'true' : v;
      if (d.name === 'chart') {
        const { data: chart, rest } = extractData(d);
        if (chart) props.spec = JSON.stringify(chart);
        (d as ContainerDirective).children = rest as ContainerDirective['children'];
      }
      if (d.name === 'stats') {
        const children = (d.children ?? []) as RootContent[];
        const table = children.find((c): c is Table => c.type === 'table');
        if (table) props.spec = JSON.stringify(rawTable(table));
        (d as ContainerDirective).children = children.filter((c) => c !== table) as ContainerDirective['children'];
      }
      data.hName = `craft-${d.name}`;
      data.hProperties = props;
    });
  };
}

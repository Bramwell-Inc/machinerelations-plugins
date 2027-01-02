/** hast pass: GFM tables become DataTables, lone images become figures, headings get ids. */
import type { Root, Element, ElementContent, RootContent } from 'hast';
import { visit, SKIP } from 'unist-util-visit';
import { toString } from 'hast-util-to-string';
import { parseNumber } from './directives.js';

export interface RehypeCraftOptions { headingIds?: boolean; tables?: boolean; figures?: boolean }

const isElement = (n: RootContent | ElementContent | undefined, tag?: string): n is Element => !!n && n.type === 'element' && (!tag || n.tagName === tag);
const whitespace = (n: ElementContent) => n.type === 'text' && !n.value.trim();

export function slug(text: string): string {
  const dashed = text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-');
  let start = 0; let end = dashed.length;
  while (start < end && dashed[start] === '-') start += 1;
  while (end > start && dashed[end - 1] === '-') end -= 1;
  return dashed.slice(start, end).slice(0, 80);
}

export function decorateTable(table: Element): { numeric: boolean[]; cols: number } {
  const rows: Element[] = [];
  visit(table, 'element', (el) => { if (el.tagName === 'tr') rows.push(el); });
  const headRow = rows.find((r) => r.children.some((c) => isElement(c, 'th')));
  const headers = headRow ? headRow.children.filter((c): c is Element => isElement(c)).map((c) => toString(c).trim()) : [];
  const bodyRows = rows.filter((r) => r !== headRow);
  const cols = Math.max(headers.length, ...bodyRows.map((r) => r.children.filter((c) => isElement(c)).length));
  const numeric: boolean[] = [];
  for (let i = 0; i < cols; i += 1) {
    const cells = bodyRows.map((r) => r.children.filter((c): c is Element => isElement(c))[i]).filter(Boolean);
    const texts = cells.map((c) => toString(c).trim()).filter(Boolean);
    numeric[i] = texts.length > 0 && texts.every((t) => parseNumber(t) !== null);
  }
  const primary = numeric[0] ? -1 : 0;
  const metric = numeric.findIndex(Boolean);
  if (headRow) headRow.children.filter((c): c is Element => isElement(c)).forEach((th, i) => {
    if (numeric[i]) th.properties['data-num'] = '';
    th.properties['data-align'] = numeric[i] ? 'right' : 'left';
  });
  for (const r of bodyRows) {
    r.children.filter((c): c is Element => isElement(c)).forEach((td, i) => {
      if (headers[i]) td.properties['data-label'] = headers[i] as string;
      if (numeric[i]) td.properties['data-num'] = '';
      td.properties['data-align'] = numeric[i] ? 'right' : 'left';
      if (i === primary) { td.properties['data-lead'] = ''; td.properties['data-primary'] = ''; }
      if (i === metric) td.properties['data-metric'] = '';
      if (i !== primary && i !== metric) td.properties['data-meta'] = '';
    });
  }
  return { numeric, cols };
}

export function rehypeCraft(options: RehypeCraftOptions = {}) {
  const { headingIds = true, tables = true, figures = true } = options;
  return (tree: Root) => {
    const seen = new Map<string, number>();
    visit(tree, 'element', (node, index, parent) => {
      if (!parent || typeof index !== 'number') return;
      if (tables && node.tagName === 'table' && (parent as Element).tagName !== 'craft-tablewrap') {
        node.properties.className = ['craft-table'];
        const { cols } = decorateTable(node);
        const wrap: Element = { type: 'element', tagName: 'craft-tablewrap', properties: { cols: String(cols) }, children: [node] };
        (parent.children as ElementContent[])[index] = wrap;
        return SKIP;
      }
      if (figures && node.tagName === 'p') {
        const kids = node.children.filter((c) => !whitespace(c));
        if (kids.length === 1 && isElement(kids[0], 'img')) {
          const img = kids[0];
          const caption = typeof img.properties.title === 'string' ? img.properties.title : '';
          const fig: Element = {
            type: 'element', tagName: 'craft-figure',
            properties: { src: String(img.properties.src ?? ''), alt: String(img.properties.alt ?? ''), ...(img.properties.width ? { width: String(img.properties.width) } : {}), ...(img.properties.height ? { height: String(img.properties.height) } : {}), ...(caption ? {} : { unnumbered: 'true' }) },
            children: caption ? [{ type: 'element', tagName: 'p', properties: {}, children: [{ type: 'text', value: caption }] }] : [],
          };
          (parent.children as ElementContent[])[index] = fig;
          return SKIP;
        }
      }
      if (headingIds && /^h[2-4]$/.test(node.tagName) && !node.properties.id) {
        const base = slug(toString(node)) || 'section';
        const n = seen.get(base) ?? 0; seen.set(base, n + 1);
        node.properties.id = n ? `${base}-${n + 1}` : base;
      }
      return undefined;
    });
  };
}

/**
 * The Markdown twin of an article must read as prose to a machine, so the directives become the
 * plain Markdown they stand for. Every other byte of the source is untouched: only the directive
 * spans are replaced, by position.
 */
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkDirective from 'remark-directive';
import type { Root, RootContent } from 'mdast';
import type { ContainerDirective, LeafDirective } from 'mdast-util-directive';
import { visit, SKIP } from 'unist-util-visit';
import { DIRECTIVES, extractData, rawTable, type ChartData } from './directives.js';
import type { Table } from 'mdast';

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkDirective);

function slice(source: string, node: RootContent): string {
  const s = node.position?.start.offset; const e = node.position?.end.offset;
  return s != null && e != null ? source.slice(s, e) : '';
}
function body(source: string, nodes: RootContent[]): string {
  return nodes.map((n) => slice(source, n)).filter(Boolean).join('\n\n');
}
export function dataToMarkdown(data: ChartData): string {
  const head = `| ${data.columns.join(' | ')} |`;
  const rule = `| ${data.columns.map(() => '---').join(' | ')} |`;
  const rows = data.rows.map((r) => `| ${[r.href ? `[${r.label}](${r.href})` : r.label, ...r.values.map((v) => (v == null ? '' : String(v)))].join(' | ')} |`);
  return [head, rule, ...rows].join('\n');
}
function quote(text: string): string {
  return text.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
}

export function toPlainMarkdown(source: string): string {
  const tree = parser.parse(source) as Root;
  const edits: Array<{ start: number; end: number; text: string }> = [];
  visit(tree, (node) => {
    if (node.type === 'textDirective') return SKIP;
    if (node.type !== 'containerDirective' && node.type !== 'leafDirective') return;
    const d = node as ContainerDirective | LeafDirective;
    const start = d.position?.start.offset; const end = d.position?.end.offset;
    if (start == null || end == null) return SKIP;
    const a = d.attributes ?? {};
    let text: string;
    if (!DIRECTIVES.has(d.name)) {
      text = source.slice(start, end);
    } else if (d.name === 'callout') {
      const inner = body(source, (d.children ?? []) as RootContent[]);
      text = quote(a.title ? `**${a.title}**\n\n${inner}` : inner);
    } else if (d.name === 'pullquote') {
      const inner = body(source, (d.children ?? []) as RootContent[]);
      const by = [a.by, a.role].filter(Boolean).join(', ');
      text = quote(by ? `${inner}\n\n— ${by}` : inner);
    } else if (d.name === 'figure') {
      const caption = body(source, (d.children ?? []) as RootContent[]);
      text = [a.src ? `![${a.alt ?? ''}](${a.src})` : '', caption ? `*${caption}*` : ''].filter(Boolean).join('\n\n');
    } else if (d.name === 'stat') {
      text = `**${a.value ?? ''}** ${a.label ?? ''}${a.delta ? ` (${a.delta})` : ''}`.trim();
    } else if (d.name === 'stats') {
      const children = (d.children ?? []) as RootContent[];
      const table = children.find((c): c is Table => c.type === 'table');
      const cells = table ? rawTable(table) : [];
      const head = table ? table.children[0].children.map((c) => slice(source, c as unknown as RootContent).replace(/^\|?\s*|\s*\|?$/g, '')) : [];
      text = table ? [`| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...cells.map((r) => `| ${r.join(' | ')} |`)].join('\n') : body(source, children);
    } else {
      const { data, rest } = extractData(d);
      const caption = body(source, rest);
      text = [a.title ? `**${a.title}**` : '', data ? dataToMarkdown(data) : '', caption].filter(Boolean).join('\n\n');
    }
    edits.push({ start, end, text });
    return SKIP;
  });
  let out = source;
  for (const e of edits.sort((x, y) => y.start - x.start)) out = out.slice(0, e.start) + e.text + out.slice(e.end);
  return out;
}

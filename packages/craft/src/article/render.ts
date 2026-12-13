import type { ReactNode } from 'react';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkDirective from 'remark-directive';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import { toJsxRuntime, type Components } from 'hast-util-to-jsx-runtime';
import * as runtime from 'react/jsx-runtime';
import type { Root as HastRoot } from 'hast';
import { remarkCraftDirectives } from './directives.js';
import { rehypeCraft, type RehypeCraftOptions } from './rehype.js';
import { Callout, Figure, PullQuote, Stat, StatsBlock, TableWrap } from './components.js';
import { ChartBlock } from '../charts/ChartBlock.js';

export interface RenderOptions extends RehypeCraftOptions {
  /** Keep raw HTML written in the Markdown (default true: existing posts use it). */
  allowHtml?: boolean;
  /** Override or add element renderers, e.g. `{ a: SmartLink, img: NextImage }`. */
  components?: Partial<Components> & Record<string, unknown>;
}

export const craftComponents = {
  'craft-callout': Callout,
  'craft-pullquote': PullQuote,
  'craft-figure': Figure,
  'craft-chart': ChartBlock,
  'craft-stat': Stat,
  'craft-stats': StatsBlock,
  'craft-tablewrap': TableWrap,
} as unknown as Partial<Components>;

/** Markdown → hast, with craft directives, tables and figures resolved. Exported for twins and tests. */
export async function toHast(markdown: string, options: RenderOptions = {}): Promise<HastRoot> {
  const allowHtml = options.allowHtml ?? true;
  const processor = unified().use(remarkParse).use(remarkGfm).use(remarkDirective).use(remarkCraftDirectives).use(remarkRehype, { allowDangerousHtml: allowHtml });
  if (allowHtml) processor.use(rehypeRaw);
  processor.use(rehypeCraft, options);
  const mdast = processor.parse(markdown);
  return (await processor.run(mdast)) as HastRoot;
}

/** Markdown → React. Async: call it in a server component or at build time. Wrap the result in `<Article>`. */
export async function renderArticle(markdown: string, options: RenderOptions = {}): Promise<ReactNode> {
  const tree = await toHast(markdown, options);
  return toJsxRuntime(tree, {
    Fragment: runtime.Fragment,
    jsx: runtime.jsx as never,
    jsxs: runtime.jsxs as never,
    components: { ...craftComponents, ...(options.components as Partial<Components> | undefined) },
    ignoreInvalidStyle: true,
    passKeys: true,
  });
}

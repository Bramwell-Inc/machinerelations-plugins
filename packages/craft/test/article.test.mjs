import test from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { renderArticle, toPlainMarkdown, Article } from '../dist/article/index.js';

const md = `## Why it matters

Vendors re:invent the wheel at 10:30am; see https://example.com/a:b.

:::callout{kind="insight" title="What this means"}
Citation share is a *rate*, not a count.
:::

:::pullquote{by="Jaxon Parrott" role="Founder"}
Be the source the machine quotes.
:::

:::chart{type="bars" unit="%" title="Cited sources" ranked}
| Source | Rate |
| --- | --- |
| [reddit.com](/index/domains/reddit.com) | 6.20 |
| wikipedia.org | 4.1 |

Share of runs citing the domain.
:::

:::stats
| Value | Label | Delta |
| --- | --- | --- |
| 57 of 688 | funded startups cited by name | +3 |
| 6.20% | reddit.com citation rate | |
:::

:::figure{src="/x.png" alt="A chart"}
The **caption**.
:::

![Lone image](/y.png "Its title is the caption")

| Engine | Cited | Rate |
| --- | --- | --- |
| ChatGPT | 1,204 | 6.2% |
| Claude | 980 | 5.1% |

::unknown-thing

<aside class="kept">raw html stays</aside>
`;

test('markdown renders to React with every craft block and no text lost', async () => {
  const html = renderToStaticMarkup(createElement(Article, null, await renderArticle(md)));
  assert.match(html, /<h2 id="why-it-matters">/);
  assert.match(html, /re:invent the wheel at 10:30am/);
  assert.match(html, /https:\/\/example\.com\/a:b/);
  assert.match(html, /class="craft-callout" data-kind="insight" role="note"><span class="craft-callout__title craft-kicker">What this means<\/span><p>Citation share is a <em>rate<\/em>, not a count\.<\/p>/);
  assert.match(html, /craft-pullquote__by">Jaxon Parrott<em> · Founder<\/em>/);
  assert.match(html, /craft-bars__row[^>]*><span class="craft-bars__label"><span class="craft-bars__rank" aria-hidden="true">01<\/span><a href="\/index\/domains\/reddit\.com">reddit\.com<\/a>/);
  assert.match(html, /--w:66\.13%/);
  assert.match(html, /craft-bars__value">6\.2%</);
  assert.match(html, /craft-figcaption"><p>Share of runs citing the domain\.<\/p>/);
  assert.match(html, /craft-stat__value">57 of 688<\/span><span class="craft-stat__label">funded startups cited by name<\/span><span class="craft-stat__delta" data-dir="up">\+3/);
  assert.match(html, /<figure class="craft-figure"><img src="\/x\.png" alt="A chart" loading="lazy" decoding="async"\/><figcaption class="craft-figcaption"><p>The <strong>caption<\/strong>\.<\/p>/);
  assert.match(html, /<img src="\/y\.png" alt="Lone image"[^>]*\/><figcaption class="craft-figcaption"><p>Its title is the caption<\/p>/);
  assert.match(html, /<div class="craft-table-wrap" data-collapse="cards" data-cols="3"><table class="craft-table">/);
  assert.match(html, /<th data-num="" data-align="right">Cited<\/th>/);
  assert.match(html, /<td data-label="Engine" data-align="left" data-lead="" data-primary="">ChatGPT<\/td><td data-label="Cited" data-num="" data-align="right" data-metric="">1,204<\/td><td data-label="Rate" data-num="" data-align="right" data-meta="">6\.2%<\/td>/);
  assert.match(html, /<p>::unknown-thing<\/p>/);
  assert.match(html, /<aside class="kept">raw html stays<\/aside>/);
  assert.doesNotMatch(html, /:::/);
});

test('the Markdown twin keeps every non-directive byte and turns blocks into plain Markdown', () => {
  const plain = toPlainMarkdown(md);
  assert.doesNotMatch(plain, /:::/);
  assert.match(plain, /^## Why it matters\n\nVendors re:invent the wheel at 10:30am; see https:\/\/example\.com\/a:b\.\n/);
  assert.match(plain, /> \*\*What this means\*\*\n>\n> Citation share is a \*rate\*, not a count\./);
  assert.match(plain, /> Be the source the machine quotes\.\n>\n> — Jaxon Parrott, Founder/);
  assert.match(plain, /\*\*Cited sources\*\*\n\n\| Source \| Rate \|\n\| --- \| --- \|\n\| \[reddit\.com\]\(\/index\/domains\/reddit\.com\) \| 6\.2 \|\n\| wikipedia\.org \| 4\.1 \|\n\nShare of runs citing the domain\./);
  assert.match(plain, /!\[A chart\]\(\/x\.png\)\n\n\*The \*\*caption\*\*\.\*/);
  assert.match(plain, /\| 57 of 688 \| funded startups cited by name \| \+3 \|/);
  assert.match(plain, /::unknown-thing\n\n<aside class="kept">raw html stays<\/aside>/);
  assert.equal(toPlainMarkdown('plain **text** only\n'), 'plain **text** only\n');
});

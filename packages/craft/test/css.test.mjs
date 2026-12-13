import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const css = fs.readFileSync(new URL('../dist/craft.css', import.meta.url), 'utf8');
const tokens = fs.readFileSync(new URL('../dist/tokens.css', import.meta.url), 'utf8');

test('one stylesheet carries hooks, both schemes, phone collapse and reduced motion', () => {
  assert.match(css, /^\/\* @bramwell\/craft \d+\.\d+\.\d+ \*\//);
  for (const hook of ['--craft-bg', '--craft-surface', '--craft-fg', '--craft-fg-2', '--craft-fg-3', '--craft-line', '--craft-accent', '--craft-accent-ink', '--craft-pos', '--craft-neg', '--craft-font-display', '--craft-font-body', '--craft-font-mono']) assert.match(tokens, new RegExp(`${hook}:`));
  assert.match(css, /\[data-theme="dark"\],\n\.dark \{/);
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{\n  :root:where\(:not\(\[data-theme="light"\]\):not\(\.light\)\)/);
  assert.match(tokens, /^@layer craft-tokens \{/m);
  assert.doesNotMatch(tokens, /:root:not\(/);
  // Findings from the first adopters (a_0719, a_0722, a_0723): the fill is a block, card labels wrap, the heatmap scrolls.
  assert.match(css, /\.craft-bars__fill \{ display: block;/);
  assert.match(css, /td\[data-label\]::before \{\n    content: attr\(data-label\);\n    display: block;\n    white-space: normal;/);
  assert.match(css, /\.craft-heat \{ display: grid; max-width: 100%; overflow-x: auto;/);
  assert.match(css, /@media \(max-width: 639\.98px\) \{\n  \.craft-table-wrap\[data-collapse="cards"\]/);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.doesNotMatch(css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/, ''), /animation:/);
  // No hard-coded colour outside the token sheet: components read hooks only.
  const components = css.slice(css.indexOf('/* Article'));
  assert.doesNotMatch(components, /#[0-9a-f]{3,8}\b/i);
});

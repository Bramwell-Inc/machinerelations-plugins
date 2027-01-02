import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../dist/craft.css', import.meta.url), 'utf8');
const base = fs.readFileSync(new URL('../dist/base.css', import.meta.url), 'utf8');
const tokens = fs.readFileSync(new URL('../dist/tokens.css', import.meta.url), 'utf8');

test('headless stylesheets carry zero opinionated visual skinning', () => {
  assert.match(css, /^\/\* @bramwell\/craft \d+\.\d+\.\d+/);
  assert.match(tokens, /@layer craft-tokens \{/);
  assert.match(base, /@layer craft-base \{/);
  // Zero hardcoded color palettes, mono-uppercase kickers, or boxed theme toggles
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b/i);
  assert.doesNotMatch(css, /\.craft-kicker/);
  assert.doesNotMatch(css, /\.craft-theme\b/);
  assert.doesNotMatch(css, /text-transform:\s*uppercase/);
  // Structural safety stays intact
  assert.match(base, /\.craft-sr \{/);
  assert.match(base, /\.craft-bars__fill \{/);
  assert.match(base, /\.craft-heat \{/);
  assert.match(base, /@media \(max-width: 639\.98px\)/);
  assert.match(base, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(tokens, /--touch-min:\s*44px/);
  assert.match(tokens, /--craft-measure:\s*65ch/);
  assert.match(tokens, /--craft-space-4:/);
  assert.match(tokens, /--craft-text:\s*1rem/);
  assert.match(tokens, /--craft-text-table:\s*1rem/);
  assert.match(base, /\.craft-hero__deck \{[\s\S]*font-size:\s*var\(--craft-text\)/);
  assert.match(base, /grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.match(base, /@media \(max-width: 339\.98px\)/);
  assert.match(base, /font-variant-numeric:\s*tabular-nums/);
  assert.match(base, /min-height:\s*var\(--touch-min\)/);
  assert.match(base, /:not\(\[data-cols="3"\]\)/);
});

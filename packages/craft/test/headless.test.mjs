import test from 'node:test';
import assert from 'node:assert/strict';
import { filterRows, sortRows, paginateRows } from '../dist/headless/index.js';

const sample = [
  { name: 'Alpha', stage: 'Seed', amount: 12 },
  { name: 'Beta', stage: 'Series A', amount: 45 },
  { name: 'Gamma', stage: 'Seed', amount: 8 },
  { name: 'Delta', stage: 'Series B', amount: null },
];

test('headless data helpers filter, sort, and paginate deterministically', () => {
  const filtered = filterRows(sample, {
    query: 'a',
    getSearchText: (r) => r.name,
    facets: { stage: 'Seed' },
    matchesFacet: (r, k, v) => k === 'stage' && r.stage === v,
  });
  assert.deepEqual(filtered.map((r) => r.name), ['Alpha', 'Gamma']);

  const sorted = sortRows(sample, {
    key: 'amount',
    direction: 'desc',
    getValue: (r) => r.amount,
  });
  assert.deepEqual(sorted.map((r) => r.name), ['Beta', 'Alpha', 'Gamma', 'Delta']);

  const page = paginateRows(sorted, 99, 2);
  assert.equal(page.page, 2);
  assert.equal(page.totalPages, 2);
  assert.deepEqual(page.items.map((r) => r.name), ['Gamma', 'Delta']);
});

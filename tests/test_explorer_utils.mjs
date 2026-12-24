import test from 'node:test';
import assert from 'node:assert/strict';
import { toCsv } from '../site/explorer-utils.mjs';

test('CSV preserves commas, quotes, newlines and prevents formula injection', () => {
  const csv = toCsv([['=SUM(A1)', 'a,b', 'a"b', 'line\nbreak', '+cmd', '32.73', 4215]]);
  assert.ok(csv.startsWith('\ufeff'));
  assert.ok(csv.includes('"\'=SUM(A1)"'));
  assert.ok(csv.includes('"a,b"'));
  assert.ok(csv.includes('"a""b"'));
  assert.ok(csv.includes('"line\nbreak"'));
  assert.ok(csv.includes('"\'+cmd"'));
  assert.ok(csv.includes('"32.73","4215"'));
});

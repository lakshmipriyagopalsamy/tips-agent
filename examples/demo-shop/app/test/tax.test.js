import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeTax } from '../src/tax.js';

test('computes 8% tax rounded to the cent', () => {
  assert.equal(computeTax(1000), 80);
  assert.equal(computeTax(1006), 80); // 80.48 rounds down
  assert.equal(computeTax(1007), 81); // 80.56 rounds up
});

test('rejects negative or fractional amounts', () => {
  assert.throws(() => computeTax(-1), RangeError);
  assert.throws(() => computeTax(10.5), RangeError);
});

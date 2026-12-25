import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRecords, validate } from '../../src/records.mjs';

test('cart area flags exactly the rows the generator marked invalid', () => {
  const records = makeRecords('cart');
  const report = validate('cart', records);
  const expectedBad = records.filter((r) => !r.valid).length;
  assert.equal(report.bad, expectedBad);
  assert.equal(report.total, records.length);
  assert.ok(report.ok > 0);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { expandMatrix, planShards, planRoundRobin, spread, mergeShardResults, flakeCandidates, jobName } from '../src/matrix.mjs';

const items = [
  { file: 'test/areas/auth.test.mjs', durationMs: 420 },
  { file: 'test/areas/cart.test.mjs', durationMs: 260 },
  { file: 'test/areas/search.test.mjs', durationMs: 80 },
];

test('expandMatrix multiplies the axes', () => {
  assert.equal(expandMatrix({ os: ['a', 'b'], node: [18, 20, 22] }).length, 6);
});

test('expandMatrix returns jobs in a stable order', () => {
  const jobs = expandMatrix({ os: ['ubuntu', 'windows'], node: [20] });
  assert.deepEqual(jobs, [
    { os: 'ubuntu', node: 20 },
    { os: 'windows', node: 20 },
  ]);
});

test('expandMatrix drops excluded combinations', () => {
  const jobs = expandMatrix({
    os: ['ubuntu', 'windows'],
    node: [18, 20],
    exclude: [{ os: 'windows', node: 18 }],
  });
  assert.equal(jobs.length, 3);
  assert.equal(jobs.some((j) => j.os === 'windows' && j.node === 18), false);
});

test('jobName reads as a label a person can scan', () => {
  assert.equal(jobName({ os: 'ubuntu', node: 20, shard: 2 }), 'os=ubuntu node=20 shard=2');
});

test('planShards puts the longest file first', () => {
  const shards = planShards(items, 2);
  assert.equal(shards[0].files.includes('test/areas/auth.test.mjs'), true);
});

test('planShards gives every shard work when there are more files than shards', () => {
  const shards = planShards(items, 3);
  assert.equal(shards.every((s) => s.files.length > 0), true);
});

test('planShards keeps every file exactly once', () => {
  const shards = planShards(items, 2);
  const all = shards.flatMap((s) => s.files).sort();
  assert.deepEqual(all, items.map((i) => i.file).sort());
});

test('duration-weighted plan is at least as even as round-robin', () => {
  const weighted = spread(planShards(items, 2));
  const naive = spread(planRoundRobin(items, 2));
  assert.ok(weighted <= naive, `weighted ${weighted} should not be worse than naive ${naive}`);
});

test('spread of a perfectly balanced plan is 1', () => {
  assert.equal(spread([{ durationMs: 100 }, { durationMs: 100 }]), 1);
});

test('mergeShardResults sums the shards and fails if any shard failed', () => {
  const merged = mergeShardResults([
    { shard: 1, passed: 4, failed: 0, durationMs: 500, files: ['b.test.mjs'] },
    { shard: 2, passed: 3, failed: 1, durationMs: 400, files: ['a.test.mjs'] },
  ]);
  assert.equal(merged.passed, 7);
  assert.equal(merged.failed, 1);
  assert.equal(merged.ok, false);
  assert.deepEqual(merged.files, ['a.test.mjs', 'b.test.mjs']);
});

test('flakeCandidates finds the test that changed outcome across runs', () => {
  const runs = [
    { 'orders adds': 'pass', 'cart totals': 'fail' },
    { 'orders adds': 'pass', 'cart totals': 'pass' },
    { 'orders adds': 'pass', 'cart totals': 'pass' },
  ];
  assert.deepEqual(flakeCandidates(runs), ['cart totals']);
});

test('flakeCandidates returns nothing when every run agrees', () => {
  assert.deepEqual(flakeCandidates([{ a: 'pass' }, { a: 'pass' }]), []);
});

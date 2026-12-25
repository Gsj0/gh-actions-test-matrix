#!/usr/bin/env node
// Usage:
//   node scripts/matrix-cli.mjs measure                  # time each area file, write results/timings.json
//   node scripts/matrix-cli.mjs plan --shards 3          # print the shard plan, weighted vs round-robin
//   node scripts/matrix-cli.mjs run --shards 3 --shard 2 # run only the files that belong to shard 2
//   node scripts/matrix-cli.mjs merge                    # merge results/raw/*.json into one verdict
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { planShards, planRoundRobin, spread, mergeShardResults } from '../src/matrix.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const areaDir = path.join(root, 'test', 'areas');
const timingsFile = path.join(root, 'results', 'timings.json');

function args(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) { out[key] = next; i += 1; } else out[key] = true;
    } else out._.push(a);
  }
  return out;
}

function areaFiles() {
  return readdirSync(areaDir)
    .filter((f) => f.endsWith('.test.mjs'))
    .sort()
    .map((f) => `test/areas/${f}`);
}

function measure() {
  const rows = [];
  for (const file of areaFiles()) {
    const started = process.hrtime.bigint();
    execFileSync(process.execPath, ['--test', file], { cwd: root, stdio: 'pipe' });
    const ms = Number(process.hrtime.bigint() - started) / 1e6;
    rows.push({ file, durationMs: Math.round(ms) });
    console.log(`${file}\t${Math.round(ms)}ms`);
  }
  mkdirSync(path.dirname(timingsFile), { recursive: true });
  writeFileSync(timingsFile, JSON.stringify(rows, null, 2) + '\n');
  console.log(`\nwrote ${path.relative(root, timingsFile)}`);
  return rows;
}

function loadTimings() {
  if (!existsSync(timingsFile)) return measure();
  return JSON.parse(readFileSync(timingsFile, 'utf8'));
}

function table(shards, label) {
  const lines = [`### ${label}`, '', '| shard | files | duration |', '| --- | --- | --- |'];
  for (const s of shards) lines.push(`| ${s.shard} | ${s.files.join('<br>')} | ${s.durationMs} ms |`);
  lines.push('', `Spread (slowest / fastest): **${spread(shards).toFixed(2)}x**`, '');
  return lines.join('\n');
}

function plan(shardCount) {
  const items = loadTimings();
  const naive = planRoundRobin(items, shardCount);
  const weighted = planShards(items, shardCount);
  const md = [table(naive, 'Round-robin over file order'), table(weighted, 'Planned from measured durations')].join('\n');
  console.log(md);
  mkdirSync(path.join(root, 'results'), { recursive: true });
  writeFileSync(path.join(root, 'results', 'plan.md'), md + '\n');
}

function runShard(shardCount, shard) {
  const shards = planShards(loadTimings(), shardCount);
  const target = shards.find((s) => s.shard === Number(shard));
  if (!target) throw new Error(`no shard ${shard}`);
  const started = process.hrtime.bigint();
  let passed = 0;
  let failed = 0;
  for (const file of target.files) {
    try {
      execFileSync(process.execPath, ['--test', file], { cwd: root, stdio: 'pipe' });
      passed += 1;
    } catch {
      failed += 1;
    }
  }
  const durationMs = Math.round(Number(process.hrtime.bigint() - started) / 1e6);
  const result = { shard: Number(shard), passed, failed, durationMs, files: target.files };
  mkdirSync(path.join(root, 'results'), { recursive: true });
  writeFileSync(path.join(root, 'results', `shard-${shard}.json`), JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result));
  if (failed > 0) process.exitCode = 1;
}

function merge() {
  const dir = path.join(root, 'results', 'raw');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
  if (files.length === 0) throw new Error('no shard results to merge');
  const results = files.map((f) => JSON.parse(readFileSync(path.join(dir, f), 'utf8')));
  const merged = mergeShardResults(results);
  const lines = [
    '## Merged shard results',
    '',
    `Shards reported: ${merged.shards}`,
    `Files run: ${merged.files.length}`,
    `Passed: ${merged.passed}`,
    `Failed: ${merged.failed}`,
    '',
    merged.ok ? 'All shards passed.' : 'At least one shard failed, so this job fails too.',
    '',
  ];
  const md = lines.join('\n');
  writeFileSync(path.join(root, 'results', 'merged.md'), md);
  if (process.env.GITHUB_STEP_SUMMARY) {
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, md, { flag: 'a' });
  }
  console.log(md);
  if (!merged.ok) process.exitCode = 1;
}

const a = args(process.argv.slice(2));
const cmd = a._[0];
if (cmd === 'measure') measure();
else if (cmd === 'plan') plan(Number(a.shards ?? 3));
else if (cmd === 'run') runShard(Number(a.shards ?? 3), a.shard);
else if (cmd === 'merge') merge();
else {
  console.error('usage: matrix-cli.mjs measure | plan --shards N | run --shards N --shard K');
  process.exitCode = 2;
}

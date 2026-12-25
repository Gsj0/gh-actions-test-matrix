// Matrix helpers with no dependencies, so the same code runs in a CI job and in a shell.

export function expandMatrix(spec) {
  const axes = Object.keys(spec).filter((k) => Array.isArray(spec[k]));
  if (axes.length === 0) return [];
  let jobs = [{}];
  for (const axis of axes) {
    const next = [];
    for (const job of jobs) {
      for (const value of spec[axis]) next.push({ ...job, [axis]: value });
    }
    jobs = next;
  }
  const excludes = Array.isArray(spec.exclude) ? spec.exclude : [];
  return jobs.filter((job) => !excludes.some((ex) => Object.entries(ex).every(([k, v]) => job[k] === v)));
}

export function jobName(job) {
  return Object.keys(job)
    .map((k) => `${k}=${job[k]}`)
    .join(' ');
}

// Longest-processing-time-first: sort by measured duration, then give each file to the
// shard that is currently cheapest. Better than round-robin over file order because file
// order says nothing about how long a file takes.
export function planShards(items, shardCount) {
  if (!Number.isInteger(shardCount) || shardCount < 1) throw new Error('shardCount must be a positive integer');
  const shards = Array.from({ length: shardCount }, (_, i) => ({ shard: i + 1, files: [], durationMs: 0 }));
  const sorted = [...items].sort((a, b) => b.durationMs - a.durationMs || a.file.localeCompare(b.file));
  for (const item of sorted) {
    const target = shards.reduce((best, s) => (s.durationMs < best.durationMs ? s : best), shards[0]);
    target.files.push(item.file);
    target.durationMs += item.durationMs;
  }
  for (const s of shards) s.files.sort();
  return shards;
}

// The naive version the plan is compared against: keep the file order, deal files out.
export function planRoundRobin(items, shardCount) {
  const shards = Array.from({ length: shardCount }, (_, i) => ({ shard: i + 1, files: [], durationMs: 0 }));
  items.forEach((item, i) => {
    const s = shards[i % shardCount];
    s.files.push(item.file);
    s.durationMs += item.durationMs;
  });
  return shards;
}

export function spread(shards) {
  const totals = shards.map((s) => s.durationMs);
  const max = Math.max(...totals);
  const min = Math.min(...totals);
  if (min === 0) return max === 0 ? 1 : Infinity;
  return max / min;
}

export function mergeShardResults(results) {
  const merged = { shards: results.length, passed: 0, failed: 0, files: [], durationMs: 0 };
  for (const r of results) {
    merged.passed += r.passed ?? 0;
    merged.failed += r.failed ?? 0;
    merged.durationMs += r.durationMs ?? 0;
    for (const f of r.files ?? []) merged.files.push(f);
  }
  merged.files.sort();
  merged.ok = merged.failed === 0;
  return merged;
}

// A test that fails in one run and passes in another is a flake candidate, and the matrix
// is the cheapest place to catch it: the same code, different runner.
export function flakeCandidates(runs) {
  const seen = new Map();
  for (const run of runs) {
    for (const [name, outcome] of Object.entries(run)) {
      if (!seen.has(name)) seen.set(name, new Set());
      seen.get(name).add(outcome);
    }
  }
  return [...seen.entries()]
    .filter(([, outcomes]) => outcomes.has('pass') && outcomes.has('fail'))
    .map(([name]) => name)
    .sort();
}

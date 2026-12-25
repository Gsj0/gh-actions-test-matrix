# A GitHub Actions test matrix that plans its own shards, and what that was worth

Six test files, three shards. Planning the shards from measured durations instead of file order moved the spread between the slowest and fastest shard from 1.20x to 1.17x. That is not a typo and it is the most useful thing in this repo: 66 ms of every file's 85-186 ms was Node starting up, so the clever plan was polishing a rounding error.

## What this is

A small Node project (no dependencies) and a real GitHub Actions workflow around it:

- `src/matrix.mjs` - matrix expansion, shard planning, spread, merge, flake candidates.
- `test/matrix.test.mjs` - 12 `node:test` tests for those helpers.
- `test/areas/*.test.mjs` - six area files (auth, cart, checkout, inventory, notifications, search) that validate generated records, so they cost different amounts of time for a real reason.
- `scripts/matrix-cli.mjs` - `measure`, `plan`, `run --shard N`, `merge`.
- `.github/workflows/matrix.yml` - plan job, sharded matrix job, merge job that gates the run.

No external service is called. Every record is generated locally from a fixed seed, so the same run produces the same rows on every OS and every Node version, which is the only reason a matrix result is comparable across cells.

## The measurements

Per-file wall time on one machine, `node scripts/matrix-cli.mjs measure`:

| file | duration |
| --- | --- |
| test/areas/auth.test.mjs | 106 ms |
| test/areas/cart.test.mjs | 186 ms |
| test/areas/checkout.test.mjs | 167 ms |
| test/areas/inventory.test.mjs | 126 ms |
| test/areas/notifications.test.mjs | 92 ms |
| test/areas/search.test.mjs | 85 ms |

An empty test file through `node --test` costs 66 ms. That is the floor every file pays before it does any work, so of cart's 186 ms, 120 ms is work and 66 ms is the runner.

Three shards, round-robin over file order versus planned from the durations above:

| plan | slowest shard | fastest shard | spread |
| --- | --- | --- | --- |
| round-robin over file order | 278 ms | 232 ms | 1.20x |
| planned from measured durations | 271 ms | 232 ms | 1.17x |

With two shards the same comparison is 1.09x versus 1.02x. The lesson I did not expect: sharding helps in proportion to how much real work each file does, and with six small files the planner has almost nothing to fix. Fewer, bigger files would have cut the wall time more than any plan.

`results/plan.md` is the generated comparison, and `results/timings.json` is the input it was planned from.

## What the workflow does, and why each part is there

- `fail-fast: false` - a matrix exists to show every cell. With the default, the first red job cancels the rest and you learn one thing instead of twelve.
- `max-parallel: 6` - 12 jobs against a free runner pool; the cap keeps the queue honest and makes the timing numbers mean something.
- `exclude:` - Windows runs Node 20 only. The exclude list is the difference between "we test everything everywhere" and a bill for it.
- `needs: plan` then artifact download - every shard runs the exact plan the plan job produced. Without the artifact, each job would plan from its own measurements and shard 2 could mean two different sets of files on two different runners.
- `if: always()` on the merge job - it reports which shard failed instead of being skipped along with it.
- `merge` gates the run - the job reads `results/raw/*.json`, sums the shards and fails if any shard failed. A green matrix whose merge job never ran is not a green matrix.

## How to run it

```bash
npm test                                  # 12 tests for the matrix helpers
node scripts/matrix-cli.mjs measure       # time each area file, writes results/timings.json
node scripts/matrix-cli.mjs plan --shards 3
node scripts/matrix-cli.mjs run --shards 3 --shard 2
node scripts/matrix-cli.mjs merge         # merges results/raw/*.json
```

Local end-to-end on this machine: 12/12 helper tests pass, and the three shards ran 2 files each, 6 files total, 6 passed, 0 failed.

## What this does not do

- No dependencies, so there is no `npm ci` step and no lockfile to keep in sync. A project with dependencies needs `package-lock.json` committed before the first CI run or `npm ci` fails.
- The durations come from one machine. A plan built from them is a plan for a machine like it; Windows runners are slower and the plan job measures on Ubuntu.
- No flake detection in CI yet. `flakeCandidates()` is tested and ready for it, but nothing runs the same shard twice to feed it.
- Sharding by file only. A single file that takes longer than the whole budget is not fixed by any of this.

## Links

- Repository: https://github.com/Gsj0/gh-actions-test-matrix
- Tags: #QA #Testing #GitHubActions #CI
- Write-up: https://dev.to/usifz/six-test-files-three-shards-and-a-3-win-67e
- Bluesky: https://bsky.app/profile/usifz.bsky.social/post/3n5ig34ewcc2x
- X post: pending (X is quiet this week)

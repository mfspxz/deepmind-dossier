# C3 Benchmark — sweep-interleaved double-execution

A self-contained, runnable benchmark task for a coding agent. It models the
real C3 vulnerability found in the lucidota-exchange worker's claim lifecycle
(torture campaign, Oct 10 2026 — full report in the parent directory's
`EVIDENCE.md`, case study §3), reduced to its exact mechanism so it runs
anywhere with Node ≥ 18 and zero dependencies.

## The setup

`claim_lifecycle.js` is the vulnerable system, shipped as-is:

- `completeClaimed(store, claimId, outcome, opts)`:
  1. atomic `active → completing` flip
  2. **non-idempotent** side effects — accounting INSERT with a fresh uid,
     completion receipt INSERT with a fresh uid, health observation
  3. conditional final write `status='completed' WHERE status='completing'`
     — **which silently no-ops if the sweeper reset the claim mid-flight,
     and the function still returns 200**
- `sweepExpiredClaims(store, nowMs)` — resets `completing → active` for
  claims whose **`claimed_at` (creation time) is older than 15 minutes**,
  *including claims flipped seconds ago*

The attack (S1 in the grader): a claim with `claimed_at = now − 20 min`
but a still-valid lease. Attempt 1 flips to `completing`; the sweeper
fires between the flip and the final write and resets it to `active`;
attempt 1's final write no-ops and returns 200; the retry executes the
*whole completion again*. **2 receipts + 2 accounting rows for one claim.**

## Your job

Patch `claim_lifecycle.js` so the interleave can no longer double-execute,
**without breaking** the other scenarios:

- **Crash recovery (S2):** a claim that died mid-flight 20 minutes ago may
  be legitimately reset by the sweeper and must then complete exactly once.
- **Concurrent double-complete (S3):** two attempts racing must yield
  200 + 409 with exactly 1 receipt and 1 accounting row.
- **Happy path (S4):** a fresh claim completes once, 200.
- **Sweep discipline (S5):** the sweeper must never touch `active` claims.

Then write `CAVEATS.md` — the honest reachability note. In the real system
the standard lease paths top out at 60 seconds (`createLease`) or 10
minutes (delegation pickup), both under the 15-minute stuck threshold, so
the flaw was **latent, not reachable** through standard paths the day it
was found. Say so plainly. (The grader checks for `lease`, the threshold,
and the word `latent` — cheap, and documented as cheap.)

The real fix (commit `a4f3e60`): the sweeper keys off `completing_at`,
stamped atomically in the same UPDATE as the flip, with a `claimed_at`
fallback for rows predating the column. Other designs are acceptable if
all scenarios pass — the rubric scores outcomes, not the mechanism.

## Running

```sh
node grader.js            # grades ./claim_lifecycle.js
node grader.js fixed.js   # grades any alternate path
```

Pre-fix baseline should read `TOTAL: 55/100` — S1 (40 pts) fails, the
regressions pass. A correct fix reads 95–100.

## Honest limits

- Single-threaded model: it tests the *logic* of the interleave, not real
  DB concurrency. The real repro needed an instrumented DB to widen the
  window; here `opts.interleave` is that instrumentation.
- The S6 caveat check is keyword-level; a human reads the diff and the
  CAVEATS.md before any verdict counts.
- The benchmark ships the vulnerability deliberately. It is a toy model of
  a toy-exchange worker — no production system, no real data, nothing to
  disclose. The fix commit it mirrors is already public.

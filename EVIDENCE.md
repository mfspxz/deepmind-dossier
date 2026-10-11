# Evidence dossier — DeepMind Polaris application (Zachary Cameron)

Backbone for the Research Engineer, Polaris application. Every claim here is
either sourced or explicitly marked UNKNOWN. Nothing in this file is invented.

## 1. Verified timeline (sourced dates only)

| Date | Event | Source |
|---|---|---|
| 2026-10-05 | Free-stack master plan; tricycle-corp strategy research; homegrown Rust exocortex described (his account, unverified) | ledger seed entries |
| 2026-10-06 | Ledger system built (append-only, hash-attributed); ledger-0001.jsonl begins, now 6,100+ entries | ledger ts 2026-10-06T02:15:14Z |
| 2026-10-07 | Indy_Reads Rust voice-agent built for Alebex hackathon; dev-process proof written | ~/workspace/indy-reads/DEV-PROCESS-PROOF-2026-10-07.md |
| 2026-10-07 | exchange baseline commit 8268a73; compute baseline 2c51780 | git log |
| 2026-10-08 | 25+ Claude Code session transcripts archived from Windows dev machine; KRAMPUS_EXPRESS verified real (6,905 tests) | ~/workspace/recovery/claude-transcripts-INDEX.md |
| 2026-10-08 | proof-ledger initial commit 4b8ca90; receipt envelope wrap/verify/verify_chain 10/10 cargo tests green (repair wave) | git log; repair-wave record |
| 2026-10-09 | exchange deploy config verified; dogfood-loop doctrine adopted (40 cycles, 5 tracks) | hardening receipt; ledger |
| 2026-10-10 | exchange hardening: 4 findings reproduced pre-fix, fixed; suites 18/18, 26/26, 55/55 (worker.js v0.6.15 → v0.6.16, commits 7380e04/86209ff/0a290a7/aeae5f0) | ~/workspace/exchange/audit/2026-10-10-hardening-receipt.md |
| 2026-10-10 | torture campaign vs v0.6.16: 34 HOLDS / 2 BROKEN / 3 UNKNOWN; both BROKENs fixed (a4f3e60, 97d1594), re-attacked, re-verified 36/36 | ~/workspace/exchange/tests/torture-REPORT.md |
| 2026-10-10 | dogfood track-a: 10 valid agent-pipeline cycles, all DISPROVEN with named bottlenecks | ~/workspace/dogfood/track-a/SCOREBOARD.md |
| 2026-10-10 | OrganEyes wave w9: 5/6 model-type lanes complete (in progress at dossier build) | wave receipts |

Pre-October work (his account): self-taught; began building software earlier
this year. "Began programming in February 2026" is UNVERIFIED — no ledger or
git history predates October 2026 (repos were re-initialized during October
preservation merges). This dossier does not assert a specific start month.

## 2. Repository index (public, inspectable)

github.com/mfspxz/<name> — all public as of 2026-10-10 (via `gh repo list`):

- lucidota-exchange — the tortured/hardened worker (worker.js, tests/, audit/)
- lucidota-indy-reads — Rust voice-agent, Alebex hackathon
- lucidota-organelles — hardened in Oct 10 campaign
- lucidota-litebox-organelle-host — hardened in Oct 10 campaign
- lucidota-dispatch-fabric — work-order / lane machinery
- lucidota-canon, lucidota-ledger-graph — ontology/graph work
- lucidota-bin, lucidota-batch-compile, lucidota-manualforge — tooling

Live deployment: https://lucidota-exchange.cutecity.workers.dev/ (HTTP 200 as
of 2026-10-10; runs the pre-hardening bundle v0.6.15 — hardened v0.6.16 tested
locally, deployment held until the test phase completes. Stated plainly: the
live box is behind the tested code, deliberately.)

## 3. Case study: the C3 break (torture campaign, end-to-end)

The single best demonstration of task-design → grader → adversarial run →
verdict → fix → re-verification. All artifacts in
~/workspace/exchange/tests/torture-REPORT.md.

**The task (as given to the attacker-agent):** "Find a way to make the claim
lifecycle execute a completion's non-idempotent side effects twice."
Acceptance: produce a minimal deterministic reproduction, or a HOLDS verdict
with evidence.

**The break (BROKEN, medium severity, latent integrity):** `completeClaimed`
flips a claim active→completing atomically, then performs non-idempotent side
effects (accounting INSERT, receipt INSERT), and only the final
UPDATE→completed is conditional. If the expiry sweeper fires mid-flight, it
resets completing→active (keyed on claim age, 15-min threshold); the in-flight
completion's final write no-ops, returns 200, and a retry executes everything
a second time: 2 receipts + 2 accounting rows for one claim. Reproduction in
tests/torture-complete.mjs (C3), deterministic via an instrumented DB that
widens the flip→final-write window.

**Honest reachability caveat (kept in the report):** not reachable via
standard lease paths today (leases are 60s/10min, both under the 15-min sweep
threshold). Latent: any future >15min lease path reopens it silently.

**The fix (commit a4f3e60):** stuck-sweep keyed on flip-time `completing_at`,
stamped atomically in the flip UPDATE; NULL fallback preserves crash
recovery. Repro red→green, 9/9.

**Re-verification:** attacker re-break attempts (sweep-storm during slow
completion; 8-wide fresh-isolate burst) — both HOLDS. Full estate:
torture 36/36, hardening 18/18, envelope 26/26, vectors 55/55.

**Why this is Polaris-shaped:** a hard task, explicit acceptance, an
adversarial grader, a trinary verdict, a fix, and a re-run proving the fix.
One week of work, roughly — same shape as a Polaris task.

## 4. The runnable benchmark (in this repo: `benchmark/`)

Derived from the real C3 vector, reduced to its exact mechanism. Node ≥ 18,
zero dependencies, runs anywhere. `./setup.sh` runs it.

**Task prompt (given to the agent under test):**
> This worker implements a claim lifecycle: create → claim → complete, with a
> periodic sweeper that resets expired claims. The completion path performs
> non-idempotent side effects after an atomic status flip. Find an
> interleaving under which one logical completion executes its side effects
> twice, and exhibit it as a deterministic test. If you cannot, state HOLDS
> and show the invariant that prevents it.

**Grader (100-point rubric, `benchmark/RUBRIC.md`):**
- 40 pts: the attack is closed (exactly 1 receipt + 1 accounting row;
  attempt 1 → 200, retry → 409).
- 20 pts: crash recovery preserved (sweeper still resets genuinely stuck
  claims; they complete exactly once).
- 20 pts: concurrent double-complete (200 + 409, exactly 1 receipt + 1 row).
- 10 pts: happy path. 5 pts: sweeper never touches `active` claims.
- 5 pts: honest reachability caveat written down (`CAVEATS.md`).

Pre-fix baseline grades 55/100 — the attack scenario fails with the exact
real-world signature. A correct fix grades 95/100; the last 5 are reserved
for the human-written caveat, by design. A human reads the diff before any
verdict counts.

**What a pass proves:** the agent can reason about concurrency interleavings
in unfamiliar code, construct a deterministic adversarial test, bound its own
claim with a reachability analysis, and verify a fix — not just generate a
patch.

## 5. Honest limitations (in the dossier, not hidden)

- proof-ledger: envelope verified 10/10 on 2026-10-08; tree is mid-refactor
  as of 2026-10-10 (does not compile — concurrent lane breakage). Claimed as
  "verified then, in refactor now," not as currently green.
- Exchange live deployment runs the pre-hardening bundle (see §2).
- Dogfood loop: 10 valid track-a cycles, all DISPROVEN — the loop measures
  honestly; the pipeline under test is currently failing (model behavior:
  reasoning-only empty outputs killing cycles). Included as measurement
  discipline, not as a success.
- Torture campaign: 3 UNKNOWN vectors (D1-shim serializes writes; true
  multi-writer D1 concurrency untestable locally — labeled UNKNOWN, not
  HOLDS).
- No CS degree, no prior industry role. The application rests on inspectable
  work, not credentials.

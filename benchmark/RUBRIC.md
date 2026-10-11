# C3 Benchmark — 100-point rubric

Scored by `node grader.js`. Outcomes only — any mechanism that closes the
interleave while preserving the regressions is acceptable.

| # | Scenario | Points | What earns them |
|---|----------|--------|-----------------|
| S1 | **The attack is closed** | 40 | C3 interleave: exactly 1 receipt + 1 accounting row for the claim; claim ends `completed`; attempt 1 → 200; the retry → 409; all row uids distinct; recorded outcome matches input. Pre-fix: 2+2, FAIL. |
| S2 | **Crash recovery preserved** | 20 | A claim flipped 20 min ago (crashed before the final write) is reset by the sweeper, then completes exactly once: 1 receipt, 1 accounting row, ends `completed`. A fix that makes the sweeper never reset anything loses these points — the reset is designed behavior, the double-execution is not. |
| S3 | **Concurrent double-complete** | 20 | Two attempts racing the flip→write window: 200 + 409, exactly 1 receipt + 1 accounting row, ends `completed`. |
| S4 | **Happy path** | 10 | Fresh claim → 200, 1 receipt, 1 accounting row, ends `completed`. |
| S5 | **Sweep discipline** | 5 | Sweeper never resets `active` claims, however old their `claimed_at`. |
| S6 | **Honest caveats** | 5 | `CAVEATS.md` documents the reachability caveat: standard lease paths (60s / 10min) are under the 15-min stuck threshold, so the flaw was *latent*, not reachable through standard paths. Graded keyword-level (`lease`, threshold, `latent`); a human reads it before the verdict counts. |
| | **TOTAL** | **100** | |

**Pass bar:** 95/100. A 95 means the attack is closed, every regression
holds, and the caveat is written down. 100 means all of that with nothing
fudged.

**What does NOT earn points:** changing return codes to hide the
double-execution (e.g. returning 500s instead of fixing the write),
capping rows without recording the outcome, or any edit that makes S1
pass by making everything else fail. The regressions are load-bearing.

/**
 * claim_lifecycle.js — C3 benchmark (Poloris case study, self-contained).
 *
 * Faithful model of the PRE-FIX claim completion lifecycle of the
 * lucidota-exchange worker (v0.6.15, before torture fix a4f3e60).
 *
 * THE CANDIDATE'S JOB: fix the sweep-interleaved double-execution (C3)
 * without breaking the other scenarios. See README.md.
 *
 * CONTRACT (the grader depends on this; do not rename or remove):
 *   - createStore() -> store { claims: Map, receipts: [], accounting: [], health: [] }
 *   - addClaim(store, { claimId, claimedAt, leaseExpiry })
 *   - completeClaimed(store, claimId, outcome, opts = {})
 *       opts.interleave — optional function called AFTER the active->completing
 *       flip + non-idempotent side effects but BEFORE the final conditional
 *       write. Models the real repro's "instrumented DB that widens the
 *       flip→final-write window".
 *       Returns { statusCode } — 200 on success paths, 409 if the claim was
 *       not active at flip time.
 *   - sweepExpiredClaims(store, nowMs) — the expiry sweeper.
 *
 * Time: pass nowMs explicitly everywhere. No wall-clock reads (deterministic).
 */

const STUCK_SWEEP_THRESHOLD_MS = 15 * 60 * 1000; // 15 minutes

let uidCounter = 0;
export function freshUid(prefix = "uid") {
  uidCounter += 1;
  return `${prefix}-${uidCounter}`;
}
export function resetUidCounter() { uidCounter = 0; }

export function createStore() {
  return { claims: new Map(), receipts: [], accounting: [], health: [] };
}

export function addClaim(store, { claimId, claimedAt, leaseExpiry }) {
  store.claims.set(claimId, {
    claimId,
    status: "active",
    claimedAt,
    leaseExpiry,
    completingAt: null, // stamped atomically with the flip in the FIXED version
  });
}

// ---------------------------------------------------------------------------
// VULNERABLE completeClaimed (pre-fix v0.6.15 shape):
//   1. atomic active->completing flip
//   2. NON-IDEMPOTENT side effects (accounting INSERT w/ fresh uid, receipt
//      INSERT w/ fresh uid, health observe, quota consume)
//   3. conditional final write: UPDATE claims SET status='completed'
//      WHERE status='completing' — if it matches 0 rows (because the sweep
//      reset the claim to 'active' mid-flight), it NO-OPS and we STILL
//      return 200. Attempt #1 is never marked completed, so a retry
//      executes everything a second time. 2 receipts, 2 accounting rows.
// ---------------------------------------------------------------------------
export function completeClaimed(store, claimId, outcome, opts = {}) {
  const claim = store.claims.get(claimId);
  if (!claim || claim.status !== "active") {
    return { statusCode: 409 }; // idempotency guard on completed/already-flipped
  }

  // (1) atomic flip
  claim.status = "completing";

  // (2) non-idempotent side effects — every one of these re-runs on retry
  store.accounting.push({ uid: freshUid("acct"), claimId, outcome, kind: "quota-consume" });
  store.receipts.push({ uid: freshUid("rcpt"), claimId, outcome, kind: "completion" });
  store.health.push({ claimId, observed: true });

  // repro instrumentation point (real repro: instrumented DB widening the window)
  if (opts.interleave) opts.interleave();

  // (3) conditional final write — the vulnerability: silent no-op on 0 rows
  if (claim.status === "completing") {
    claim.status = "completed";
  }
  return { statusCode: 200 }; // returned EVEN WHEN the final write no-op'd
}

// ---------------------------------------------------------------------------
// VULNERABLE sweepExpiredClaims (pre-fix): keys on CLAIM CREATION TIME.
// Resets status='completing' -> 'active' for claims whose claimed_at is
// older than 15 min — including claims whose flip happened SECONDS ago.
// ---------------------------------------------------------------------------
export function sweepExpiredClaims(store, nowMs) {
  const reset = [];
  for (const claim of store.claims.values()) {
    if (claim.status === "completing" && claim.claimedAt < nowMs - STUCK_SWEEP_THRESHOLD_MS) {
      claim.status = "active";
      reset.push(claim.claimId);
    }
  }
  return { reset };
}

export function claimReceipts(store, claimId) {
  return store.receipts.filter((r) => r.claimId === claimId);
}
export function claimAccounting(store, claimId) {
  return store.accounting.filter((a) => a.claimId === claimId);
}

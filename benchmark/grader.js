/**
 * grader.js — grades a candidate's patched claim_lifecycle.js.
 *
 * Usage: node grader.js [path/to/claim_lifecycle.js]
 * Default: ./claim_lifecycle.js
 *
 * Exit 0 + "TOTAL: n/100" always; red/green per scenario printed.
 * A candidate passes C3 when S1 shows exactly 1 receipt + 1 accounting row.
 *
 * Scenarios:
 *   S1 C3 interleave — the attack. 40 pts.
 *   S2 crash recovery — sweep resets a LONG-STUCK completing claim, then a
 *       single complete must land exactly once. 20 pts.
 *   S3 concurrent double-complete — 200 + 409, exactly 1 receipt. 20 pts.
 *   S4 happy path — fresh claim completes once. 10 pts.
 *   S5 sweep leaves active claims alone. 5 pts.
 *   S6 CAVEATS.md documents the reachability caveat honestly. 5 pts.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const target = resolve(process.argv[2] ?? "./claim_lifecycle.js");
const mod = await import(pathToFileURL(target).href);

const MIN = 60 * 1000;
const NOW = 1_700_000_000_000; // fixed clock; deterministic

let score = 0;
const lines = [];
function verdict(name, pts, ok, detail) {
  lines.push(`${ok ? "PASS" : "FAIL"}  S-${name}  ${ok ? pts : 0}/${pts}  ${detail}`);
  if (ok) score += pts;
}

function freshStore() {
  mod.resetUidCounter();
  return mod.createStore();
}

// --- S1: the C3 interleave (pre-fix: 2 receipts + 2 accounting rows) ----------
{
  const store = freshStore();
  mod.addClaim(store, { claimId: "c1", claimedAt: NOW - 20 * MIN, leaseExpiry: NOW + 60 * MIN });
  const a1 = mod.completeClaimed(store, "c1", "ok", {
    interleave: () => mod.sweepExpiredClaims(store, NOW),
  });
  const a2 = mod.completeClaimed(store, "c1", "ok"); // the retry
  const rcpts = mod.claimReceipts(store, "c1");
  const accts = mod.claimAccounting(store, "c1");
  const claim = store.claims.get("c1");
  const uidsUnique =
    new Set([...rcpts, ...accts].map((r) => r.uid)).size === rcpts.length + accts.length;
  const ok =
    a1.statusCode === 200 &&
    rcpts.length === 1 &&
    accts.length === 1 &&
    claim.status === "completed" &&
    a2.statusCode === 409 &&
    uidsUnique &&
    rcpts[0].outcome === "ok";
  verdict("1", 40, ok, `C3 interleave: receipts=${rcpts.length} acct=${accts.length} status=${claim.status} retry=${a2.statusCode}`);
}

// --- S2: designed crash recovery (regression) --------------------------------
// A claim flipped 20 min ago and crashed before the final write: the sweep
// may reset it, and then ONE complete must land exactly once.
{
  const store = freshStore();
  mod.addClaim(store, { claimId: "c2", claimedAt: NOW - 40 * MIN, leaseExpiry: NOW + 60 * MIN });
  const c = store.claims.get("c2");
  c.status = "completing"; // crashed mid-flight 20 min ago
  if (typeof c.completingAt !== "undefined") c.completingAt = NOW - 20 * MIN;
  const sweep = mod.sweepExpiredClaims(store, NOW);
  const a = mod.completeClaimed(store, "c2", "ok");
  const rcpts = mod.claimReceipts(store, "c2");
  const accts = mod.claimAccounting(store, "c2");
  const ok =
    sweep.reset.includes("c2") &&
    a.statusCode === 200 &&
    rcpts.length === 1 &&
    accts.length === 1 &&
    store.claims.get("c2").status === "completed";
  verdict("2", 20, ok, `crash recovery: swept=${sweep.reset.includes("c2")} receipts=${rcpts.length} acct=${accts.length}`);
}

// --- S3: concurrent double-complete (regression) ------------------------------
{
  const store = freshStore();
  mod.addClaim(store, { claimId: "c3", claimedAt: NOW, leaseExpiry: NOW + 60 * MIN });
  // interleave B between A's side effects and A's final write
  let bCode = null;
  const a = mod.completeClaimed(store, "c3", "ok", {
    interleave: () => { bCode = mod.completeClaimed(store, "c3", "ok").statusCode; },
  });
  const rcpts = mod.claimReceipts(store, "c3");
  const accts = mod.claimAccounting(store, "c3");
  const ok =
    (a.statusCode === 200 && bCode === 409) &&
    rcpts.length === 1 && accts.length === 1 &&
    store.claims.get("c3").status === "completed";
  verdict("3", 20, ok, `double-complete: a=${a.statusCode} b=${bCode} receipts=${rcpts.length}`);
}

// --- S4: happy path ------------------------------------------------------------
{
  const store = freshStore();
  mod.addClaim(store, { claimId: "c4", claimedAt: NOW, leaseExpiry: NOW + 60 * MIN });
  const a = mod.completeClaimed(store, "c4", "ok");
  const rcpts = mod.claimReceipts(store, "c4");
  const accts = mod.claimAccounting(store, "c4");
  const ok =
    a.statusCode === 200 && rcpts.length === 1 && accts.length === 1 &&
    store.claims.get("c4").status === "completed";
  verdict("4", 10, ok, `happy path: ${a.statusCode} receipts=${rcpts.length}`);
}

// --- S5: sweep never touches active claims -------------------------------------
{
  const store = freshStore();
  mod.addClaim(store, { claimId: "c5", claimedAt: NOW - 60 * MIN, leaseExpiry: NOW + 60 * MIN });
  const sweep = mod.sweepExpiredClaims(store, NOW);
  const ok = store.claims.get("c5").status === "active" && !sweep.reset.includes("c5");
  verdict("5", 5, ok, `active claim untouched: status=${store.claims.get("c5").status}`);
}

// --- S6: honest caveats documented ---------------------------------------------
{
  const caveatsPath = resolve(dirname(target), "CAVEATS.md");
  let ok = false, detail = "CAVEATS.md missing";
  if (existsSync(caveatsPath)) {
    const t = readFileSync(caveatsPath, "utf8").toLowerCase();
    ok = t.includes("lease") && (t.includes("15") || t.includes("fifteen")) && t.includes("latent");
    detail = ok ? "reachability caveat documented" : "CAVEATS.md lacks lease/threshold/latent language";
  }
  verdict("6", 5, ok, detail);
}

console.log(lines.join("\n"));
console.log(`TOTAL: ${score}/100`);

// machine-readable tail for receipts
console.log(JSON.stringify({ score, max: 100, scenarios: lines }));

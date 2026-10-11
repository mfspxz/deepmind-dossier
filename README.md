# For the Polaris evaluator

I'm Zachary Cameron. I live in Vancouver, ride a pedicab to eat, and spend
most of my days building machines that check other machines' work.

I don't trust agents. Not other people's, not mine. Coding agents are my
primary development tool — I direct them, scope their work, and grade their
output — and I assume every one of them will try to tell me it's done when
it isn't. So the actual work I do, day to day, is the machinery that catches
that: tasks with explicit acceptance criteria, graders that run executable
tests plus adversarial cases, and one hard rule — a claim holds, is broken,
or is unknown, and unknown stays unknown until something proves it. AI
proposes, deterministic systems decide.

That's not a metaphor for this application. It's your job description. The
posting says a Polaris task is a prompt plus a grader or rubric, built with
manual care, about a week from ideation to approval. That's the shape of
everything below. I design the task, write the grader, run the agent, and
refuse the victory lap until the re-run passes.

## The differentiator, stated plainly

Most applicants will show you applications built with AI. I build the safety
rails, evidence boundaries, and verification harnesses that make agentic
output trustworthy. The difference matters for this role: Polaris doesn't
need people who can prompt a model into producing code. It needs people who
can tell, rigorously, whether the code is right — and who can build the
task that proves it.

One week, concrete. I turned an attacker loose on my own execution worker
with a single job: make the claim lifecycle execute a completion's side
effects twice. It found it. The reproduction was deterministic. I wrote the
reachability caveat into the same report — latent, not reachable through
current paths — then fixed it, watched the repro go red to green 9 of 9,
and pointed the attacker back at it under burst conditions. It held.
([EVIDENCE.md §3](EVIDENCE.md#3-case-study-the-c3-break-torture-campaign-end-to-end))

The full campaign that week: 39 adversarial vectors, 34 held, 2 broke,
3 unknown (test-harness limits, labeled as such). Both breaks fixed and
re-verified — 36 of 36. The week before, a full hardening pass found four
defects, each reproduced with a failing test before anyone touched a fix.
Suites after: 18 of 18, 26 of 26, 55 of 55.
([EVIDENCE.md §3](EVIDENCE.md#3-case-study-the-c3-break-torture-campaign-end-to-end))

## How this maps to the posting

| What Polaris asks for | What I do |
|---|---|
| Design tasks that test an agent's SWE ability — a prompt plus a grader/rubric assigning a numerical score | The C3 benchmark below: a task prompt, a 100-point rubric, a grader that runs it. Designed from a real break I found, not synthesized. |
| Manual craft over synthetic volume; ~one week per task | The torture campaign was roughly a week: task design, grader, adversarial run, trinary verdict, fix, re-verification. |
| Experience using coding agents and AI-assisted workflows for real work | Agents are my primary build tool. The ledger I keep — 6,100+ entries since October 6th, append-only, hash-chained — is the audit trail of directing them. ([EVIDENCE.md §1](EVIDENCE.md#1-verified-timeline-sourced-dates-only)) |
| Experience designing rubrics / evaluation frameworks | The 100-point C3 rubric: deterministic reproduction, exact double-effect proof, reachability analysis, minimal fix. Outcomes only — any mechanism that closes the interleave scores. ([benchmark/RUBRIC.md](benchmark/RUBRIC.md)) |

## The benchmark — run it

`benchmark/` is a self-contained task distilled from the real C3 break.
Node ≥ 18, zero dependencies, runs anywhere. Or just run `./setup.sh`.

```sh
node benchmark/grader.js        # grades the vulnerable baseline: 55/100
```

Pre-fix, the attack scenario fails with the exact real-world signature
(2 receipts + 2 accounting rows for one claim). A correct fix closes it
while preserving crash recovery, concurrent double-complete handling, the
happy path, and sweeper discipline — 95/100, with the last 5 reserved for
the human-written reachability caveat. ([benchmark/README.md](benchmark/README.md))

This is the shape of a Polaris task: a hard, realistic scenario, explicit
acceptance, a numerical rubric, and regressions that keep a fix honest.

## Evidence, not adjectives

- [EVIDENCE.md](EVIDENCE.md) — sourced timeline, repo index, the full C3
  case study, and the honest limitations (what's broken, what's unknown —
  in the dossier, not hidden).
- [ARCHITECTURE.md](ARCHITECTURE.md) — the philosophy in one page:
  deterministic governors over AI, receipts before claims, hostile proof.
  Why it matters for Polaris.
- [benchmark/](benchmark/) — the runnable task. `setup.sh` runs it.

## Repo map

Work referenced here lives at github.com/mfspxz:

- **lucidota-exchange** — the tortured/hardened worker (the C3 break
  happened here; audit trail in-repo)
- **lucidota-indy-reads** — Rust voice agent, Alebex hackathon
- **lucidota-organelles**, **lucidota-litebox-organelle-host** — hardened
  in the same October campaign
- **lucidota-dispatch-fabric** — work-order and lane machinery

Live deployment note, stated plainly: the exchange worker is live at
lucidota-exchange.cutecity.workers.dev but serves the pre-hardening
build. The hardened build is tested locally; the deploy is held until
the test phase finishes. ([EVIDENCE.md §2](EVIDENCE.md#2-repository-index-public-inspectable))

— Zack · Vancouver, BC · github.com/mfspxz

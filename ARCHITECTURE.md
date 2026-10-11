# Architecture: deterministic governors over AI

One page on how I think about building with agents, and why it matters for
Polaris.

## The bet

AI proposes, deterministic systems decide. A coding agent is a brilliant,
unreliable employee: it will do the work and then tell you it's done when it
isn't. You don't fix that by prompting harder. You fix it by building the
machinery around it — explicit tasks, executable graders, adversarial
re-runs — so that "done" is a measured property, not a vibe.

## The rules I actually follow

**Receipts before claims.** Every action and decision I take goes into an
append-only, hash-chained ledger (6,100+ entries since October 6th). A claim
without a receipt is a rumor. This isn't process theater — it's the only way
I've found to run dozens of agent lanes in parallel without losing track of
what was actually proven.

**Trinary, never binary.** Holds, broken, unknown. Unknown is a valid verdict
and it stays unknown until something proves otherwise. The torture campaign
came back 34 holds, 2 broken, 3 unknown — the unknowns were test-harness
limits, labeled as such, not rounded up to holds. An eval that can't say
"unknown" will lie to you on exactly the cases that matter.

**Hostile proof.** If I claim a fix works, an attacker tries to break it
again. The C3 fix survived a sweep-storm during slow completion and an
eight-way isolate burst before I called it done. A green test suite is a
necessary condition, not a sufficient one.

**95/5.** Workflows are 95% deterministic machinery, 5% AI judgment at
narrowly scoped decision points. The asymmetry is the point: deterministic
systems are cheap, auditable, and don't hallucinate. AI goes exactly where
judgment is needed and nowhere else.

**Fail fast, correct faster.** Ten dogfood cycles through my own agent
pipeline this week, all ten disproven with the bottleneck named. A disproven
is data. The loop exists to find the break, not to confirm the design.

## Why this matters for Polaris

A Polaris task is a prompt plus a grader. The hard part of that job isn't
writing the prompt — it's building a grader that can't be gamed, regressions
that keep a fix honest, and a verdict you can defend. That's the machinery
above, applied to someone else's model instead of my own agents.

The failure mode Polaris guards against is an eval that says "pass" when it
shouldn't. Everything I build is aimed at the same failure mode from the
other side: an agent that says "done" when it isn't. Same shape, same
discipline, same week-long loop of task → grader → run → verdict → fix →
re-run.

My edge was never the timeline. It's that the Polaris job description reads
like my diary. That's the part nobody else applying can say.

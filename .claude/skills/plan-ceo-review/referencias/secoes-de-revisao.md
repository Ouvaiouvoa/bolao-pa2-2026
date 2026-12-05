<!-- Trecho copiado de garrytan/gstack (MIT), plan-ceo-review/sections/review-sections.md, linhas 827-1042 (as 11 secoes). Texto original em ingles; ajustes deste repo marcados com [squad]. -->
### Section 1: Architecture Review
Publish **Current scope** in chat before the architecture analysis:
- Retain 0E's selected mode, rationale and preference attribution.
- Show each governing row's ID, disposition and answer reference, including scope
  decisions after 0E. Keep earlier answers as history.
- Distinguish accepted, deferred, rejected and pending work.

This is a scope update, not another mode handoff; do not ask or log the mode again.
Then say `Section 1: Architecture Review`.

Evaluate and diagram:
* System design and component boundaries. Draw the dependency graph.
* Data flow — all four paths. For every new data flow, ASCII diagram the:
    * Happy path (data flows correctly)
    * Nil path (input is nil/missing — what happens?)
    * Empty path (input is present but empty/zero-length — what happens?)
    * Error path (upstream call fails — what happens?)
* State machines. ASCII diagram for every new stateful object. Include impossible/invalid transitions and what prevents them.
* Coupling concerns. What new coupling exists, and is it justified? Draw before/after dependencies.
* Scaling characteristics. What breaks first under 10x and 100x load?
* Single points of failure. Map them.
* Security architecture. Auth boundaries, data access patterns, API surfaces. For each new endpoint or data mutation: who can call it, what do they get, what can they change?
* Production failure scenarios. For each integration point, describe one realistic failure and whether the plan handles it.
* Rollback posture. If this ships broken, name the rollback path and time.
* Value test for artifacts about the work. When the plan adds a status report, audit matrix, certificate, meta-report or conformance check that nothing consumes, ask: who uses it, what decision or delivered behavior changes because it exists, why this is the smallest useful version, and when it retires. An explicit user request answers the first two and is recorded as provenance; the last two are still answered. A credible, explicitly identified preventive risk is a valid answer; prior occurrence is not required. Manufacturing a code consumer to pass the question is the pathology, not an answer. Carve-out: product observability (dashboards, alerts, runbooks for the shipped system) is launch scope under Prime Directive 5 and never a process artifact; user-facing docs and agent-consumed instructions are product. The question applies to artifacts about the work, not about the system.

**EXPANSION and SELECTIVE EXPANSION additions:**
* What would make this architecture elegant and obvious to a new engineer?
* What infrastructure makes this a platform for later features?

**SELECTIVE EXPANSION:** If any accepted cherry-picks from Step 0G affect the architecture, evaluate their architectural fit here. Flag any that create coupling concerns or don't integrate cleanly — this is a chance to revisit the decision with new information.

Required ASCII diagram: full system architecture showing new components and their relationships to existing ones.
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 2: Error & Rescue Map
This is the section that catches silent failures.
For strategy-only depth, map each retained capability, integration or data
boundary that can fail. For implementation-ready depth, map every new method,
service or codepath that can fail. Use the same table shape for both:
```
  METHOD/CODEPATH          | WHAT CAN GO WRONG           | EXCEPTION CLASS
  -------------------------|-----------------------------|-----------------
  ExampleService#call      | API timeout                 | TimeoutError
                           | API returns 429             | RateLimitError
                           | malformed JSON             | JSONParseError
  -------------------------|-----------------------------|-----------------

  EXCEPTION CLASS              | RESCUED?  | RESCUE ACTION          | USER SEES
  -----------------------------|-----------|------------------------|------------------
  TimeoutError                 | Y         | Retry 2x, then raise   | Temporary outage
  RateLimitError               | Y         | Backoff + retry         | Transparent
  JSONParseError               | N ← GAP   | —                      | 500 error ← BAD
```
Rules for this section:
* Catch-all error handling (`rescue StandardError`, `catch (Exception e)`, `except Exception`) is a smell. Name the specific exceptions.
* Generic-only logging is insufficient. Log what was attempted, with what args and for what user/request.
* Every rescued error must retry with backoff, degrade gracefully with a user-visible message, or re-raise with added context. "Swallow and continue" is almost never acceptable.
* For each GAP (unrescued error that should be rescued): specify the rescue action and what the user should see.
* For LLM/AI calls: handle malformed, empty, hallucinated-invalid JSON and refusals as distinct failure modes.
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 3: Security & Threat Model
Concrete harms only (e.g. public exposure, unauthorized sends, secret leaks, authz/injection/DoS, data loss/destructive actions, account risks) — no vague/"policy not yet confirmed" holds; authorized analysis of own/internal records on already-configured AI model endpoints is not public exposure (still flag opt-outs or product code sending end-user data to unauthorized third parties).
Evaluate:
* Attack surface (endpoints, params, files, jobs) and input validation (nil, empty, wrong type, oversized, unicode, HTML/script).
* Authorization (user/role scoping, IDOR) and secrets/credentials (env vars only, rotatable).
* Dependencies, data classification (PII, payment, credentials), injection (SQL, command, template, LLM prompt), and audit logging.

For each finding: threat, likelihood (High/Med/Low), impact (High/Med/Low), and whether the plan mitigates it.
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 4: Data Flow & Interaction Edge Cases
Trace data and user interactions adversarially.

**Data Flow Tracing:** For every new data flow, produce an ASCII diagram showing:
`INPUT -> VALIDATION -> TRANSFORM -> PERSIST -> OUTPUT`, with shadow paths for
nil/empty/wrong type, invalid/too long, exception/timeout/OOM, conflict/dup/lock,
stale/partial/encoding.
For each node: what happens on each shadow path? Is it tested?

**Async ordering:** For flows sharing mutable state:
1. **Define the boundary.** State the invariant and its exact caller/time boundary. Draw a combined ASCII schedule with one column per operation and one for shared state.
2. **Exercise both orders.** For each pair of overlapping awaits that can affect that invariant, show both completion orders. At each relevant `await`, callback or job handoff: pause, let a competing operation complete, resume, then start a fresh consumer. Exclude an order only by naming the mechanism that prevents it.
3. **Compare the result.** Show the observed result against the invariant. The invariant is a requirement, not proof that the implementation meets it. If safe, name the mechanism that prevents the violating schedule. Separate diagrams, one favorable schedule, single-thread execution and atomic calls do not prove ordering across awaits. An accepted exception needs its exact contract clause; bounded damage is insufficient.
4. **Specify regression proof.** Test the relevant completion orders with controlled pause/release points. Compare relevant pairs; exhaustive permutations are unnecessary.

**Interaction Edge Cases:** For every new user-visible interaction, evaluate:
`INTERACTION | EDGE CASE | HANDLED? | HOW?`. Include Double-click/stale submit,
navigate away/timeout/retry, zero/large/changing list, and failed/duplicate/backlogged jobs.
Flag any unhandled edge case as a gap. For each gap, specify the fix.
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 5: Code Quality Review
Evaluate:
* Code organization and module structure. Does new code fit existing patterns?
* Duplicated behavior. If the same logic exists elsewhere, flag it with the file and line; similar-looking code alone is not a reason to extract.
* Naming quality. Are new classes, methods, and variables named for what they do, not how they do it?
* Error handling patterns. (Cross-reference with Section 2 — this section reviews the patterns; Section 2 maps the specifics.)
* Missing edge cases: nil, empty, 429/timeouts and boundary values.
* Over-engineering: abstractions for problems that do not exist yet.
* Under-engineering: happy-path fragility or missing defensive checks.
* Cyclomatic complexity. Flag any new method that branches more than 5 times. Propose a refactor.
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 6: Test Review
Carry requested or approved coverage forward, including directly determined tests, without re-asking. For an unresolved test-method choice or additional verification scope/depth, name the distinct regression existing tests miss and resolve that choice through 0D before prescribing it. An approved runtime contract alone does not choose extra verification scope.

Make a complete diagram of every new thing this plan introduces:
new UX flows, data flows, codepaths, background jobs/async work,
integrations/external calls, and error/rescue paths (cross-reference Section 2).
For each item in the diagram:
* What type of test covers it? (Unit / Integration / System / E2E)
* Does a test for it exist in the plan? If not, draft its header within requested or approved coverage; keep new verification proposals pending until their decision.
* What is the happy path test?
* What is the failure path test? (Be specific — which failure?)
* What is the edge case test? (nil, empty, boundary values, concurrent access)

For each behavior, complete this assertion check:
1. **Map the requirement.** Name its observable assertion, a wrong result it rejects, and its `no_claim`: one sentence on what a green result does not prove and which fixtures or mocks stand in for what (`no_claim=provider acceptance (mocked provider; unit only)`, or `no_claim=none beyond protects` when nothing is left unproven; never reflexive filler). Author it yourself; never ask the user for it, and never let it waive a required live check or an unresolved test-method decision. Map the requirement to the user's exact requirement or individually approved remedy. A stated outcome plus its retained caller contract can determine the assertion, even without assertion syntax. Translate semantic counts, conditions and quantifiers exactly; never weaken an exact count to a lower bound.
2. **Reuse settled proof.** Selecting an existing probe or spelling out a determined check is implementation work, not another approval. Reuse these requirements without asking again. Verify the caller's path; helper coverage alone does not prove it. Honor previously accepted risks and equivalent caller coverage.
3. **Resolve actual gaps.** Explain what the existing requirement or approved remedy fails to cover before calling a check missing. Ask individually only for an unresolved behavioral choice, new outcome, or independent uncovered failure mode. Vague success labels do not settle values; scope/approach approval does not resolve an individual assertion gap. Never silently add, defer or waive a missing behavioral assertion. Keep required behaviors mandatory unless the user explicitly approves changing them.

Test ambition check (all modes): For each new feature, answer:
* What's the test that would make you confident shipping at 2am on a Friday?
* What's the test a hostile QA engineer would write to break this?
* What's the chaos test?

Test pyramid check: Many unit, fewer integration, few E2E? Or inverted?
Flakiness risk: Flag any test depending on time, randomness, external services, or ordering.
Load/stress test requirements: For any new codepath called frequently or processing significant data.

For LLM/prompt changes: Check CLAUDE.md for the "Prompt/LLM changes" file patterns. If this plan touches ANY of those patterns, state which eval suites must be run, which cases should be added, and what baselines to compare against.
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 7: Performance Review
Evaluate:
* N+1 queries. For ORM-backed data access, especially association traversal: does the plan preload/batch instead of querying in a loop?
* Memory usage. For every new data structure: what's the maximum size in production?
* Database indexes. For every new query: is there an index?
* Caching opportunities. For every expensive computation or external call: should it be cached?
* Background job sizing. For every new job: worst-case payload, runtime, retry behavior?
* Slow paths. Top 3 slowest new codepaths and estimated p99 latency.
* Connection pool pressure. New DB connections, Redis connections, HTTP connections?
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 8: Observability & Debuggability Review
New systems break. This section ensures you can see why.
Evaluate:
* Logging. For every new codepath: structured log lines at entry, exit, and each significant branch?
* Metrics. For every new feature: what metric tells you it's working? What tells you it's broken?
* Tracing. For new cross-service or cross-job flows: trace IDs propagated?
* Alerting. What new alerts should exist?
* Dashboards. What new dashboard panels do you want on day 1?
* Debuggability. If a bug is reported 3 weeks post-ship, can you reconstruct what happened from logs alone?
* Admin tooling. New operational tasks that need admin UI or rake tasks?
* Runbooks. For each new failure mode: what's the operational response?

**EXPANSION and SELECTIVE EXPANSION addition:**
* What observability would make this feature a joy to operate? (For SELECTIVE EXPANSION, include observability for any accepted cherry-picks.)
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 9: Deployment & Rollout Review
Evaluate:
* Migration safety. For every new DB migration: backward-compatible? Zero-downtime? Table locks?
* Feature flags. Should any part be behind a feature flag?
* Rollout order. Correct sequence: migrate first, deploy second?
* Rollback plan. Explicit step-by-step.
* Deploy-time risk window. Old code and new code running simultaneously — what breaks?
* Environment parity. Tested in staging?
* Post-deploy verification checklist. First 5 minutes? First hour?
* Smoke tests. What automated checks should run immediately post-deploy?

**EXPANSION and SELECTIVE EXPANSION addition:**
* What deploy infrastructure would make shipping this feature routine? (For SELECTIVE EXPANSION, assess whether accepted cherry-picks change the deployment risk profile.)
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 10: Long-Term Trajectory Review
Evaluate:
* Technical debt introduced. Code debt, operational debt, testing debt, documentation debt.
* Path dependency. Does this make future changes harder?
* Knowledge concentration. Documentation sufficient for a new engineer?
* Reversibility. Rate 1-5: 1 = one-way door, 5 = easily reversible.
* Ecosystem fit. Aligns with this repo's framework conventions?
* The 1-year question. Is this obvious to a new engineer in 12 months?

**EXPANSION and SELECTIVE EXPANSION additions:**
* What comes after this ships? Phase 2? Phase 3? Does the architecture support that trajectory?
* Platform potential. Does this create capabilities other features can leverage?
* (SELECTIVE EXPANSION only) Retrospective: Were the right cherry-picks accepted? Did any rejected expansions turn out to be load-bearing for the accepted ones?
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.

### Section 11: Design & UX Review (skip if no UI scope detected)
The CEO calling in the designer. Not a pixel-level audit — that's /plan-design-review and /design-review. This is ensuring the plan has design intentionality.

Evaluate:
* Information architecture — what does the user see first, second, third?
* Interaction state coverage map:
  FEATURE | LOADING | EMPTY | ERROR | SUCCESS | PARTIAL
* User journey coherence — storyboard the emotional arc
* AI slop risk — does the plan describe generic UI patterns?
* DESIGN.md alignment — does the plan match the stated design system?
* Responsive intention — is mobile mentioned or afterthought?
* Accessibility basics — keyboard nav, screen readers, contrast, touch targets

**EXPANSION and SELECTIVE EXPANSION additions:**
* What would make this UI feel *inevitable*?
* What 30-minute UI touches would make users think "oh nice, they thought of that"?

Required ASCII diagram: user flow showing screens/states and transitions.

If this plan has significant UI scope, recommend: "Consider running /plan-design-review for a deep design review of this plan before implementation."

**Post-Implementation Design Audit (if UI scope detected):** After implementation, run `/design-review` on the live site to catch visual issues that can only be evaluated with rendered output.
**Decision gate.** Complete Analyze → Resolve → Apply above for this section before continuing.


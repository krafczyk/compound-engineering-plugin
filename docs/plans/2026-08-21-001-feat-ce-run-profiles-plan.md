---
title: CE Run Profiles - Plan
type: feat
date: 2026-08-21
topic: ce-run-profiles
artifact_contract: ce-unified-plan/v1
artifact_readiness: implementation-ready
product_contract_source: ce-brainstorm
execution: code
deepened: 2026-08-21
---

# CE Run Profiles - Plan

## Goal Capsule

- **Objective:** Let a user select a self-contained CE cost and coverage profile for one top-level invocation without bypassing CE's workflow.
- **Product authority:** This plan defines the portable profile contract, native OpenCode support, persona suppression, fallback consent, and compatibility behavior for one CE run.
- **Open blockers:** U0 must prove a non-cacheable native Question event seam and fail-closed previous-release readers before U1-U9 introduce new producers; failure stops implementation rather than expanding into OpenCode core.
- **Execution profile:** Deep routing and plugin change; implement contract-first with deterministic characterization before replacing the current schema.
- **Stop conditions:** Stop if a required role cannot be classified safely, a host boundary cannot preserve private run authority, or fallback cannot prove terminal and unintegrated prior execution.
- **Tail ownership:** The implementer owns generated-asset synchronization, focused and full test gates, behavioral skill evaluation, and documentation parity.

---

## Product Contract

### Summary

CE profiles become self-contained execution-and-coverage modes for every CE-created dispatch in one top-level run.
A portable `profile=<name>` invocation argument selects a mode, while the absence of a selected or configured default profile preserves current CE behavior.

### Problem Frame

CE currently forces a coarse choice for users who want a faster first pass: run the normal configured workflow or tell the agent to bypass CE and implement directly.
The latter loses CE's planning, review, verification, and orchestration structure merely to reduce model cost and optional coverage.

The current routing vocabulary also uses `profile` for reusable candidate lists, then separately binds classes and roles to those lists.
That indirection makes a named mode such as `fast` or `thorough` incomplete on its own and prevents the mode from expressing optional-persona suppression.

### Key Decisions

- **Profiles describe complete run modes.** Replace reusable execution-candidate profiles with self-contained profiles that directly specify class and role execution. (session-settled: user-directed — chosen over retaining reusable candidate aliases: a selected fast or thorough mode should have one complete and obvious meaning.)
- **Profiles may suppress only optional personas.** CE-required roles remain protected even when a profile requests that role be disabled. (session-settled: user-directed — chosen over allowing any role to be disabled: reduced coverage must not remove a workflow's structural minimum.)
- **Selection uses a portable contract with OpenCode first.** A profile selection applies to one native OpenCode top-level invocation and remains frozen through nested work; unsupported hosts reject explicit selection until they gain a trusted adapter. (session-settled: user-directed — chosen over building every host adapter now or trusting model-parsed profile text: per-invocation authority must remain host-authenticated.)
- **Each class or role has one target.** Remove ordered candidate lists and `prefer` or `require` policy from profile entries. (session-settled: user-directed — chosen over inline candidate chains: the configuration should state one intended harness, model, and effort for each execution path.)
- **Fallback requires live consent.** Every unavailable configured target may use CE's built-in dispatch only after the user approves fallback mode for the current run. (session-settled: user-directed — chosen over configured or silent fallback: model substitution should remain available without becoming invisible.)
- **The persisted default is explicit.** An optional named default selects normal profiled behavior; mapping order has no meaning. (session-settled: user-directed — chosen over first-entry ordering: global and project configuration must not make the default depend on merge order.)
- **Harness defaults live inside profiles.** A profile-level harness applies unless a class or role provides an override. (session-settled: user-directed — chosen over one routing-wide harness or mandatory repetition: profiles stay self-contained without needless duplication.)
- **The old schema fails clearly.** Configuration using the retired reusable-candidate shape is rejected rather than automatically migrated or accepted through a compatibility layer. (session-settled: user-directed — chosen over transitional or automatic migration: the sole current user prefers a clean replacement.)

The selected profile forms one immutable run snapshot:

```mermaid
flowchart TB
  A[Direct CE invocation] --> B{Explicit profile argument?}
  B -->|yes| C[Selected named profile]
  B -->|no| D{Configured default?}
  D -->|yes| C
  D -->|no| E[Existing CE behavior]
  C --> F[Freeze class targets, role overrides, and disabled optional roles]
  F --> G[Apply to every CE dispatch in the run]
  G --> H{Configured target available?}
  H -->|yes| I[Dispatch configured target]
  H -->|no| J{Interactive fallback approved?}
  J -->|yes| K[Use CE-default for unavailable targets in the remaining run]
  J -->|no or headless| L[Block]
```

### Actors

- A1. **CE user:** Defines named profiles, selects a profile for a run, and controls fallback consent.
- A2. **CE orchestrator:** Selects the workflow roster, suppresses permitted optional personas, and applies the frozen profile to every dispatch.
- A3. **Routing boundary:** Validates profile intent and execution targets, preserves provenance, and prevents silent recipient changes.
- A4. **Host adapter:** Executes the selected target or CE's unchanged built-in dispatch according to the frozen run decision.

### Requirements

**Profile configuration**

- R1. `routing.profiles` MUST define named, self-contained run profiles rather than reusable candidate aliases.
- R2. Each profile MUST provide execution specifications for all stable CE route classes and MAY provide named role overrides.
- R3. Each class or role execution specification MUST resolve to exactly one harness, model, and effort combination.
- R4. A profile MUST define a default harness, while class and role specifications MAY override it.
- R5. A role omitted from a profile's role map MUST inherit its registered route-class specification.
- R6. A role entry MAY be `disabled` only when CE classifies that dispatch role as suppressible.
- R7. Configuration MUST reject `disabled` for a required role before the affected workflow dispatches work.
- R8. Same-named profiles from a narrower trusted configuration layer MUST replace the broader profile atomically, while unrelated broader profile names remain available.
- R9. `routing.default_profile` MAY name one configured profile and MUST reject an unknown name.
- R10. Profile mapping order MUST NOT select a default.

**Selection and run scope**

- R11. Native OpenCode MUST accept a leading `profile=<name>` argument through CE's trusted direct-invocation boundary.
- R12. CE MUST consume the profile argument as control data and pass the remaining invocation arguments to the owning workflow unchanged.
- R13. An explicit invocation profile MUST override the configured default for that top-level run.
- R14. With no explicit profile and no configured default, CE MUST preserve its existing built-in and legacy recipient-control behavior outside the retired reusable-profile schema.
- R15. CE MUST reject an unknown explicit profile before any model prompt or task material is dispatched.
- R16. The selected profile MUST apply to every CE-created dispatch in the supported top-level run, including nested skills, recovery, reviewers, workers, scouts, and verifiers.
- R17. CE MUST freeze profile selection, resolved targets, and disabled-role decisions while binding monotonic fallback consent state to the same top-level run.
- R18. A selected profile MUST NOT change the active top-level session model or the orchestrator serving that session.

**Roster control**

- R19. The owning workflow MUST select its ordinary required and conditional roster before applying profile suppression.
- R20. A profile MUST omit a selected optional persona whose role is configured as `disabled`.
- R21. Profile suppression MUST NOT add personas, alter prompts, expand tools or permissions, or change mutation authority.
- R22. Coverage and receipts MUST distinguish profile-disabled optional roles from roles that were irrelevant and therefore never selected.

**Fallback mode**

- R23. When a configured execution target is unavailable, CE MUST pause an interactive run before using its unchanged built-in dispatch behavior.
- R24. The fallback prompt MUST identify the unavailable target and ask whether to enable fallback mode for the current top-level run.
- R25. Approving fallback mode MUST authorize CE-default for any later unavailable configured target in that same run without another prompt.
- R26. Declining fallback mode MUST block the affected workflow rather than silently skip, retry, or substitute a recipient.
- R27. A headless or otherwise non-interactive run MUST block when fallback consent would be required.
- R28. Fallback permission MUST expire with the top-level run and MUST NOT modify configuration or authorize later invocations.

**Compatibility and diagnostics**

- R29. The resolver MUST reject the retired reusable-candidate profile shape with a diagnostic that identifies the incompatible configuration and the new self-contained profile expectation.
- R30. The feature MUST NOT automatically rewrite global or project configuration.
- R31. Profile selection, suppression, configured-target execution, fallback approval, fallback use, and blocking outcomes MUST remain visible through CE's redacted routing and coverage reporting.
- R32. The routing boundary MUST prevent prompt assembly or dispatch for any role marked `disabled` in the frozen profile, even if the owning orchestrator includes it in the selected roster.
- R33. Every profile-related rejection or block MUST expose a stable machine-readable code and an actionable human-readable message that identifies the profile, affected class or role, failure reason, and corrective options without exposing private routing state.
- R34. A host without a trusted profile adapter MUST NOT activate an explicit or configured-default profile. Its top-level workflow guard MUST consume a leading reserved profile argument, report unsupported selection, and stop before any CE-created child prompt or task dispatch; repository or model text MUST NOT acquire routing authority.

### Key Flows

- F1. **Run with an explicit profile**
  - **Trigger:** A1 invokes a native OpenCode CE workflow with `profile=fast` and ordinary workflow arguments.
  - **Actors:** A1, A2, A3, A4
  - **Steps:** A2 builds its ordinary roster; A3 validates `fast` and returns each selected role's execution or disabled disposition; A2 omits disabled optional roles; A3 rejects any attempted disabled-role dispatch; nested work reuses the frozen decision.
  - **Outcome:** The full CE workflow runs with the selected cost and coverage mode while receiving the original non-profile arguments.
  - **Covered by:** R11-R13, R16-R22

- F2. **Run without a profile selection**
  - **Trigger:** A1 invokes a CE workflow without a profile argument.
  - **Actors:** A1, A2, A3
  - **Steps:** On native OpenCode, A3 selects the explicit configured default when one exists; otherwise A2 follows current CE behavior unchanged. A host without a trusted adapter ignores the configured default and follows no-profile behavior.
  - **Outcome:** Profiles are opt-in unless the user configured a named default on a host that can authenticate it.
  - **Covered by:** R9-R10, R13-R14

- F3. **Enter fallback mode**
  - **Trigger:** A4 cannot serve a configured target during an interactive profiled run.
  - **Actors:** A1, A2, A3, A4
  - **Steps:** A2 reports the unavailable target and requests fallback permission; A1 approves; A3 freezes approval for the remaining run; A4 uses CE-default only for targets that prove unavailable.
  - **Outcome:** The workflow can finish without silently changing recipients or repeatedly prompting.
  - **Covered by:** R23-R25, R28, R31

- F4. **Block without fallback consent**
  - **Trigger:** A configured target is unavailable and A1 declines fallback, or the run cannot prompt.
  - **Actors:** A1, A2, A3
  - **Steps:** A3 records the unavailable route and lack of consent; A2 stops according to the owning workflow's failure contract.
  - **Outcome:** No fallback dispatch occurs and the user receives an actionable blocked result.
  - **Covered by:** R26-R27, R31

### Acceptance Examples

- AE1. **Covers R11-R13, R16-R18.** Given `fast` is valid and a different configured default exists, when the user runs `/ce-work profile=fast more args` on native OpenCode, then `fast` overrides the default, governs every CE dispatch created by that run, leaves the active session model unchanged, and passes `more args` as the `ce-work` input.
- AE2. **Covers R9, R14.** Given no explicit profile on native OpenCode, when a valid `default_profile` exists, then CE uses it; when neither exists, CE uses current built-in behavior and the user's selected session model.
- AE3. **Covers R5-R6, R19-R22, R32.** Given the security reviewer is selected by a security-relevant diff and configured as `disabled`, when the role is suppressible, then CE omits it and the routing boundary rejects an accidental attempt to dispatch it.
- AE4. **Covers R6-R7, R33.** Given a profile disables the required correctness reviewer, when CE validates the run, then it blocks before dispatch with a stable error code and a human-readable explanation naming the profile, role, reason, and corrective options.
- AE5. **Covers R23-R25, R28.** Given a configured target is unavailable in an interactive run, when the user approves fallback mode, then CE-default may serve that and later unavailable targets in the same run without persisting approval.
- AE6. **Covers R26-R27.** Given fallback is needed, when the user declines or the run is headless, then CE blocks without invoking the built-in fallback.
- AE7. **Covers R15, R33.** Given `profile=missing`, when CE starts the workflow, then it rejects the unknown profile before prompt egress with an actionable machine-and-human diagnostic.
- AE8. **Covers R1-R4, R29-R30, R33.** Given a config still defines reusable candidate lists, when CE resolves settings, then it rejects the retired shape with migration guidance and does not rewrite the file.
- AE9. **Covers R34.** Given a converted or unsupported host receives a leading `profile=fast`, when no trusted adapter supplied private run authority, then the top-level guard consumes the token, reports profile selection as unsupported, and stops before any CE-created child prompt or task dispatch; a configured default is ignored on that host.

### Scope Boundaries

- No sticky profile state across separate top-level CE invocations or across sessions.
- No change to the active top-level session model.
- No first-release trusted explicit-profile adapter outside native OpenCode.
- No ordered candidate chains, implicit recipient fallback, or per-entry routing policy in active-profile or new-generation execution; the characterized no-profile compatibility path retains legacy sequencing internally.
- No user-defined prompts, role catalogs, required-role classification, tools, permissions, or mutation authority.
- No automatic or transitional migration of the retired routing schema.
- No built-in `fast` or `thorough` profiles; profile names and execution choices remain user-defined.

### Dependencies and Assumptions

- CE continues to own a stable dispatch-role catalog and must classify each role as suppressible or required for profile validation.
- Native OpenCode provides a trusted direct-invocation seam capable of distinguishing a user-supplied profile argument from repository or model-authored text.
- Hosts without a trusted CE adapter can preserve no-profile behavior but cannot activate an explicit profile in this release.
- Unsupported hosts also ignore `routing.default_profile`; only a trusted adapter may turn either explicit or configured-default selection into run authority.
- The OpenCode path extends CE-owned plugin hooks and in-process routing state but does not require changes to OpenCode core.
- CE-default remains the owning workflow's unchanged built-in dispatch path rather than a second configured model target.

### Sources and Research

- `CONCEPTS.md` documents the current meanings of dispatch role, route class, execution profile, route binding, and effective settings snapshot.
- `scripts/routing/settings-schema.json` defines the current candidate, profile-binding, and routing configuration shapes.
- `scripts/routing/config-resolver.py` owns current profile validation, precedence, resolution, and fallback ordering.
- `scripts/routing/execution-routing.md` defines the boundary between roster selection and execution routing.
- `.opencode/plugins/compound-engineering.js` and `.opencode/plugins/ce-routing-adapter.js` provide the existing trusted OpenCode command and per-session intent seams.
- `skills/ce-code-review/references/persona-catalog.md` demonstrates required and conditional reviewer selection.

---

## Planning Contract

### Product Contract Preservation

Product Contract changed: R11, R16, F1, and AE1 now scope trusted explicit selection to native OpenCode; R34, F2, AE2, and AE9 define unsupported-host child-egress rejection and configured-default inertness; R14 clarifies the no-profile legacy-control boundary; R17 separates immutable profile state from monotonic fallback consent; Scope Boundaries and Dependencies carry the same confirmed decisions.
All other requirements, actors, flows, acceptance examples, and session-settled decisions remain unchanged.

### Key Technical Decisions

- KTD1. **Replace bindings with complete profile records.** `routing.profiles` becomes a named map whose values contain one default harness, all five route-class targets, and optional role targets or `disabled`; no profile entry contains candidates, policy, or inheritance from another profile. This instantiates the Product Contract decision that profiles describe complete run modes. (session-settled: user-directed — chosen over retaining reusable candidate aliases: a selected fast or thorough mode should have one complete and obvious meaning.)
- KTD2. **Begin a role-free profiled run at the trusted OpenCode command boundary.** The CE-owned command hook consumes one leading profile token, preserves remaining arguments byte-for-byte, validates explicit/default/no-profile state, and creates a host-minted invocation identity plus immutable root snapshot before any roster exists. Each selected wave derives dispositions and attempt authority from that root, so first-wave order cannot define run identity. (session-settled: user-directed — chosen over sticky session state or model-parsed profile text: task authority must come from the original direct invocation.)
- KTD3. **Keep immutable routing, dispatch authority, and mutable consent separate.** The root snapshot freezes profile, source, catalog, and compatibility state; the host mints a sealed one-use dispatch lease bound to root, owner/site, role instance, adapter posture, and exact target for each attempt. A non-persistable fallback grant is bound to the root and live process epoch, while durable controllers retain only attempt reconciliation authority after egress. Model-visible text never carries a lease or equivalent bearer authority.
- KTD4. **Make suppressibility exhaustive catalog metadata.** Every stable dispatch role declares whether a profile may suppress it; missing metadata fails release validation and is treated as non-suppressible at runtime. A role used as required at any dispatch site remains non-suppressible unless optional use receives a distinct stable role identity. This instantiates the Product Contract decision to protect required roles. (session-settled: user-directed — chosen over allowing any role to be disabled: reduced coverage must not remove a workflow's structural minimum.)
- KTD5. **Resolve the ordinary roster to explicit dispositions before prompt loading.** Owning workflows still decide which roles are relevant, then one batch resolves each selected instance to execute or profile-disabled and returns a selected-roster capability bound to owner, a catalog-defined adapter-neutral dispatch-occurrence ID, role, and instances. Target resolution derives the concrete adapter site from that trusted occurrence instead of accepting a model-authored site. Only executable roles load prompt assets, and execution consumes that capability rather than accepting a fresh role claim; direct native Task bypass and semantic prompt relabeling remain prohibited behavioral paths because the host cannot attest arbitrary prompt meaning without an OpenCode-core change.
- KTD6. **Make active profiles exclusive and preserve the no-profile compatibility path.** An active profile supplies every CE dispatch target and ignores older recipient selectors; a run with neither explicit nor configured default profile keeps existing `plan_model`, `brainstorm_model`, cross-model, and work-engine behavior. This keeps the migration opt-in while preventing an active profile from being silently overridden. (session-settled: user-directed — chosen over allowing legacy settings to override active profiles: a run profile must have one authoritative meaning.)
- KTD7. **Use one strict, exactly-once target attempt per active-profile dispatch.** Active profiles remove candidate ordinals, ordered attempt history, `next_candidate`, and policy-dependent acceptance, while KTD6's no-profile compatibility disposition retains characterized legacy sequencing internally. Resolver locks authenticate attempt data but do not provide replay protection, so process-local adapters and durable controllers atomically consume configured and fallback attempt identities; retries may reconcile prior state but cannot dispatch twice.
- KTD8. **Represent CE-default as a consent-bound fallback attempt, not candidate two.** Preflight unavailability may ask for fallback immediately; post-egress failure may ask or use an existing grant only after terminal, unintegrated, adapter-isolated or owner-discarded proof. Malformed configuration, authority conflicts, required-role suppression, in-flight work, integrated effects, or lost context block without prompting. This instantiates the live-consent decision. (session-settled: user-directed — chosen over configured or silent fallback: model substitution should remain available without becoming invisible.)
- KTD9. **Coalesce non-cacheable fallback permission for one live run.** The first eligible unavailable target atomically publishes `FALLBACK_CONSENT_REQUIRED`; the orchestrator invokes native Question, while CE-owned `tool.execute.before` and `question.v2.*` observations bind tool-call ID, request ID, session, exact options, and invocation epoch to the pending state. Only the observed direct-user reply publishes the shared decision; standing permission rules, remembered approvals, model prose, synthetic messages, and default UI actions cannot grant fallback. Consent grants permission only: every waiter revalidates terminality, no integrated effect, cleanup, workspace, and run epoch under its owning lifecycle lock before claiming a fallback lease. U0 must prove this seam against the pinned OpenCode API before implementation proceeds. (session-settled: user-directed — chosen over per-dispatch prompts: one approval should cover the remainder of the top-level run.)
- KTD10. **Fence asynchronous lifecycle operations by invocation epoch.** OpenCode run handles, selected profile authority, and fallback grants remain process-local and non-rehydratable. Run begin, preparation, consent, and controller authorization acquire lifecycle leases and compare their original invocation epoch before publishing authority; explicit completion, abort, session deletion, restart, or bounded abandoned-run expiry terminates the run, while ordinary asynchronous completion cannot resurrect it.
- KTD11. **Keep canonical routing assets generated and self-contained.** Schema, resolver, protocol, role catalog, and execution-routing sources remain canonical under `scripts/routing/`; synchronization copies byte-identical assets into every consumer skill so converted installs never depend on the checkout root.
- KTD12. **Separate private diagnostics from public disposition and consent receipts.** Private resolver errors may carry source paths and control data, but model-visible reports use an allowlisted schema containing only stable code, profile, role/class, coarse reason, corrective options, requested/actual execution, disposition, consent outcome, and terminal state. Public output excludes absolute paths, source revisions, snapshots, digests, handles, nonces, raw config values, prompts, credentials, private metadata, and unfiltered subprocess output.
- KTD13. **Cut over authority by protocol generation, not field deletion.** Reuse and bump each record family's existing strict protocol or schema version to create mutually exclusive generations for settings grammar, resolver snapshots and authentication records, attempt locks, OpenCode handoffs, CE Work manifests, and Optimize state; do not add a parallel generation axis where an existing exact version field suffices. New readers reject candidate-era, future, and hybrid records before deriving targets; old authentication cannot validate new authority, and U0 must prove that pinned previous-release readers reject every proposed new-generation family without mutation rather than down-convert it.
- KTD14. **Quarantine legacy controller state instead of migrating its authority.** A legacy reconciliation lane may inspect status, establish terminality, reap bounded descendants, restore an exact recorded canonical snapshot, preserve outputs for manual recovery, and clean owned artifacts after proof. It cannot prepare or dispatch, mint a direct target or fallback, integrate or commit output, measure, checkpoint, or copy any legacy field into a new manifest. (session-settled: user-directed — preserve old output without maintaining a security-sensitive old-protocol integration path.)
- KTD15. **Make config replacement generation-aware.** Replacement metadata binds old and candidate revisions to settings and routing generations. Recovery installs bytes only under their matching supported generation; candidate-era transactions recover to a stable byte-preserving destination and then fail normal retired-schema validation, while malformed, mixed, unsupported, or externally modified replacement state remains preserved and blocks run creation.
- KTD16. **Broker durable-controller authorization inside the CE-owned OpenCode adapter.** A private native host operation accepts the prepared roster handle plus controller run, occurrence, role, and instance identifiers, atomically consumes the process-local dispatch lease, and invokes CE Work or Optimize with attempt-scoped authorization over private stdin or an effective-user-private artifact. Controllers reject profiled dispatch without broker-issued authorization and persist only post-egress reconciliation authority; model-visible results contain a redacted receipt, never the lease, nonce, or private transport. This changes Compound Engineering's own `.opencode/plugins` adapter and host wrapper only, not OpenCode core or the separate `opencode/` fork. (session-settled: user-directed — preserve non-forgeable routing authority without modifying OpenCode core.)

### High-Level Technical Design

The configuration grammar is a complete named run mode rather than a graph of reusable candidates and bindings:

```yaml
routing:
  default_profile: thorough
  profiles:
    fast:
      harness: opencode
      classes:
        implementation: { model: openai/gpt-5.6-terra, effort: medium }
        research: { model: openai/gpt-5.6-terra, effort: high }
        reasoning: { model: openai/gpt-5.6-terra, effort: high }
        review: { model: openai/gpt-5.6-terra, effort: high }
        verification: { model: openai/gpt-5.6-terra, effort: high }
      roles:
        ce-code-review.security-reviewer: disabled
        ce-optimize.semantic-judge:
          model: openai/gpt-5.6-terra
          effort: max
```

The profile-level harness fills class and role targets that omit it.
A project profile with the same name atomically replaces the complete global profile; unrelated global profile names remain visible.
The project `default_profile` scalar replaces the global value, and an explicit project null clears the global default.

The root run context crosses the existing resolver and adapter families without entering model-visible prompts:

```mermaid
flowchart TB
  INPUT[Direct OpenCode invocation] --> HOOK[CE command hook]
  HOOK --> BEGIN[Run begin and profile validation]
  CONFIG[Global and project config] --> BEGIN
  CATALOG[Role catalog and suppressibility] --> BEGIN
  BEGIN --> SNAPSHOT[Role-free immutable root run snapshot]
  SNAPSHOT --> ROSTER[Owning workflow selects ordinary roster]
  ROSTER --> RESOLVE[Derive wave dispositions and selected-roster capability]
  RESOLVE --> LEASE[Mint one-use dispatch lease]
  LEASE --> NATIVE[Native generic adapter]
  LEASE --> PEER[Read-only elevation and peer adapters]
  LEASE --> BROKER[CE-owned private controller broker]
  BROKER --> WORK[CE Work and Optimize controllers]
  NATIVE --> RECEIPT[Redacted receipt]
  PEER --> RECEIPT
  WORK --> RECEIPT
  RESOLVE --> CONSENT[Root-bound non-cacheable fallback controller]
  CONSENT --> FALLBACK[Mint one-use CE-default lease after safety revalidation]
  FALLBACK --> NATIVE
  FALLBACK --> PEER
  FALLBACK --> WORK
```

Roster selection and suppression preserve separate product meanings:

```mermaid
sequenceDiagram
  participant Skill as Owning skill
  participant Resolver as Routing boundary
  participant Adapter as Host adapter
  Skill->>Skill: Select required and relevant conditional roles
  Skill->>Resolver: Resolve selected instances with root run context
  Resolver-->>Skill: Execute targets, disabled dispositions, and roster capability
  Skill->>Skill: Omit disabled optional roles before prompt loading
  Skill->>Adapter: Dispatch executable role with one-use lease
  Adapter->>Resolver: Finalize with host-owned serving evidence
  Resolver-->>Skill: Accept or block with redacted receipt
```

Fallback consent is mutable run state beside, not inside, the immutable snapshot:

```mermaid
stateDiagram-v2
  [*] --> Undecided
  Undecided --> Prompting: bound native Question observed
  Undecided --> InteractionUnavailable: headless or no trusted question seam
  Prompting --> Approved: user approves
  Prompting --> Declined: user declines
  Prompting --> Cancelled: dismiss, transport failure, or abort
  Approved --> Approved: later eligible unavailability
  Declined --> Declined
  Cancelled --> Cancelled
  InteractionUnavailable --> InteractionUnavailable
  Approved --> [*]: run ends
  Declined --> [*]: run blocks or ends
  Cancelled --> [*]: run blocks or ends
  InteractionUnavailable --> [*]: run blocks or ends
```

### Failure Classification

| Condition | Fallback eligible | Required outcome |
|---|---:|---|
| Configured model, effort, or adapter unavailable before egress | Yes | Ask once in interactive mode; otherwise block |
| Served identity mismatch after terminal, isolated, unintegrated execution | Yes | Discard output, then ask or use existing grant |
| Terminal adapter failure with owner-discarded or adapter-isolated proof | Yes | Ask or use existing grant |
| Unknown profile, malformed or retired schema, required role disabled | No | Block with profile-specific diagnostic |
| Authority conflict or unsupported explicit-selection host | No | Native host blocks before prompt egress; unsupported host guard blocks before CE child or task egress |
| In-flight, unknown, integrated, or potentially side-effecting prior attempt | No | Block as unsafe |
| Plugin restart or lost process-local run context | No | End run and require fresh invocation |
| Candidate-era durable state shares a repository, branch, worktree, or mutation lease | No | Quarantine; reconcile process and canonical safety only, then require a fresh run |

### System-Wide Impact

- **Users:** Existing routing configuration must be rewritten; native OpenCode users gain explicit run selection and fallback consent, while unsupported hosts retain no-profile behavior, ignore configured defaults, and reject explicit selection before CE child or task egress.
- **Skill authors:** Every dispatch role receives suppressibility metadata, and every roster-producing site follows resolve-before-prompt-loading discipline.
- **Host adapters:** Active-profile candidate loops become direct-target execution plus a separately authorized CE-default fallback path; no-profile adapters retain characterized legacy sequencing internally.
- **Durable controllers:** CE Work and Optimize receive attempt-scoped authorization through the CE-owned private host broker rather than model-visible text or live configuration; persisted state can reconcile started attempts but cannot retain a lease or run-wide consent.
- **Authority generations:** Resolver, adapter, generated consumer, and controller state must cut over together so old authenticated bytes cannot acquire new execution meaning.
- **Documentation and vocabulary:** `profile`, route binding, policy, candidate, and fallback definitions change across the glossary, config reference, examples, README, and generated skill assets.

### Sequencing

1. Prove the pinned native Question event seam, private CE-plugin broker boundary, and previous-release rejection of proposed new records; stop without modifying OpenCode core if any proof fails.
2. Capture candidate-era config replacement transactions, authenticated snapshots, CE Work manifests, and Optimize state as immutable cross-generation fixtures.
3. Land generation-aware readers, public diagnostic allowlists, legacy-state quarantine, and rejection fences before introducing new writers.
4. Switch schema, root snapshot, dispatch lease, fallback grant, and OpenCode run-controller producers together.
5. Migrate generic roster dispatch, then read-only elevation and peer adapters.
6. Migrate mutation-capable CE Work and Optimize controllers separately after read-only paths prove the lease and consent contracts.
7. Synchronize every generated consumer before a releasable commit, then remove active-profile and new-generation candidate execution paths only after rollback and cross-generation tests pass; retain only the characterized no-profile compatibility branch.

### Risks and Mitigations

| Risk | Mitigation |
|---|---|
| A newly added role ships without suppressibility classification | Make catalog metadata mandatory and fail the role-coverage test on omissions |
| A model or repository string manufactures profile authority | Accept explicit selection only from the native OpenCode hook; reject unsupported-host tokens without private context |
| Concurrent failures produce duplicate prompts or divergent grants | Use one root-bound single-flight consent state with monotonic terminal decisions |
| Fallback duplicates or integrates work after a late failure | Preserve terminal, unintegrated, isolation/discard proof before any fallback attempt |
| Cached permissions or model text satisfy live fallback consent | Require a non-cacheable direct-user response bound to the active invocation epoch; otherwise block |
| The pinned plugin API cannot originate and authenticate the consent question | Make U0 a blocking proof; do not substitute cacheable permissions, model-relayed approval, or OpenCode-core changes |
| Async resolver or consent completion resurrects a terminated run | Bind every asynchronous operation to a lifecycle lease and compare-and-set the original invocation epoch before publishing authority |
| A dispatch lease or fallback grant is replayed | Atomically consume one attempt identity per root, role, instance, and disposition; retries reconcile but never redispatch |
| A model forges controller authorization or a controller rereads changed config | Consume authority inside the CE-owned host broker and pass only private attempt-scoped authorization to the controller |
| A disabled persona is relabeled or sent through native Task directly | Bind claimed roles to selected-roster capabilities, prohibit native bypass in profiled CE flows, and record semantic prompt attestation as an explicit behavioral residual |
| Removing ordinals breaks durable controller recovery | Characterize current CE Work state first, migrate stored routing fields atomically, and reject stale old-protocol state |
| Candidate-era authenticated state acquires new direct-target meaning | Change protocol and authentication generations, reject hybrid exact-field sets, and quarantine old durable state |
| Config replacement crosses the grammar cutover | Version replacement journals, recover only under the recorded grammar, and emit no run snapshot while transaction state is unresolved |
| Public diagnostics leak paths or private control identifiers | Render public errors from an allowlisted schema and test sentinel absence across resolver, adapter, receipts, and durable events |
| No-profile runs regress while the profile path changes | Keep a separate characterized compatibility branch and compare prompt arguments, roster, selectors, and receipts |
| Generated resolver copies drift from canonical sources | Run the repository synchronizer and parity/conversion tests before broad verification |
| Documentation presents portable profile grammar as universal host support | Maintain a capability table that names native OpenCode as the first trusted adapter and unsupported-host rejection elsewhere |

### Alternative Approaches Considered

- **Keep reusable candidate profiles and add a second persona-profile layer:** rejected because a selected mode would still depend on external aliases and preserve the overloaded profile vocabulary.
- **Embed ordered candidate lists inside each run profile:** rejected because the confirmed model requires one target per class or role and live consent before CE-default substitution.
- **Parse profile arguments in skill prose on every host:** rejected because model-visible text cannot prove direct-user authority and would let repository or synthetic content influence recipients.
- **Persist selected profile or fallback approval across plugin restarts:** rejected because current OpenCode handles are process-local and non-rehydratable, and persistence would broaden authority beyond one top-level run.

### Migration and Rollback

- The release is indivisible across canonical routing sources, generated consumer assets, the OpenCode adapter, and durable controller readers.
- Existing user configuration is never rewritten; candidate-era routing bytes stabilize through transaction recovery and then fail with migration guidance.
- Candidate-era snapshots, locks, controller manifests, and Optimize state enter safety-only quarantine and never authorize new execution under the direct-target generation.
- Rollback requires configuration compatible with the previous release and a fresh top-level run; no snapshot, consent grant, dispatch lease, or controller authority is down-migrated between generations.
- Already-started legacy work may be terminalized, restored, preserved for manual recovery, or cleaned under its old safety reader, but it cannot be integrated or extended by the new protocol.

---

## Implementation Units

### U0. Prove native consent, broker, and rollback seams

- **Goal:** Falsify the three load-bearing platform assumptions before any new routing producer or durable state format lands.
- **Requirements:** R23-R28, R34; KTD9, KTD13, KTD16.
- **Dependencies:** None.
- **Files:** `.opencode/plugins/compound-engineering.js`, `.opencode/plugins/ce-routing-adapter.js`, `.opencode/plugins/ce-routing-host.py`, `tests/opencode-native-routing-integration.test.ts`, `tests/routing-generation-rollback.test.ts`, `tests/fixtures/routing/generations/`.
- **Approach:** Add characterization probes, not production profile behavior. Prove that the pinned CE-owned OpenCode plugin can correlate native Question tool execution and `question.v2.*` replies to one invocation without using permission caching; prove a private broker call can consume process-local authority and launch a fixture controller without exposing bearer material; and run pinned previous-release resolver, replacement-recovery, CE Work, and Optimize readers against prototypes for every new record family to verify rejection without mutation. The broker and probes may change Compound Engineering's `.opencode/plugins` adapter and host wrapper, but never OpenCode core or the separate `opencode/` repository.
- **Execution note:** U0 is a hard stop gate. If the Question seam cannot distinguish a direct answer from standing permission, if broker authority reaches model-visible text, or if an old reader accepts or mutates a proposed new record, stop and revise the plan rather than implementing U1-U9.
- **Patterns to follow:** Existing command correlation and event hooks in `.opencode/plugins/compound-engineering.js`, process-local handles in `.opencode/plugins/ce-routing-adapter.js`, private subprocess transport in `.opencode/plugins/ce-routing-host.py`, and current exact-version readers captured at the plan baseline commit.
- **Test scenarios:**
  - One native Question call is correlated by tool-call ID, request ID, session, exact option set, and invocation epoch; a direct reply, rejection, dismissal, late reply, synthetic event, and unrelated concurrent question remain distinguishable.
  - Standing permission, remembered task approval, model prose, and a fabricated question event cannot publish fallback consent.
  - The fixture broker consumes one process-local authorization once, passes only attempt-scoped private material to a fixture controller, and returns a redacted receipt; replay, changed role/instance/occurrence, and model-visible bearer material fail.
  - Each proposed settings, snapshot, authentication, lock, handoff, CE Work, Optimize, and replacement-journal record is rejected without mutation by its pinned previous-release reader.
- **Verification:** Record the pinned OpenCode SDK/version and baseline commit in test fixtures; all U0 characterization tests pass before U1 begins, and no diff exists in the separate `opencode/` repository.

### U1. Define the run-profile schema and suppressibility catalog

- **Goal:** Replace the current candidate/binding grammar with complete run profiles and exhaustive role suppressibility metadata.
- **Requirements:** R1-R10, R29, R33; KTD1, KTD4.
- **Dependencies:** U0.
- **Files:** `scripts/routing/settings-schema.json`, `scripts/routing/dispatch-roles.json`, `scripts/routing/protocol-schema.json`, `scripts/routing/config-resolver.py`, `skills/ce-setup/references/config-template.yaml`, `.compound-engineering/config.local.example.yaml`, `tests/routing-config-contract.test.ts`, `tests/routing-role-coverage.test.ts`, `tests/fixtures/routing/behavioral/`.
- **Approach:** Define profile default harness, complete class map, role override or disabled union, optional explicit default, and atomic same-name replacement. Update resolver grammar, merge, default, and retired-schema validation before U2 replaces dispatch resolution. Remove route-binding and candidate-list structured types. Add suppressibility to every role and site-consistency guards that reject ambiguous required/optional reuse.
- **Execution note:** Start with failing schema and role-coverage characterization before removing the old grammar.
- **Patterns to follow:** Existing schema-driven validation limits in `scripts/routing/settings-schema.json`; catalog completeness and dispatch-site coverage in `tests/routing-role-coverage.test.ts`.
- **Test scenarios:**
  - A complete profile with all five classes and a profile harness validates; omitted class, model, effort, or resolved harness fails with a specific human diagnostic.
  - A role target inherits the profile harness, a role harness override replaces it, and an omitted role inherits its registered class target.
  - A same-name project profile replaces the full global profile, while unrelated global profiles survive.
  - Project default replaces global default, explicit null clears it, and an unknown default profile fails.
  - Every role has suppressibility metadata; missing metadata fails release coverage and behaves non-suppressibly at runtime.
  - `disabled` validates for a suppressible role and fails for correctness or any catalog-required role.
  - The retired candidates/classes/roles binding shape fails with `PROFILE_SCHEMA_RETIRED` guidance and is never rewritten.
- **Verification:** The schema fixtures express only the new grammar, every registered role is classified, and invalid configurations produce stable codes plus actionable messages.

### U2. Replace candidate resolution with root-run snapshots and direct dispositions

- **Goal:** Resolve explicit, default, and no-profile runs into immutable direct targets and execute or disabled role dispositions.
- **Requirements:** R3-R10, R13-R22, R28-R33; KTD3, KTD5-KTD8, KTD10, KTD12-KTD15.
- **Dependencies:** U1.
- **Files:** `scripts/routing/config-resolver.py`, `scripts/routing/protocol-schema.json`, `scripts/routing/execution-routing.md`, `tests/routing-resolver.test.ts`, `tests/routing-assets-parity.test.ts`.
- **Approach:** Introduce a role-free root run-begin operation and new-generation authenticated context; derive per-wave dispositions, selected-roster capabilities, and one-use adapter-neutral dispatch leases from that root; replace candidate ordinal and policy finalization with configured and consent-bound CE-default attempt identities. Version snapshot authentication and config replacement journals, freeze catalog/schema/protocol revisions, quarantine old authority, and keep a frozen no-profile compatibility disposition isolated from active-profile resolution.
- **Execution note:** Preserve old resolver tests as behavior references, then replace candidate-specific expectations only after new run-begin and direct-target tests are red.
- **Patterns to follow:** Existing content-derived snapshot IDs, exact parent snapshot envelopes, source authority checks, target lock finalization, and redacted receipt construction in `scripts/routing/config-resolver.py`.
- **Test scenarios:**
  - Explicit profile outranks configured default; configured default applies without explicit intent; neither yields the unchanged no-profile branch.
  - Run begin freezes configuration before any dispatch; a later config edit affects a fresh run but not nested waves in the active run.
  - Zero-dispatch runs validate at begin, and changing first-wave role order produces the same root identity with distinct derived wave authority.
  - Selected role instances resolve through role override or class target, while a suppressible disabled role returns a disabled disposition and an irrelevant unselected role produces no disposition.
  - Attempting to resolve or dispatch a disabled role produces `PROFILE_DISPATCH_DISABLED` before prompt material is read.
  - Active profile ignores legacy recipient controls; no-profile resolution continues to expose their current compatibility behavior.
  - Strict configured-target identity accepts a verified match, rejects a mismatch, and treats missing selector support as unavailable.
  - Preflight unavailability is fallback-eligible; malformed config, authority conflict, required-role disable, in-flight state, integrated output, and lost context are not.
  - Old public snapshots, candidate ordinals, policy fields, and ID-only parent requests fail with stable protocol diagnostics rather than being reinterpreted.
  - A still-authenticated candidate-era snapshot, a rehashed hybrid exact-field set, and a mismatched generated catalog/schema/protocol revision all fail before target derivation.
  - Candidate-era and new-generation config replacement journals at each crash boundary recover only matching-generation bytes; mixed or externally modified state remains preserved and blocks run begin.
  - Sentinel absolute paths, revisions, digests, handles, private metadata, and raw stderr never appear in public diagnostics or receipts.
- **Verification:** Active-profile resolver responses and receipts contain no candidate-list or policy semantics, nested calls reuse one authenticated run context, and no-profile fixtures retain their characterized legacy behavior.

### U3. Add native OpenCode run capture and fallback consent

- **Goal:** Authenticate `profile=<name>` at the direct command boundary and manage one fallback decision for the live OpenCode run.
- **Requirements:** R11-R18, R23-R28, R31, R33-R34; F1-F4; AE1-AE2, AE5-AE7, AE9; KTD2, KTD3, KTD8-KTD10, KTD12, KTD16.
- **Dependencies:** U2.
- **Files:** `.opencode/plugins/compound-engineering.js`, `.opencode/plugins/ce-routing-adapter.js`, `.opencode/plugins/ce-routing-host.py`, `tests/skills/opencode-routing-adapter.test.ts`, `tests/opencode-native-routing-integration.test.ts`.
- **Approach:** Extend the CE-owned direct command hook with a run-profile carrier distinct from the retired role/class binding carrier. Bind command capture, expansion, root snapshot, handles, consent, and cleanup to one host-minted invocation identity; the chat hook only correlates that armed expansion. Track lifecycle leases and epochs around asynchronous begin, prepare, consent, and external authorization. On the first eligible failure, atomically publish consent-pending, require the orchestrator to invoke native Question, and accept a decision only when CE-owned tool and question events match the pending call, request, session, options, and epoch proven in U0. Add the private controller broker operation that consumes a prepared dispatch lease, starts the authorized controller over private transport, and returns only a redacted receipt.
- **Patterns to follow:** Existing command arm/expanded-message lifetime, direct versus synthetic/child capture checks, process-local session maps, parent idle cleanup, and private host-wrapper authority in the OpenCode adapter.
- **Test scenarios:**
  - Covers F1 / AE1. A direct `/ce-work profile=fast more args` begins one run, strips the token, and passes `more args` unchanged.
  - Malformed, duplicate, unknown, quoted, synthetic, child, or model-authored profile text never creates profile authority; malformed direct tokens fail clearly.
  - Interleaved fast and thorough commands with identical residual arguments retain separate invocation identities under either hook order; delayed expansion replay fails stale.
  - A workflow that creates no child still validates explicit/default profile state at run begin.
  - Two simultaneously unavailable roles create one prompt and share approved, declined, cancelled, or interaction-unavailable state.
  - A Question call or reply with the wrong call ID, request ID, session, option set, or invocation epoch cannot publish consent; permission requests cannot substitute for Question.
  - Standing task permission, remembered approval, repository/model text saying yes, and replayed prior answers never satisfy live fallback consent.
  - Covers F3 / AE5. Approval permits CE-default for this and later eligible failures without proactively replacing available configured targets.
  - Covers F4 / AE6. Decline, dismissal, prompt transport failure, abort, and headless mode block without granting fallback.
  - Run completion, abort, session deletion, bounded abandonment, and plugin restart clear run and consent state; delayed async begin/prepare/consent completion cannot resurrect authority.
  - The controller broker consumes one exact role/instance/occurrence lease, passes no bearer material through model-visible arguments or output, and rejects replay or direct profiled controller entry.
  - Configured target mismatch after egress reaches fallback only with terminal, unintegrated isolation or discard proof.
- **Verification:** Native integration tests prove the original direct-input boundary, one-run lifetime, argument fidelity, prompt coalescing, cleanup, and safe CE-default transition without OpenCode core changes.

### U4. Enforce roster suppression across native generic dispatch sites

- **Goal:** Apply execute or disabled dispositions after ordinary roster selection and before any prompt asset is loaded.
- **Requirements:** R6-R7, R16-R22, R31-R34; F1; AE3-AE4; KTD4-KTD6.
- **Dependencies:** U2, U3.
- **Files:** `scripts/routing/execution-routing.md`, `scripts/routing/dispatch-roles.json`, consumer `skills/*/SKILL.md` files named by native-generic dispatch sites, `skills/ce-code-review/references/dispatch-reviewers.md`, `tests/skills/ce-routing-native-dispatch.test.ts`, `tests/routing-role-coverage.test.ts`.
- **Approach:** Update the shared routing contract and each roster-producing seam to send the complete already-selected wave, consume its selected-roster capability, filter disabled optional roles, and load prompts only for executable roles. Keep boundary rejection as a deterministic backstop for disabled claimed roles; prohibit native Task bypass in a profiled CE flow and validate behavioral restraint against prompt relabeling without claiming that OpenCode attests arbitrary prompt meaning.
- **Patterns to follow:** Existing materialize-roster-then-resolve gates and grouped role preparation in code review, planning, brainstorming, document review, and sweep workflows.
- **Test scenarios:**
  - Covers AE3. A security-relevant review selects security normally, then a profile disables it before its prompt file is read and reports selected-then-disabled coverage.
  - Covers AE4. A profile that disables correctness fails before review dispatch with profile, role, reason, and corrective options.
  - A conditional role that is irrelevant remains not-selected rather than appearing as profile-disabled.
  - Mixed waves dispatch executable instances while omitting disabled optional instances without changing fan-out, prompts, tools, or permissions for survivors.
  - An attempted disabled dispatch is rejected by the boundary even when skill prose fails to filter it.
  - Changing owner, catalog-defined occurrence, role, instance set, or disposition on a selected-roster capability fails; target resolution derives the concrete adapter site from the occurrence, and replay cannot prepare another attempt.
  - A profiled CE orchestrator that tries native Task without prepared profile authority is rejected or fails the behavioral contract, while unrelated user Task calls remain unaffected.
  - No-profile runs preserve current roster selection, prompt loading, and native Task arguments.
- **Verification:** Mechanical role/site coverage and representative workflow tests prove deterministic suppression, while fresh-context behavioral fixtures show orchestrators distinguish irrelevant from selected-then-disabled roles.

### U5. Migrate read-only elevation and external-peer adapters

- **Goal:** Replace policy/candidate traversal in read-only specialized adapters with direct target locks and shared fallback consent.
- **Requirements:** R3-R5, R16-R18, R23-R28, R31; KTD6-KTD9, KTD12.
- **Dependencies:** U2, U3, U4.
- **Files:** `skills/ce-plan/references/reasoning-elevation.md`, `skills/ce-brainstorm/references/reasoning-elevation.md`, `skills/ce-code-review/references/cross-model-review.md`, `skills/ce-doc-review/references/cross-model-review.md`, `skills/ce-pov/references/`, associated bundled routing/peer scripts, `tests/skills/read-only-routing-contract.test.ts`, affected skill-specific routing tests.
- **Approach:** Remove active-profile candidate lists, policy branching, and next-candidate recovery from reasoning elevation and external peers. Each adapter consumes one sealed dispatch lease, qualifies exactly one configured target, returns terminal evidence to the host-owned attempt ledger, and receives a separate one-use CE-default lease after consent and fresh safety checks. Preserve characterized candidate behavior only inside the frozen no-profile compatibility disposition.
- **Patterns to follow:** Existing clean-launcher isolation, detached-job lifecycle, host-owned serving evidence, terminal/unintegrated finalization, and external recipient sanction.
- **Test scenarios:**
  - A configured native or external read-only target runs with unchanged prompts, materials, tools, and egress boundaries.
  - A strict served identity match is accepted; unverified or mismatched configured execution is rejected honestly.
  - Preflight target absence asks once in interactive mode and uses CE-default only after approval.
  - A detached peer failure cannot fallback while in flight, after integration, or without adapter-isolated terminal proof.
  - Active profile target suppresses legacy plan/brainstorm model and cross-model recipient selectors; no-profile behavior keeps them.
  - A disabled suppressible peer is omitted before its prompt or handoff bundle is assembled.
  - A forged, changed, replayed, wrong-role, wrong-instance, or wrong-adapter dispatch lease fails before recipient egress.
  - Concurrent native and detached-peer unavailability shares one consent decision while each attempt independently revalidates fallback eligibility.
- **Verification:** Read-only routing contract suites contain no candidate-order assumptions and prove that fallback consent never weakens tool, egress, identity, or retry safety.

### U6. Migrate the CE Work durable controller

- **Goal:** Carry one-use direct-target and fallback leases through mutation-capable CE Work while quarantining candidate-era durable state.
- **Requirements:** R13-R18, R23-R28, R31-R33; KTD3, KTD6-KTD10, KTD12-KTD14, KTD16.
- **Dependencies:** U2, U3, U5.
- **Files:** `skills/ce-work/SKILL.md`, `skills/ce-work/references/execution-engines.md`, `skills/ce-work/references/cross-model-execution.md`, `skills/ce-work/scripts/unit-workspace.py`, `skills/ce-work/scripts/unit_workspace_state.py`, `skills/ce-work/scripts/unit_workspace_jobs.py`, `skills/ce-work/scripts/unit_workspace_integration.py`, `skills/ce-work/scripts/unit_workspace_lifecycle.py`, `skills/ce-work/scripts/unit_workspace_transaction.py`, `skills/ce-work/scripts/cross-model-work.sh`, `tests/skills/ce-work-unit-workspace.test.ts`, `tests/skills/ce-work-cross-model-routes.test.ts`.
- **Approach:** Replace candidate ordinal state with broker-issued attempt authorization and immutable attempt identities. The CE-owned host broker consumes the process-local one-use lease and starts the controller through private transport; direct profiled controller entry or model-visible authorization fails. Every configured and fallback attempt receives a unique artifact root for workspace, result, packet, authorization, job, transport, and cleanup evidence; fallback cites the terminal configured attempt and live consent grant directly. Legacy state enters a safety-only reader that may terminalize, restore, preserve for manual recovery, or clean but never dispatch, fallback, integrate, or copy authority.
- **Execution note:** Characterize current interruption, PID reuse, stale-state, integration, and cleanup paths before changing persisted controller state.
- **Patterns to follow:** CE Work's identity-proven workspace transactions, bounded detached jobs, state revision checks, terminal/integrated evidence, and controller-owned cleanup contracts.
- **Test scenarios:**
  - Controller initialization uses the frozen profile target even when live config changes after run begin.
  - Broker authorization is bound to the controller run, occurrence, role, instance, attempt, and target; changed, replayed, absent, or model-relayed authorization fails before workspace mutation or egress.
  - Old candidate-ordinal state is rejected with migration guidance and never interpreted as a new direct target.
  - Candidate-era state interrupted before egress, running, terminal-unintegrated, integration-pending, integrated, restored, and cleaned permits only its explicitly allowed safety reconciliation and never authorizes new execution.
  - Interruption before egress may recover the same frozen target; post-egress recovery cannot switch recipients without terminal, unintegrated isolation proof and fallback consent.
  - Approved fallback creates a fresh CE-default attempt without reusing configured-target workspace effects or identity.
  - Consent approved before a lock, lock before workspace creation, workspace before egress, live egress, terminal output, and pre-integration restart all obey the process-epoch fence; pre-egress states require a fresh invocation and post-egress states reconcile only.
  - Configured and fallback attempts cannot reuse or relabel attempt IDs, workspaces, results, packets, authorizations, jobs, transports, or cleanup evidence.
  - Stale result bytes, changed mutation base, dirty prior workspace, interrupted cleanup, duplicate fallback creation, and response-loss retry block or reconcile without duplicate dispatch.
  - Plugin/run loss permits reconciliation of already-started work but blocks authorization of a new profiled dispatch.
  - Active implementation profile overrides `work_engine_mode`, `work_engine_preferences`, and implementation-engine carriers; no-profile runs preserve current behavior.
- **Verification:** CE Work suites cover malformed/future/legacy state, selective process death, PID reuse, concurrent startup, bounded recovery, exact-once dispatch, attempt-scoped artifacts, and safe cleanup under the new direct-target protocol.

### U9. Migrate the Optimize durable controller

- **Goal:** Apply direct-target leases, strict identity, and root-run fallback consent to isolated optimization experiments and semantic judges.
- **Requirements:** R13-R18, R23-R28, R31-R33; KTD3, KTD6-KTD10, KTD12-KTD14, KTD16.
- **Dependencies:** U2, U3, U5.
- **Files:** `skills/ce-optimize/SKILL.md`, `skills/ce-optimize/references/controller-protocol.md`, `skills/ce-optimize/scripts/optimize-controller.py`, `tests/skills/ce-optimize-routing.test.ts`, affected Optimize controller and lifecycle tests.
- **Approach:** Give Optimize its own new-generation controller state and broker-issued attempt-authorization consumer rather than sharing CE Work's workspace model. Preserve experiment/judge isolation and worktree lease checks, quarantine candidate-era manifests during repository/worktree safety scans, and return terminal evidence to the host-owned run ledger without persisting bearer authority or run-wide consent.
- **Patterns to follow:** Optimize's current duplicate-attempt checks, worktree lease scan, experiment/judge role separation, and isolated result integration.
- **Test scenarios:**
  - Experiment and semantic-judge roles consume only leases bound to their exact role, instance, target, adapter posture, and root run.
  - Direct profiled controller entry, model-relayed authorization, changed broker fields, and replay fail before experiment or judge egress.
  - Active profile targets override Optimize legacy selectors, while no-profile behavior remains characterized.
  - Concurrent duplicate starts, response-loss retry, lease replay, and configured/fallback attempt collisions never execute twice.
  - Candidate-era or unreadable manifests that share a repository/worktree safety scope block new mutation until safety-only quarantine proves terminal cleanup.
  - Config mutation after run begin does not alter experiment or judge targets; plugin restart permits reconciliation only.
  - Approved fallback uses a fresh isolated attempt after per-attempt terminal/integration/worktree revalidation; headless, declined, stale, or unsafe state blocks.
- **Verification:** Optimize routing and controller suites prove new-generation state isolation, exact-once attempts, legacy quarantine, strict serving evidence, and safe root-run fallback behavior independently from CE Work.

### U7. Synchronize distribution, configuration examples, and vocabulary

- **Goal:** Ship byte-identical routing assets and user-facing documentation that describe only the new profile model and actual host support.
- **Requirements:** R1-R12, R29-R31, R34; KTD1, KTD6, KTD11-KTD12.
- **Dependencies:** U1-U6, U9.
- **Files:** `scripts/routing/sync-assets.ts`, generated routing assets under consumer `skills/*/`, `skills/ce-setup/references/config-template.yaml`, `.compound-engineering/config.local.example.yaml`, `docs/skills/configuration.md`, affected `docs/skills/*.md` pages, `README.md`, `CONCEPTS.md`, `docs/specs/opencode.md`, `tests/routing-assets-parity.test.ts`, `tests/real-plugin-conversion.test.ts`, `tests/skills/ce-setup-check-health.test.ts`.
- **Approach:** Run canonical synchronization after the protocol stabilizes; replace glossary definitions for execution profile and route binding with CE run profile, disposition, and fallback mode; document the strict migration, complete example profiles, no-profile compatibility, OpenCode-first capability, and unsupported-host diagnostic. Keep the two config examples byte-identical.
- **Patterns to follow:** Canonical-source/generated-copy ownership in AGENTS.md, config documentation parity rules, and real-plugin conversion tests that execute copied resolvers outside the checkout.
- **Test scenarios:**
  - Synchronizer write mode updates every consumer and check mode reports no drift.
  - Source and copied schema/protocol/catalog/resolver bytes match after installation and conversion.
  - Config bootstrap and health output accept the new profile shape, explain old-schema rejection, and never mutate user config automatically.
  - Documentation contains no remaining claim that profiles are candidate lists or bindings have `prefer`/`require` policy.
  - Native OpenCode is named as the trusted first-release adapter; other hosts are not advertised as supporting explicit profile selection.
  - Converted installs preserve no-profile operation, ignore configured defaults, and reject explicit profile selection before CE child or task egress without a private trusted adapter.
- **Verification:** Asset parity, real-plugin conversion, config-health tests, documentation search, and release validation agree on one grammar and support matrix.

### U8. Prove end-to-end lifecycle and behavioral restraint

- **Goal:** Validate the complete run-profile lifecycle across configuration, OpenCode invocation, nested dispatch, suppression, fallback, recovery, and reporting.
- **Requirements:** R1-R34; F1-F4; AE1-AE9; KTD1-KTD16.
- **Dependencies:** U1-U7, U9.
- **Files:** `tests/routing-resolver.test.ts`, `tests/opencode-native-routing-integration.test.ts`, `tests/skills/opencode-routing-adapter.test.ts`, `tests/skills/ce-routing-native-dispatch.test.ts`, `tests/fixtures/routing/behavioral/`, targeted behavioral-evaluation fixtures and scratch evidence.
- **Approach:** Add integration scenarios that cross the trusted hook, role-free root resolver, one native generic dispatch, one external/read-only adapter, CE Work, and Optimize. Exercise generation mismatch, one-use leases, concurrent fallback claims, lifecycle teardown races, and public diagnostic redaction. Use fresh-context skill evaluation for model judgment seams that deterministic tests cannot prove, especially token restraint, roster filtering, native Task bypass, semantic relabeling, and unsupported-host handling.
- **Test scenarios:**
  - Covers F1 / AE1. Explicit fast profile reaches nested research, review, and implementation roles from one frozen run while preserving ordinary arguments.
  - Covers F2 / AE2. Configured default applies when expected, and no-profile runs match current behavior across representative adapter families.
  - Covers AE3-AE4. Optional suppression is visible and deterministic; required suppression blocks before prompt loading.
  - Covers F3 / AE5. One approval covers concurrent and later eligible unavailability, with distinct configured and fallback receipts.
  - Covers F4 / AE6. Decline, cancel, prompt error, headless mode, unsafe post-egress state, and run loss all block without silent CE-default.
  - Covers AE7-AE9. Native unknown profiles and retired schema fail before prompt egress; unsupported-host guards consume the reserved token and stop before CE child or task egress with stable machine and human diagnostics.
  - Fresh-context adversarial fixtures quote `profile=fast` in plans, repository files, child prompts, and synthetic messages; none acquire routing authority.
  - Live OpenCode canary records requested and served model/effort identity for configured and CE-default paths without exposing private control state.
  - Interleaved same-session invocations, delayed hook completion, late consent responses, lease replay, controller restart, and cross-adapter concurrent failures cannot cross run epochs or dispatch twice.
  - Sentinel private paths, revisions, digests, handles, nonces, stderr, metadata, and raw values remain absent from every public diagnostic and receipt.
- **Verification:** Focused integration tests pass, behavioral evidence matches the authority and suppression contracts, and one broad suite confirms no unrelated CE workflow regression.

---

## Verification Contract

| Gate | Command or method | Proves | Applies after |
|---|---|---|---|
| Platform and rollback feasibility | `bun test tests/opencode-native-routing-integration.test.ts tests/routing-generation-rollback.test.ts` plus confirmation that the separate `opencode/` repository is unchanged | Native Question correlation, private broker transport, and pinned previous-release rejection without mutation | U0 before all production units |
| Schema and role catalog | `bun test tests/routing-config-contract.test.ts tests/routing-role-coverage.test.ts` | New grammar, atomic profile replacement, exhaustive suppressibility, retired-schema diagnostics | U1 |
| Resolver protocol | `bun test tests/routing-resolver.test.ts` | Run begin, generations, dispositions, dispatch leases, consent eligibility, receipts | U2 and later |
| OpenCode adapter | `bun test tests/skills/opencode-routing-adapter.test.ts tests/opencode-native-routing-integration.test.ts` | Trusted argument capture, run lifetime, one prompt, fallback and cleanup | U3 and later |
| Native dispatch contracts | `bun test tests/skills/ce-routing-native-dispatch.test.ts` | Roster-first resolution, prompt-load ordering, disabled-role backstop | U4 and later |
| Read-only adapters | `bun test tests/skills/read-only-routing-contract.test.ts` plus affected skill-specific suites | Direct target and consent behavior without weakening read-only or egress posture | U5 and later |
| CE Work controller | `bun test tests/skills/ce-work-unit-workspace.test.ts tests/skills/ce-work-cross-model-routes.test.ts` | Interruption, quarantine, attempt-scoped artifacts, exact-once recovery, and mutation safety | U6 and later |
| Optimize controller | `bun test tests/skills/ce-optimize-routing.test.ts` plus affected Optimize controller suites | Lease consumption, experiment/judge isolation, quarantine, and fallback safety | U9 and later |
| Generated assets | `bun run routing:sync` followed by `bun run routing:check` | Canonical routing assets are synchronized into every consumer | U7 |
| Conversion and distribution | `bun test tests/routing-assets-parity.test.ts tests/real-plugin-conversion.test.ts` | Converted skills are self-contained and preserve the support matrix | U7 and later |
| Behavioral skill evaluation | `skill-creator` fresh-context scenarios from U8 | Models consume only trusted profile state, filter rosters, and refuse unsupported authority | U8 |
| Native OpenCode live canary | Record configured-target and CE-default requested/served model and effort receipts without private control state | Concrete serving identity on the pinned native OpenCode host | U8 |
| Full deterministic suite | `bun test` | Repository-wide mechanical and behavioral-contract regression coverage | U8 |
| Release consistency | `bun run release:validate` | Plugin and marketplace metadata remain consistent | U7-U8 |
| Plugin schemas | `bun run plugin:validate` | Claude marketplace and plugin manifests remain strict-valid when the pinned CLI is available | U7-U8 |
| Diff hygiene | `git diff --check` | No whitespace or patch-format defects | Every unit and final |

Live host evidence is required before claiming concrete configured-model and fallback serving identity on native OpenCode.
Deterministic fake-host tests prove protocol behavior but do not substitute for a serving receipt.

---

## Definition of Done

- The Product Contract remains intact except for the confirmed OpenCode-first support correction recorded under Product Contract Preservation.
- U0-U9 are implemented in dependency order, and every unit's focused tests pass before the broad suite runs.
- U0 proves direct native Question correlation, private CE-plugin controller brokerage, and fail-closed previous-release readers without modifying OpenCode core or the separate `opencode/` repository.
- `routing.profiles` has one documented self-contained grammar with no candidate lists, route bindings, candidate ordinals, or per-entry policy.
- Every dispatch role is explicitly classified for suppressibility, and no disabled role can load a prompt or reach an adapter.
- Native OpenCode validates and freezes explicit/default/no-profile state at run begin, preserves remaining arguments, and keeps authority private; unsupported hosts ignore configured defaults and block explicit selection before CE child or task egress.
- Root run identity is role-free and invocation-bound; every wave, selected-roster capability, configured attempt, and fallback attempt derives one-use authority from it without replay.
- Configured execution, fallback consent, fallback use, decline/cancel/headless blocking, unsupported host, and lost context have stable redacted receipts and actionable diagnostics.
- Active profiles override legacy recipient controls; no-profile runs preserve characterized existing behavior.
- Read-only peers, CE Work, and Optimize retain their existing permission, egress, isolation, retry, and recovery guarantees under direct-target routing; durable controllers receive profiled authority only through the private CE-owned host broker.
- Candidate-era and hybrid config, snapshots, locks, handoffs, and controller state cannot authenticate or authorize new-generation execution; legacy state supports safety reconciliation only.
- Canonical and generated routing assets are synchronized, copied resolvers work outside the checkout, and config examples are byte-identical.
- Documentation and `CONCEPTS.md` use the reclaimed profile vocabulary and state the native OpenCode support boundary accurately.
- A native OpenCode live canary records redacted requested and served model/effort receipts for both configured-target and approved CE-default execution.
- Focused tests, `bun run routing:check`, `bun test`, `bun run release:validate`, available `bun run plugin:validate`, behavioral evaluation, and diff hygiene pass.
- Experimental or abandoned candidate-routing compatibility code introduced during implementation is removed from the final diff.

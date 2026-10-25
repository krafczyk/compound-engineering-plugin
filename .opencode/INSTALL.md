# Installing Compound Engineering for OpenCode

See the [OpenCode v1/v2 integration guide](../docs/integrations/opencode-v2.md) for the
current surface matrix, canonical routing/distribution metadata and qualification
boundary. Generic conversion remains v1-shaped and does not install the native v2
adapter. The chronological evidence below retains the exact earlier candidates.

For preserved OpenCode 1.x, add Compound Engineering to the `plugin` array in your global or project `opencode.json`:

```json
{
  "plugin": ["compound-engineering@git+https://github.com/EveryInc/compound-engineering-plugin.git"]
}
```

Restart OpenCode after changing the config. Native installation registers CE skills and commands; no Bun installer or generated skill copy is required. The package has isolated `server()` (v1 >= 1.18.29) and `setup()` (v2) branches. The legacy SDK, including its misleadingly named `@opencode-ai/sdk/v2` entry, is loaded only by `server()`; it is not a native v2 client.

## Preserved v1 routing

The v1 branch registers the host-owned `ce_task_prepare`/`ce_task` routing adapter directly. Its fixed package-owned Python wrapper imports canonical routing semantics without exposing host operations through generated skill resolvers. The adapter freezes each selected wave behind a process-local opaque handle and rejects duplicate preparation for the same turn/role/instance. Lost handles are not rehydrated. Configured external CE Work routes stay on CE Work's durable controller path and are accepted only after independent public config resolution matches the plugin's non-authoritative comparison identifiers. Omission blocks based on the parsed OpenCode host identity. Mixed native-to-external continuation blocks rather than skipping or reordering candidates. Converter-produced OpenCode skill trees do not include this native adapter or comparison handoff, so configured OpenCode selectors and OpenCode-origin external execution fail closed rather than claiming they ran.

## Native v2 registration, preparation and execution (U9-U12 implementation)

OpenCode 2.x uses `plugins` (plural). Qualify this candidate from the selected local
package root, rather than treating the unpinned upstream package as the MkChad port:

```json
{
  "plugins": ["/path/to/compound-engineering-plugin"]
}
```

This candidate's v2 branch requires the accepted MkChad U8 host domains: session environment and delivery, native subagent tracking, exact observation, reconciliation and retirement, plus synchronous `CommandEditor.has(name: string): boolean` at each replay position and the dedicated optional native capability `ctx.mkchad.projectText(callback)`. It also requires **`ctx.mkchad.subagentPermissions === true` before any CE registration or preparation**. Older hosts silently discard unknown child-rule fields; tracking presence and version equality do not prove this capability. The projection prerequisite is committed in the MkChad OpenCode fork at `7a0ffc22f7c7507f9f29ce19433c1a3a29fe1fb3`; the subsequent native child-permission prerequisite has its own qualified artifact identity below. Missing/non-callable domain methods, including `projectText`, a missing/false permission flag, or a missing/non-callable preceding subagent executor refuse before tools, skills or commands are added. Older hosts may accept ignored session hook names; CE checks function presence and never falls back to `session.hook("text.project", ...)`. A missing/non-callable command editor `has` produces `CE_V2_UNSUPPORTED_HOST` during transform admission and rolls back acquired registrations. There is no setup-time inventory fallback. Package versions alone do not satisfy these gates.

Native skill records retain their bundled names, descriptions, paths and bodies. `disable-model-invocation: true` disables automatic invocation; `user-invocable: false` or `slash: false` suppresses a slash command. Existing native skill IDs and prior commands are preserved on every registry replay: command presence is checked inside the synchronous transform, so a preceding transform may add or remove a command on reload. Native user-config command overrides keep their normal later precedence. Disposal removes CE transforms and their contributions without replacing existing user records. Commands expand through the invocation's explicit one-use `submission.prompt`, preserving attachments and delivery mode; a missing continuation refuses rather than submitting an internal replacement prompt.

Bundled skill-directory I/O failures reject setup with the directory path and original cause. Missing `SKILL.md` files and non-directory entries (`ENOENT`/`ENOTDIR`) are skipped; other per-file failures, including `EACCES` and `EIO`, reject with the skill path and cause instead of silently publishing a partial inventory. Setup rolls back every acquired registration in reverse order. If registration and rollback both fail, an `AggregateError` retains the registration error and cleanup aggregate; cleanup still attempts every disposal.

Both `ce_task_prepare` and `ce_task` are registered as direct callable names with `codemode: false`, including when native CodeMode is enabled. `ce_task` captures and tracks the preceding native subagent leaf; no second executor, permission authorizer or legacy SDK fallback is installed. `ce_task_prepare({role, instances})` returns JSON content containing `{handle, instances, kind}`. The role must be canonical and the ordered instance IDs nonempty, unique and safe. Native/OpenCode handles are process-local; snapshots, candidate locks, native permission inputs and model catalogs stay inside the host. Configured external preparation returns `handle: null` plus `external_comparison`, containing only `ce-opencode-external-handoff/v1` source revisions and per-instance binding digests for CE Work's existing durable controller. It is never executable through generic `ce_task`. Converted bundles have no native-v2 adapter claim. Scratch retirement is qualified below; current synchronized distribution guidance is in the integration guide. Complete migration parity requires the remaining plan gates.

Preparation reads `mkchad.delivery` before every operation and rechecks it after resolution. Only the retained accepted direct-bearing batch supplies task intent. Pending capture/admission, rejection and cancellation change no authority. Internal/synthetic batches preserve the previous direct generation; child inputs never supply direct origin. Each direct generation freezes one complete canonical settings snapshot and source revisions, reused by later role groups. A newer direct generation invalidates unused handles and duplicate-preparation reservations; a binding already consumed by the host-only preparation seam remains immutable. Model-visible handles cannot reconstruct it. Disposal invalidates handles and a native process restart has no recovered direct intent.

The carrier grammar remains a start-only `[[ce-routing-intent/v1 <base64url JSON>]]` line, targeting one canonical role or class with a data-only binding. Complete accepted originals, attachments and metadata stay frozen inside the adapter. Carrier-free input starts no grammar subprocess. Only leading control lines and authenticated native identities enter private grammar IPC, partitioned within the existing 262,144-byte request limit; canonical semantic signatures are merged across **every** partition before deciding whole-batch ambiguity. A control frame that cannot fit that envelope remains unchanged and confers no authority; ordinary product text and attachments have no new CE size restriction. Invalid, quoted and non-leading carriers remain byte-identical. Equal semantic carriers in one batch agree; incompatible valid carriers refuse all preparation with `CE_V2_INTENT_AMBIGUOUS` until fresh unambiguous direct input. Missing carriers use configuration/default behavior. Configured external preparation is allowed when the effective binding comes from configuration, including unrelated role/class carriers and matching `inherit`; a task-only external binding still refuses. A preferred task binding may preflight an external candidate as unavailable and advance in locked order to a later native/default candidate, without dispatching material externally.

CE owns one `mkchad.projectText` registration before native primary, automatic title, generate and compaction flattening/derivation. Its host-only `stripText(event, {signal})` preparation method returns `Promise<void>`. The event contains complete durable user `source: {messageID, text}` and transient editable `text`; sources provide correlation only, never carrier-parsing authority. Only remembered canonical consumed spans from authentic `mkchad.delivery` can be removed. Plain source and editable text must both match the complete accepted original exactly. Command source and editable text must each contain one unambiguous complete original argument occurrence: CE's prefix, exact single `$ARGUMENTS` overrides and surrounding templates are supported. Current prefix/suffix product edits survive; CE does not blindly overwrite earlier plugin edits with `source.text`. Altered/duplicated/positional argument transformations and missing exact spans remain unchanged. This retains v1's exact-input contract, not a promise for all command templates or arbitrary lossy inversion.

Native applies projection by its captured correspondence before title trimming and checkpoint recent-context derivation. Newly derived checkpoints and subsequent requests therefore consume clean accepted text while durable originals and attachments stay intact. The native AbortSignal flows through serialized intent/real resolver work; CE stages edits and rechecks activation, epoch and direct generation after awaited work before applying them. A new epoch clears remembered spans and unused handles; internal-only batches retain authority and same-epoch consumed spans. Rejection/interruption refuses the affected derivation without raw fallback. Registration rollback and disposal run in reverse ownership order and retain every cleanup error. **Explicit limits:** existing anonymous checkpoints are not scanned or retroactively repaired, and process restart does not reconstruct lost authority from stored history, draft IDs or model-visible options.

For response-loss retries, operator clients use the native `request: {id, retry?}` sink contract: reserve a stable ID on first submission, then repeat the exact original payload with `retry: true`. The U8 owner checks identity/payload/mode before hooks and first-admission-wins reconciliation; unknown or conflicting reuse refuses. CE does not create a weaker retry table or replay command expansion. The explicit one-use command continuation preserves the original direct input; internal plugin calls and model arguments cannot confer that origin. Resolver failure/cancellation creates no handle and permits an explicit same-generation preparation retry; successful duplicate role/instance preparation refuses. Preparation performs no native permission approval, provider call, execution settlement, receipt finalization or scratch deletion.

### Correlated native execution and receipts

`ce_task({role, instance, routing_handle, description, prompt})` consumes exactly
one matching prepared native/OpenCode binding. Configured routes require the
previously prepared selected-wave handle; missing, stale, substituted or consumed
handles refuse before child work. A top-level no-route or `ce-default` invocation
may omit preparation: v2 invokes the **actual captured native built-in**, rather
than the v1 native-Task handoff instruction or SDK child emulation. A top-level
default has no profile finalization; a default candidate inside a profile retains
its canonical attempt lock and prior history.

Every attempt retains the selected role/instance, snapshot/lock, parent/input/tool
identity, candidate ordinal and unchanged prompt/description digests. Execution
reads the then-current native delivery cursor and retains the prepared direct
fence, so internal-only promotion does not stale legitimate work. New direct input
before native consumption refuses; input arriving after dispatch does not rewrite
the consumed attempt. Model arguments carry no rules, candidates, serving claims
or reconstructed authority. Native parent authorization, depth, reference expansion,
placement, model switching, interruption and awaited child progress remain native.

Child Session rules are derived from the frozen native parent/general context:
retain ordered parent denies and `external_directory` rules, and append missing
general `todowrite`/`subagent` denies. Explicit general recursion/todo rules are
respected. The general-plus-parent permission union is preparation evidence, not
the derived child ruleset. Native authorization still evaluates the general rules
before those Session rules. The `ce_task` catalog permission is `subagent`, so a
child's native recursion deny hides that CE alias too. Current v2 config rejects
legacy `experimental.primary_tools`; existing deny rules remain in the derived
array, and this adapter does not introduce a parallel legacy config interpreter.

Routed selectors resolve only against the frozen installed, enabled model catalog;
omission prefers the general agent's configured model, then the parent model.
Requested effort must be an advertised native variant. Unsupported route selectors,
missing/ambiguous models or unavailable variants are canonical preflight failures.
Preferred policy may advance in order with complete lock-bound prior history;
required policy blocks. Configured native-to-external continuation returns
`MIXED_ADAPTER_CONTINUATION_UNSUPPORTED`, without handing partial attempt history
to another executor or skipping a recipient.

Native provider completion, background return, cancellation acknowledgment and
visible terminal status are not settlement. CE polls only exact native ownership,
bounded by 40 observations at 50 ms intervals. Unknown/unsettled attempts return
an explicit refusal, retain in-flight identity, and block fallback. The host-only
execution owner's `reconcile(requestID)` reads retained facts without dispatch,
wake, finalization or restoring consumed handles. It may persist cleanup proof,
delete owned scratch and acknowledge the exact settled native receipt. Unload
invalidates dispatch; unresolved consumed ownership remains retained for cleanup-only
recovery rather than being prematurely retired or deleted.

Only the exact settled Job/drain's completed non-error assistant evidence supplies
serving provider/model/variant and owner output. Worker text, requested selectors,
metadata and latest-history scans supply no serving truth. Canonical finalization
returns the redacted profile receipt; required mismatches/missing identity block,
and a preferred completed assistant with absent variant evidence may be explicitly
`accepted_unverified`. Physical provider remains `unverified`. Shared-checkout
dispatched work has no adapter isolation/discard proof: settled failure or identity
mismatch therefore blocks post-egress fallback with `RETRY_UNSAFE`.

Successful `ce_task` returns native owner text as `content`, plus metadata carrying
role/instance, child Session ID, exact execution reference/generations/serving and,
for profiles, the canonical route receipt. Awaited preparing/settling progress carries
role/instance and read-only correlation, never completion authority. Native errors
retain their original Cause. A lost native return may be recovered from the exact
settled owner without another dispatch; interrupted/unloaded callers cannot accept
a late result. The historical U11 boundary did not allocate scratch or acknowledge
native retention. The U12 implementation below adds execution-scoped ownership;
its installed qualification is recorded below.

### U12 private scratch and cleanup-only recovery (qualified native candidate)

The current v2 implementation additionally requires **`mkchad.subagentScratch ===
true`**, native `storage.get/set/remove/scan` and abortable `event.subscribe` before
registration/execution. The qualified native prerequisite is compiled overlay
`cc244c8cd9827299deaa938ba62c53e4f25b119c`, executable SHA-256
`4f9bc8212c1afeca2be8387b72f8380b94fb4e951e4c140eef8eacfa5ac57897`; the earlier
U11 artifact does not gain scratch support from version equality. See
`u12/native-scratch/coordinator-acceptance.json` for its passing Core/Plugin/root
gates, exact artifact and installed native proof.

At the trusted binding callback, CE rechecks parent placement and reads that
Session's effective environment to select its temp parent, falling back to OS temp
only when TMPDIR is absent. An invalid/nonexistent declared parent refuses. It
creates a private effective-UID namespace and unique mode-0700 allocation, with a
mode-0600 no-overwrite ownership marker. Shared/symlink/wrong-owner namespaces
refuse rather than being repaired. Native `child.scratch` owns TMPDIR/TMP/TEMP
inheritance/restoration in the exact child Scope; CE copies no ambient environment
or credentials into its cleanup ledger. Native leaves still own cwd/permissions,
admission, background resources and cancellation.

Native plugin KV retains only versioned allocation proof, exact binding/correlation,
captured reference/generations and cleanup stage. It excludes prompts, environment
contents, owner output and executable handles. Unknown, unsettled, active, retained,
malformed/future or substituted facts cannot authorize deletion. A locally proven
unsubmitted allocation can be removed without native acknowledgment. For dispatched
work, exact settled released/unapplied scratch state is persisted before deleting
only the owned allocation; exact native retirement follows deletion. A deletion
certificate survives response loss, so a later acknowledgment retry does not delete
again. Native unknown can finish bookkeeping only after that certified deletion,
never authorize a new deletion. Cleanup failure retains metadata and refuses unsafe
retry/fallback. Active consumers keep their output evidence until finalization.

One scoped event subscription expires unused deleted/moved Session handles and
triggers read-only reconciliation. A scoped one-second timer advances recovery
through at most 64 records per pass; existing 256-record storage capacity refuses
additional allocation. These are cleanup scans, not worker execution polls. Disposal
stops/joins owned listeners and cleanup operations; native consumed executions are
not plugin-owned subprocesses. Reload/restart may transfer only cleanup certificates
and reconciliation identities, never routing snapshots/handles or dispatch authority.

Focused retirement/execution/registration/intent tests passed **129 tests**. Actual
installed cases establish private temp/env/cwd inheritance and retirement, held
background lifetime, cancellation without fallback, unused-handle invalidation on
location reload, child deletion after resource closure, and active-reload cleanup
transfer. The earlier activation-freshness blocker was a **fixture listener
collision**: native replacement setup can overlap the old activation's disposal,
so one fixed Unix socket produced EADDRINUSE in the replacement observer. Two
authorized diagnostics recorded distinct activation/module/location identities;
per-activation sockets and atomic fixture discovery then confirmed fresh activation
and cleanup. No CE/native runtime change was needed for that repair.

**U12 is accepted for the recorded native Linux x64 candidate boundary.** Fresh
installed attempt `i08/proof.json` passed **9 cases with 34 synthetic provider
requests and no provider errors**, including actual active-reload cleanup transfer,
child deletion, native stop/restart, old-handle refusal and no automatic provider
work for idle sessions after restart. Every captured process is terminal;
state/pending/control are absent and cleanup errors are empty. The driver enforces
one stop attempt per managed generation; it does not replay an uncertain mutation.

Restart readiness explicitly boots the exact project's services with a scoped
read before waiting for the observer, then matches its backend PID to authenticated
info from the newly started service. Global `/api/info` alone does not activate
location plugins. The omitted scoped boot caused the preserved i07 fixture failure;
correcting that fixture required no CE/native runtime change.

`u12/ce-retirement/reload-diagnostic-disposition.md`, `installed-attempts.md` and the
current reload/stop disposition retain all failed attempts and limits. In particular,
i03 and diagnostic d02 had incomplete stop responses with retained fixture
state/control despite terminal captured processes; later clean teardown does not
erase those failures. i06's inherited finally block repeated a failed stop; that
unwanted replay remains recorded. The guarded i08 run completed the full restart
case without replay. Two separately authorized instrumented broker diagnostics each
stopped successfully (337 ms and 288 ms, one SIGTERM helper call); the earlier
incomplete stop response was **not reproduced or causally fixed**. Those private
instrumented Java copies were not used for i08 or committed as product code.

The independent current mechanical run passed **3,198 tests, 0 failures**, 19,733
assertions across 116 files using the established heartbeat-1 / 20-second test
profile. Release validation and both strict manifests passed with pinned Claude
2.1.175. Runtime/test bytes remain identical to the full-verified source and the
actual installed package; later changes are qualification documentation only.
`u12/ce-retirement/coordinator-acceptance.json` and `final-acceptance.md` bind these
gates and i08 separately from the immutable blocked ledgers. Unknown/unfinished
restart ownership is covered by deterministic domain fixtures, not an installed
auto-resume-policy claim. Physical-provider qualification and migration parity
beyond U12 remain outside this evidence; distribution synchronization is U13.

To pin a release, add a tag. Replace `X.Y.Z` with the release you want — see the [releases page](https://github.com/EveryInc/compound-engineering-plugin/releases) for available tags:

```json
{
  "plugin": ["compound-engineering@git+https://github.com/EveryInc/compound-engineering-plugin.git#compound-engineering-vX.Y.Z"]
}
```

## Local Development

From this checkout, point OpenCode 1.x at the package path (use the v2 spelling above for OpenCode 2.x):

```json
{
  "plugin": ["/path/to/compound-engineering-plugin"]
}
```

Restart OpenCode after changing the package source.

Both the repository root and its `.opencode` package root resolve the same dual definition. Installed-loader qualification is scoped to the selected native host binaries; it does not authorize live configuration changes or establish later routing parity.

### Qualified candidate

U9 was verified with preserved `1.18.35-mkchad.2` and the presence-capable v2 host
commit `4361bbed17bc2c9e85bf91e1cac5e3ae42a9a19c` (`2.0.26-mkchad.0`). Both
package roots passed installed-loader checks. The v2 checks used managed TLS,
direct CodeMode tool calls, command-origin delivery and actual command reloads:
a newly added preceding command executed without provider work, its removal
restored CE registration, and later user-config overrides retained precedence.

The qualified v2 tarball SHA-256 is
`3150628972dc03ac100defbbe1dd2449996e5840a01b372c923ec5138853038c`; its executable
SHA-256 is `fc51565fc1a7848d85eb429f5a63d489d2e8692cdbcab2810fe2001723d1e756`.
These identities scope the result more narrowly than a version label. The U9 final
credential-free mechanical run passed 3,087 tests with
`CROSS_MODEL_HEARTBEAT_SECS=1 bun test --timeout 20000`; release validation and
both repository-pinned strict plugin validators also passed. The heartbeat/test
budget is an explicit fixture profile, not a production heartbeat-lifecycle fix.

U10 uses the projection-capable host committed at
`7a0ffc22f7c7507f9f29ce19433c1a3a29fe1fb3`, compiled from native working tree
`85b260e7f8cfc0f29656c1e26c9b2b6fa111e218`; its final commit changes qualification
prose only. Its tarball SHA-256 is
`dfae73e25ebd9e8bf492fa86ffc1a8a61518f384d7b697ed4a416d86589663f3` and executable
SHA-256 is `315d5dcff6b094854d7bd8db654b58a061cf80e10ec18751b9b915abeece4e91`.

Coordinator qualification of the actual CE package passed **23 managed-TLS cases
with 73 deterministic local provider requests and no provider errors**. It covers
delivered authority, queue/cancellation isolation, strict and first-admission-wins
retries, equal/incompatible steer batches, fresh recovery, original command
continuation, invalid/quoted/internal/child/attachment controls and restart authority
loss. Accepted carriers are absent from automatic initial title, persisted new
checkpoint recent text and later primary/generate requests; original durable input
and large ordinary text/inline attachments remain intact. At U10 acceptance,
`ce_task` remained staged and created no routed worker. All captured processes are terminal and managed
state, pending state and control are absent, with no cleanup errors.

The final affected group passed 236 tests. The full credential-free suite passed
**3,143 tests, 0 failures** across 114 files using
`CROSS_MODEL_HEARTBEAT_SECS=1 bun test --timeout 20000`; release validation and both
strict manifests passed the repository-pinned Claude validator. Final qualification
prose is the only difference from the verified and installed CE source snapshot.

Evidence is retained under `/data1/matthew/mkchad-v1-v2/u10/`, including
`projection-consumer-c02/proof.json` and `coordinator-verification.json`.
The first coordinator installed attempt hit the previously observed TLS read-close
failure; it remains failed and unattributed in `coordinator-transport-disposition.md`.
The separate passing run establishes scoped qualification, not a transport fix.
Title regeneration and held activation unload have native/unit coverage rather
than installed proof here; installed compaction uses the deterministic summary
provider. V1 loading retains the U9 evidence above and current import-isolation
regressions. These are historical U10 results; U11's new execution evidence is
recorded separately. No live activation or publication is implied.

U11 requires the child-permission-capable native overlay
`f15e1ec99bec577eb0d15380b7bfb80e9e13ddd7`, based on native commit
`7a0ffc22f7c7507f9f29ce19433c1a3a29fe1fb3`. Its local tarball SHA-256 is
`fbec2fe574adc3fe80368a84f502fd8f77985abaa5c414a7fb850967ee1d7fa8` and installed
binary SHA-256 is
`b2a73e9c46075c0154aa3051f0a6b858eba72dfe46b6f22aaf1106ecfae8c6a8`.
The native prerequisite's separate acceptance is under
`/data1/matthew/mkchad-v1-v2/u11/native-permissions/final-acceptance.md`.

Actual CE installed proof `u11/ce-execution/e02/proof.json` passed **9 managed-TLS
cases with 28 deterministic local provider requests and no provider errors**.
It covers the actual package's required-route native execution, reference expansion,
derived rules/native-plus-CE catalog filtering, exact serving/settlement, ordered
preflight fallback, real built-in default/general model preference, missing-handle
refusal, post-egress host-observed model mismatch without fallback, interruption,
and a completed assistant while an actual native background Shell resource is held.
That resource case accepts only after exact closure. Captured processes are terminal;
managed state/pending/control are absent and cleanup errors are empty. The first
installed attempt remains failed because its fixture expected HTTP 204 instead of
the native interrupt response's HTTP 200; `installed-attempts.md` preserves its
disposition. Coordinator source verification passed **3,175 tests with zero failures**
across 115 files, using the established heartbeat-1 / 20-second fixture profile,
plus release validation and both strict manifests with pinned Claude 2.1.175.
`u11/ce-execution/coordinator-verification.json` binds the final source, installed
package bytes and native artifact. Only final qualification prose differs from
the verified source; this does not relabel the tested tree or complete U12-U13.

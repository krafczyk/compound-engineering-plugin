# Installing Compound Engineering for OpenCode

For preserved OpenCode 1.x, add Compound Engineering to the `plugin` array in your global or project `opencode.json`:

```json
{
  "plugin": ["compound-engineering@git+https://github.com/EveryInc/compound-engineering-plugin.git"]
}
```

Restart OpenCode after changing the config. Native installation registers CE skills and commands; no Bun installer or generated skill copy is required. The package has isolated `server()` (v1 >= 1.18.29) and `setup()` (v2) branches. The legacy SDK, including its misleadingly named `@opencode-ai/sdk/v2` entry, is loaded only by `server()`; it is not a native v2 client.

## Preserved v1 routing

The v1 branch registers the host-owned `ce_task_prepare`/`ce_task` routing adapter directly. Its fixed package-owned Python wrapper imports canonical routing semantics without exposing host operations through generated skill resolvers. The adapter freezes each selected wave behind a process-local opaque handle and rejects duplicate preparation for the same turn/role/instance. Lost handles are not rehydrated. Configured external CE Work routes stay on CE Work's durable controller path and are accepted only after independent public config resolution matches the plugin's non-authoritative comparison identifiers. Omission blocks based on the parsed OpenCode host identity. Mixed native-to-external continuation blocks rather than skipping or reordering candidates. Converter-produced OpenCode skill trees do not include this native adapter or comparison handoff, so configured OpenCode selectors and OpenCode-origin external execution fail closed rather than claiming they ran.

## Staged native v2 registration and preparation (U9-U10)

OpenCode 2.x uses `plugins` (plural). Qualify this candidate from the selected local
package root, rather than treating the unpinned upstream package as the MkChad port:

```json
{
  "plugins": ["/path/to/compound-engineering-plugin"]
}
```

This candidate's v2 branch requires the accepted MkChad U8 host domains: session environment and delivery, native subagent tracking, exact observation, reconciliation and retirement, plus synchronous `CommandEditor.has(name: string): boolean` at each replay position and the dedicated optional native capability `ctx.mkchad.projectText(callback)`. The projection-capable prerequisite is committed in the MkChad OpenCode fork at `7a0ffc22f7c7507f9f29ce19433c1a3a29fe1fb3`. Missing/non-callable domain methods, including `projectText`, or the preceding native subagent executor refuse before tools, skills or commands are added. Older hosts may accept ignored session hook names; CE checks function presence and never falls back to `session.hook("text.project", ...)`. A missing/non-callable command editor `has` produces `CE_V2_UNSUPPORTED_HOST` during transform admission and rolls back acquired registrations. There is no setup-time inventory fallback. Package versions alone do not satisfy this gate; the earlier presence-only host is insufficient for this consumer.

Native skill records retain their bundled names, descriptions, paths and bodies. `disable-model-invocation: true` disables automatic invocation; `user-invocable: false` or `slash: false` suppresses a slash command. Existing native skill IDs and prior commands are preserved on every registry replay: command presence is checked inside the synchronous transform, so a preceding transform may add or remove a command on reload. Native user-config command overrides keep their normal later precedence. Disposal removes CE transforms and their contributions without replacing existing user records. Commands expand through the invocation's explicit one-use `submission.prompt`, preserving attachments and delivery mode; a missing continuation refuses rather than submitting an internal replacement prompt.

Bundled skill-directory I/O failures reject setup with the directory path and original cause. Missing `SKILL.md` files and non-directory entries (`ENOENT`/`ENOTDIR`) are skipped; other per-file failures, including `EACCES` and `EIO`, reject with the skill path and cause instead of silently publishing a partial inventory. Setup rolls back every acquired registration in reverse order. If registration and rollback both fail, an `AggregateError` retains the registration error and cleanup aggregate; cleanup still attempts every disposal.

Both `ce_task_prepare` and `ce_task` are registered as direct callable names with `codemode: false`, including when native CodeMode is enabled. `ce_task` captures and tracks the preceding native subagent leaf; no second executor, permission authorizer or legacy SDK fallback is installed. **U10 adds preparation only:** `ce_task_prepare({role, instances})` returns JSON content containing `{handle, instances, kind}`. The role must be canonical and the ordered instance IDs nonempty, unique and safe. The opaque handle is process-local; snapshots, candidate locks, native permission inputs and model catalogs stay inside the host. `ce_task` still fails with `CE_V2_ROUTING_NOT_READY` before consuming a handle, creating a child or claiming completion. Settled execution/fallback/receipts (U11) and scratch retirement (U12) must land before v2 routing is operational. Converted bundles have no native-v2 adapter claim.

Preparation reads `mkchad.delivery` before every operation and rechecks it after resolution. Only the retained accepted direct-bearing batch supplies task intent. Pending capture/admission, rejection and cancellation change no authority. Internal/synthetic batches preserve the previous direct generation; child inputs never supply direct origin. Each direct generation freezes one complete canonical settings snapshot and source revisions, reused by later role groups. A newer direct generation invalidates unused handles and duplicate-preparation reservations; a binding already consumed by the host-only preparation seam remains immutable. Model-visible handles cannot reconstruct it. Disposal invalidates handles and a native process restart has no recovered direct intent.

The carrier grammar remains a start-only `[[ce-routing-intent/v1 <base64url JSON>]]` line, targeting one canonical role or class with a data-only binding. Complete accepted originals, attachments and metadata stay frozen inside the adapter. Carrier-free input starts no grammar subprocess. Only leading control lines and authenticated native identities enter private grammar IPC, partitioned within the existing 262,144-byte request limit; canonical semantic signatures are merged across **every** partition before deciding whole-batch ambiguity. A control frame that cannot fit that envelope remains unchanged and confers no authority; ordinary product text and attachments have no new CE size restriction. Invalid, quoted and non-leading carriers remain byte-identical. Equal semantic carriers in one batch agree; incompatible valid carriers refuse all preparation with `CE_V2_INTENT_AMBIGUOUS` until fresh unambiguous direct input. Missing carriers use configuration/default behavior. Configured external preparation is allowed when the effective binding comes from configuration, including unrelated role/class carriers and matching `inherit`; task-selected external bindings still refuse. Execution remains U11 scope.

CE owns one `mkchad.projectText` registration before native primary, automatic title, generate and compaction flattening/derivation. Its host-only `stripText(event, {signal})` preparation method returns `Promise<void>`. The event contains complete durable user `source: {messageID, text}` and transient editable `text`; sources provide correlation only, never carrier-parsing authority. Only remembered canonical consumed spans from authentic `mkchad.delivery` can be removed. Plain source and editable text must both match the complete accepted original exactly. Command source and editable text must each contain one unambiguous complete original argument occurrence: CE's prefix, exact single `$ARGUMENTS` overrides and surrounding templates are supported. Current prefix/suffix product edits survive; CE does not blindly overwrite earlier plugin edits with `source.text`. Altered/duplicated/positional argument transformations and missing exact spans remain unchanged. This retains v1's exact-input contract, not a promise for all command templates or arbitrary lossy inversion.

Native applies projection by its captured correspondence before title trimming and checkpoint recent-context derivation. Newly derived checkpoints and subsequent requests therefore consume clean accepted text while durable originals and attachments stay intact. The native AbortSignal flows through serialized intent/real resolver work; CE stages edits and rechecks activation, epoch and direct generation after awaited work before applying them. A new epoch clears remembered spans and unused handles; internal-only batches retain authority and same-epoch consumed spans. Rejection/interruption refuses the affected derivation without raw fallback. Registration rollback and disposal run in reverse ownership order and retain every cleanup error. **Explicit limits:** existing anonymous checkpoints are not scanned or retroactively repaired, and process restart does not reconstruct lost authority from stored history, draft IDs or model-visible options.

For response-loss retries, operator clients use the native `request: {id, retry?}` sink contract: reserve a stable ID on first submission, then repeat the exact original payload with `retry: true`. The U8 owner checks identity/payload/mode before hooks and first-admission-wins reconciliation; unknown or conflicting reuse refuses. CE does not create a weaker retry table or replay command expansion. The explicit one-use command continuation preserves the original direct input; internal plugin calls and model arguments cannot confer that origin. Resolver failure/cancellation creates no handle and permits an explicit same-generation preparation retry; successful duplicate role/instance preparation refuses. Preparation performs no native permission approval, provider call, execution settlement, receipt finalization or scratch deletion.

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
and large ordinary text/inline attachments remain intact. `ce_task` remains staged
and creates no routed worker. All captured processes are terminal and managed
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
regressions. Execution, ordered fallback, serving receipts and scratch retirement
remain U11-U12, with no live activation or publication implied.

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

## Staged native v2 registration (U9)

OpenCode 2.x uses `plugins` (plural). Qualify this candidate from the selected local
package root, rather than treating the unpinned upstream package as the MkChad port:

```json
{
  "plugins": ["/path/to/compound-engineering-plugin"]
}
```

This candidate's v2 branch requires the accepted MkChad U8 host domains: session environment and delivery, native subagent tracking, exact observation, reconciliation and retirement, plus synchronous `CommandEditor.has(name: string): boolean` at each replay position. The presence-only host prerequisite is committed in the MkChad OpenCode fork at `4361bbed17bc2c9e85bf91e1cac5e3ae42a9a19c`; it returns no definition or executor. Missing domain methods or the preceding native subagent executor refuse before additions. A missing/non-callable command editor `has` produces `CE_V2_UNSUPPORTED_HOST` during transform admission and rolls back acquired skill/tool registrations. There is no setup-time inventory fallback. Package versions alone do not satisfy this gate. The earlier U8 installed binary lacks `has`; a new compiled and installed qualification remains pending, and source tests do not establish installed support.

Native skill records retain their bundled names, descriptions, paths and bodies. `disable-model-invocation: true` disables automatic invocation; `user-invocable: false` or `slash: false` suppresses a slash command. Existing native skill IDs and prior commands are preserved on every registry replay: command presence is checked inside the synchronous transform, so a preceding transform may add or remove a command on reload. Native user-config command overrides keep their normal later precedence. Disposal removes CE transforms and their contributions without replacing existing user records. Commands expand through the invocation's explicit one-use `submission.prompt`, preserving attachments and delivery mode; a missing continuation refuses rather than submitting an internal replacement prompt.

Bundled skill-directory I/O failures reject setup with the directory path and original cause. Missing `SKILL.md` files and non-directory entries (`ENOENT`/`ENOTDIR`) are skipped; other per-file failures, including `EACCES` and `EIO`, reject with the skill path and cause instead of silently publishing a partial inventory. Setup rolls back every acquired registration in reverse order. If registration and rollback both fail, an `AggregateError` retains the registration error and cleanup aggregate; cleanup still attempts every disposal.

Both `ce_task_prepare` and `ce_task` are registered as direct callable names with `codemode: false`, including when native CodeMode is enabled. `ce_task` captures and tracks the preceding native subagent leaf; no second executor, permission authorizer or legacy SDK fallback is installed. **U9 is registration only:** both tools fail with `CE_V2_ROUTING_NOT_READY`, without issuing handles, authorizing children, executing workers or deleting scratch. Delivered carrier interpretation and frozen handles (U10), settled execution/fallback/receipts (U11), and actual scratch retirement (U12) must land before v2 routing is operational. Converted bundles have no native-v2 adapter claim.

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
These identities scope the result more narrowly than a version label. The final
credential-free mechanical run passed 3,087 tests with
`CROSS_MODEL_HEARTBEAT_SECS=1 bun test --timeout 20000`; release validation and
both repository-pinned strict plugin validators also passed. The heartbeat/test
budget is an explicit fixture profile, not a production heartbeat-lifecycle fix.

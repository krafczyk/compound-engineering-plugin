# OpenCode v1/v2 integration and qualification

CE ships one native package with separate `server()` and `setup()` entrypoints.
Native host capabilities decide whether routing can run. The CE release version,
legacy SDK version, native host version and converted file format are separate
identities.

## Supported surfaces

| Surface | Configuration / API | Routing contract |
| --- | --- | --- |
| Preserved native v1 | `plugin`, `server()` (v1 >= 1.18.29); legacy plugin/SDK pins `1.18.9` | Native package owns preparation, SDK child execution and receipts; default returns the native Task handoff instruction |
| Qualified MkChad native v2 | `plugins`, `setup()`; native Promise domains, no legacy SDK client | Native package wraps the preceding actual `subagent` leaf, including defaults; exact execution/resource settlement gates output, fallback and scratch retirement |
| Generic `--to opencode` conversion | V1-shaped config, Markdown agents/commands, portable skills, optional legacy hook plugin | No native CE adapter or external comparison handoff; generated resolvers cannot authenticate OpenCode direct intent |
| Upstream/older/mixed native v2 without required capabilities | Unsupported | Refuses with `CE_V2_UNSUPPORTED_HOST` at registration/admission, or an explicit operation refusal before affected work; no SDK emulation or silent downgrade |

Use the selected local CE package root for the v2 candidate:

```json
{
  "plugins": ["/path/to/compound-engineering"]
}
```

The repository root and `.opencode` package root export the same dual definition.
V1 uses the singular `plugin` key instead. Restart the host after changing package
selection. See [installation details](../../.opencode/INSTALL.md) for preserved
v1 installation/pinning examples and historical qualification records. This candidate
configuration does not select or authorize a live installation.

### Generic conversion is not native v2 installation

The converter retains v1 imports (`@opencode-ai/plugin`'s `Plugin`), hook names
and permission names, including `task`; it does not map these to v2 domains or
`subagent`. The legacy SDK `/v2` entry is also not a native v2 client. Do not load
converted hooks/config as a qualified native-v2 package or mechanically rename
keys to claim compatibility. There is no supported converted-v2 mapping in this
release; native v2 uses `setup()` instead.

Converted trees contain no `compound-engineering.js`, routing adapter, retirement
module or package-owned Python host wrapper. Portable routing assets describe the
host boundary; they do not install it. Absent `ce_task`, configured OpenCode
candidates are unavailable before egress. OpenCode-origin external CE Work execution
also refuses without the native comparison handoff. Other harness resolvers retain
their existing public contracts. Reinstall replaces only managed assets and
deep-merges config, preserving unrelated user plugins/config and user-managed paths.

## Native v2 capability and execution contract

Setup requires callable native skill/command/tool transforms and command listing;
MkChad `projectText`, `environment`, `delivery`, `trackSubagent`, `observeSubagent`,
`reconcileSubagent` and `retireSubagent`; storage `get/set/remove/scan`; abortable
`event.subscribe`; and both `mkchad.subagentPermissions === true` and
`mkchad.subagentScratch === true`. Each command replay requires synchronous
`CommandEditor.has`, and each tool replay must capture a callable preceding
`subagent.execute`. Preparation also needs native `session.get`, `agent.list` and
`model.list`. Missing capabilities cannot be replaced by version equality, ignored
hook names, a generated asset, model text or stored history.

- **Registration:** Both CE tools have `codemode: false`; `ce_task` uses permission
  `subagent`. Existing native skills and preceding commands survive replay; later
  user-config overrides retain precedence. Failure rolls back acquired registrations
  in reverse order and retains cleanup causes.
- **Authority:** Only accepted delivered direct-bearing batches supply intent. A
  queued, rejected, cancelled, synthetic or child input cannot replace it. Incompatible
  carriers refuse preparation until fresh unambiguous input. Commands use one explicit
  submission continuation. New direct generations expire unused handles; consumed
  role/instance/candidate snapshots stay frozen. Restart never rehydrates handles.
- **Prompt fidelity:** Native leaves own reference/attachment expansion and child
  placement. Projection removes only remembered consumed carrier spans correlated to
  complete originals before primary/title/generate/compaction derivation. Durable
  originals/attachments survive; ambiguous edits and old checkpoints are not repaired
  from history.
- **Permissions/selectors:** Native parent authorization and depth checks remain
  native. Derived child rules retain ordered parent denies and `external_directory`,
  respect explicit general recursion/todo rules and append missing denies. V2 uses
  `subagent`, not v1 `task` or `experimental.primary_tools`. Frozen installed/enabled
  model catalogs qualify model/advertised variant selectors; omission prefers the
  general model, then parent. A candidate `route` selector is unsupported.
- **Execution waiting:** The native `subagent` leaf returns after background
  admission, not after its child finishes. CE keeps waiting while exact retained
  native facts report `running`; cancellation or plugin unload stops that wait
  without granting settlement or starting another worker. Normal child execution
  does not spend the short resource-closure grace period. Unknown ownership or
  non-running work still has the bounded settlement check budget.
- **Settlement/serving:** Exact parent/input/tool/child/execution generations and
  resource closure are required, not provider completion, background return or abort
  acknowledgment. Only the exact settled Job/drain's completed non-error assistant
  supplies output and serving provider/model/variant. Physical provider is unverified.
  Unknown work blocks fallback. Shared-checkout post-egress failures/mismatches have
  no discard/isolation proof and block with `RETRY_UNSAFE`.
- **Scratch/recovery:** Native child Scope owns temp-variable inheritance/restoration;
  CE owns private allocations and cleanup certificates. Unknown, active, malformed,
  future or substituted facts cannot authorize deletion. Released/unapplied exact
  scratch facts precede dispatched allocation deletion, which precedes native retirement.
  Locally proven unsubmitted allocations need no native acknowledgment. A lost
  acknowledgment retries bookkeeping, not deletion. Reload/restart transfers cleanup
  proof only; reconciliation cannot dispatch, wake work or restore authority.

External preparation remains an exact `ce-opencode-external-handoff/v1` comparison
of source revisions and per-instance canonical binding digests, not a recipient
selector. CE Work independently resolves public configuration and compares exactly.
Crossing between that durable controller and the process-local native adapter later
in a candidate list is unsupported; neither skips nor reorders candidates.

## Distribution metadata

`component.json` retains release-owned CE `3.20.0`. Its `tested-opencode-sdk`
relationship remains the literal legacy `1.18.9` dependency baseline.
`tested-opencode-native-v2` separately records the literal `2.0.26-mkchad.0` host
baseline. A `tested-with` relationship is neither a dependency request nor capability
attestation; exact artifact evidence and runtime checks still apply.

Canonical `scripts/routing/protocol-schema.json` and every synchronized consumer
retain `ce-routing/v1` (the CE protocol, not an OpenCode version):

- Existing `opencode_tested_sdk_version`, `opencode_capability_preflight` and
  `opencode_prompt_reference_capability` describe preserved v1.
- `opencode_native_v2` describes `entrypoint`, `tested_host_version`,
  `sdk_dependency` (false), `native_subagent`, `permission`, `direct_tools`, required
  true capability flags, callable `required_methods`, `replay_requirements` and
  `preparation_methods`. Its `intent_authority`, `serving_authority`, `settlement`
  and `cleanup_protocol` name the native ownership contracts above.
- `opencode_converted_bundle` declares `config_family: "v1"`,
  `native_adapter: false` and `native_v2_mapping: false`.
- The private `native_host_wrapper.actions` includes `v2_delivery_intent` alongside
  resolution/finalization. Public CLI operations are unchanged; generated resolvers
  cannot call this host operation or reuse its snapshots as authority.

These fields document implemented contracts; they do not enable a feature, select
a model or authorize execution. Release validation checks both package roots'
legacy dependency pins and both component baselines. Synchronize consumers with
`bun run routing:sync`; do not edit their generated copies.

## Qualification boundary

The accepted U9-U12 evidence is historical evidence for exact native candidates,
not an assertion that U13's later prose was behaviorally evaluated:

| Identity / proof | Recorded boundary |
| --- | --- |
| CE implementation | `4455bc26f1beb2593def6608e31d1b5ea3c1ed06`; U12 qualification prose through `fc078d6062810dd063b52953800d3fb11e7934a1` |
| Native prerequisite committed source | `1d55aef29b` (tree `a6c2a5f92a19d8c4a2f98581cc7c8feec6906dcb`) |
| Actual compiled native overlay | `cc244c8cd9827299deaa938ba62c53e4f25b119c`; source commit and compiled tree are distinct |
| Installed executable SHA-256 | `4f9bc8212c1afeca2be8387b72f8380b94fb4e951e4c140eef8eacfa5ac57897` |
| U12 installed CE i08 | 9 managed-TLS cases, 34 synthetic provider requests, exact teardown, two managed generations with one stop each, real restart and old-handle refusal |
| U12 CE mechanical gates | 3,198 tests passed; release validation and both strict manifests passed with Claude 2.1.175 |
| Earlier native package-root loading | U9 installed preserved `1.18.35-mkchad.2` and presence-capable v2 checks, for both root and `.opencode` |

Receipts are retained under the approved qualification root
`/data1/matthew/mkchad-v1-v2/`: `u12/ce-retirement/coordinator-acceptance.json`,
`final-acceptance.md`, `i08/proof.json`, and
`u12/native-scratch/coordinator-acceptance.json`. Earlier failed attempts remain
recorded; passing i08 does not establish a causal fix for earlier incomplete broker
stop responses. These proofs are Linux x64/CPU and deterministic synthetic-provider
evidence. Paid physical providers, ARM64/GPU, final images, unfinished native
auto-resume policy and live adoption are not qualified here.

### Current U13 qualification

The following evidence applies to base `fc078d60` plus the reviewed U13 overlay,
frozen in `u13/coordinator02`. This documentation-only closeout is separate from
the frozen tested runtime and routing-guidance bytes; it does not relabel the
historical U9-U12 proofs or change the host source/binary identities above.

| Current evidence | Observed result and scope |
| --- | --- |
| Full mechanical `coordinator-full04` | 3,200 pass / 0 fail, 19,752 assertions across 116 files, 1,328.91 s; Bun 1.4.2 at `/usr/sbin/bun`, `test --timeout 20000`, established `CROSS_MODEL_HEARTBEAT_SECS=1` profile |
| Release and schema gates | `release:validate` passed; marketplace and plugin manifests both passed `--strict` using pinned Claude 2.1.175 (`coordinator-release02`, `coordinator-plugin02`) |
| Fresh-context guidance evaluation | Official Anthropic `skill-creator` content pinned at `dbd4588f9e1033efb41dad4bef2f7947c8993d44`, manually invoked with fresh generic agents; 24/24 held expectations across four runs, CURRENT/OLD tie |
| Installed source seal | `u13/installed/identity-r4.json`, SHA-256 `b484e2a85f02d20c315bc51c8a7495eaed536a29d2f351fb4688b3cad6cb9b4b`; 429 runtime entries bound to the frozen overlay |
| Installed v1 root `s-v1-root-a03` and `.opencode` `s-v1-opencode-a02` | Both passed loader/skills/commands/tools checks over explicit fixture TLS; no new routed-child or managed-v1 lifecycle parity proof |
| Installed v2 root `s-v2-root-a02` | Five cases / seven synthetic provider requests: managed TLS, actual native CE dispatch with verified host-observed receipt, private scratch inheritance/restoration and exact retirement, plus unsupported direct-external-origin refusal before child egress |
| Installed v2 `.opencode` `s-v2-opencode-a02` | Three cases / zero provider calls: presence/capability and eager-v1-import canary only; not a second actual dispatch |
| Source review | Eight completed specialists; zero retained primary actionable or P0/P1 findings. Two testing-only P2 advisories remain in soft `testing_gaps`: executable capability-list parity and broader release-validator mutation cases |

All four installed receipts exit 0 without timeout or remaining owned child handles.
Exact owned resources are terminal; state, pending and control paths are absent;
unrelated fixture content is preserved and every final `cleanupErrors` is empty.
Evidence is retained under `/data1/matthew/mkchad-v1-v2/u13/`: full/release/plugin
receipts in `runs/`, installed proof/receipt paths in `installed/current-qualification.json`
and `installed/coordinator-disposition.md`, guidance results in
`ce-routing-guidance-workspace/completion-report.md`, and source review in
`review-parent/review.json`. The installed summary/disposition and source review
predate `full04`; their pending mechanical/admission wording is historical.

Earlier verification was not uniformly green. The initial 3,199-pass/one-failure
run exposed a stale component assertion, corrected before `coordinator02`.
`full02` then had 3,198 pass / three existing peer-job lifecycle assertion/cleanup
failures, unexplained by four passing bounded diagnostics. Authorized traced
`full03` aborted with strace `PTRACE_LISTEN` EIO and a different watcher 5-second
check failure, with no final totals. Separately authorized untraced `full04` passed
with unchanged source/deadlines; it establishes no causal product fix for those
earlier failures. Two deterministic installed-fixture failures (`$schema` insertion
and a private package copy missing existing canonical routing assets) were corrected
only in private fixtures; failed attempts remain retained.

Current installed qualification remains Linux x64/CPU, synthetic-provider-only.
It does not extend U12 interruption/reload/restart coverage to the changed U13
distribution, qualify physical providers, GPU/ARM64, final images or live adoption,
or add converted-v2 support. The guidance tie is scoped simulated decision evidence,
not improvement, serving identity, weaker-model portability or complete skill-loading
proof; evaluator models and performance remain unverified/unavailable. Regex/parity
checks prove bytes and contracts, not agent routing judgment or restraint.

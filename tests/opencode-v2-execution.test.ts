import { expect, test } from "bun:test"
import { createOpenCodeV2Execution, createOpenCodeV2Preparation, registerOpenCodeV2Routing, resolveOpenCodeV2 } from "../.opencode/plugins/ce-routing-adapter-v2.js"
import { mkdtemp, writeFile, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { lifecycle } from "./fixtures/opencode-v2-lifecycle"

const ROLE = "ce-work.implementation-worker"
const carrier = (binding: unknown) => `[[ce-routing-intent/v1 ${Buffer.from(JSON.stringify({ role: ROLE, binding })).toString("base64url")}]]\nproduct`
const route = (candidates: unknown[] = [{ harness: "opencode", model: "fixture/worker", effort: "high" }], policy = "require") => ({ policy, candidates })

function fixture(binding: unknown = route()) {
  const tools = new Map<string, any>()
  const calls: any[] = [], resolutions: any[] = [], progress: any[] = []
  const owned = new Map<string, any>()
  let delivery = { epoch: "parent-epoch", generation: 1, batch: [], direct: { generation: 1, deliveryGeneration: 1,
    batch: [{ messageID: "direct-1", type: "user", origin: "direct", original: { sessionID: "parent", text: carrier(binding) } }] } }
  const parent = { id: "parent", location: { directory: process.cwd() }, permissions: [
    { action: "*", resource: "*", effect: "allow" },
    { action: "shell", resource: "rm *", effect: "deny" },
    { action: "external_directory", resource: "*", effect: "ask" },
  ], model: { providerID: "fixture", id: "chat" } }
  const general = { id: "general", mode: "subagent", permissions: [{ action: "*", resource: "*", effect: "allow" }],
    model: { providerID: "fixture", id: "worker", variant: "high" } }
  const context = { sessionID: "parent", messageID: "assistant", id: "task-call", agent: "build",
    signal: new AbortController().signal, progress: async (value: any) => { progress.push(value) } }
  const state: any = { status: "completed", settlement: "settled", output: "native worker output", variant: "high",
    observations: 0, returned: false, beforeReturn: async () => {}, beforeBinding: async () => {}, afterObservation: (value: any) => value }
  const native = { name: "subagent", execute: async () => { throw Error("raw native must not bypass tracking") } }
  const life = lifecycle()
  const ctx: any = {
    storage: life.storage, event: life.event,
    location: { directory: process.cwd() },
    session: { get: async () => structuredClone(parent), create: () => { throw Error("HTTP child emulation") },
      prompt: () => { throw Error("HTTP prompt emulation") }, context: () => { throw Error("history scans forbidden") } },
    agent: { list: async () => ({ data: [structuredClone(general)] }) },
    model: { list: async () => ({ data: ["chat", "worker"].map((id) => ({ id, providerID: "fixture", enabled: true, variants: [{ id: "high" }] })) }) },
    skill: { transform() {} }, command: { transform() {}, list() {} },
    tool: { transform: async (callback: Function) => { callback({ get: () => native, add: (tool: any) => tools.set(tool.name, tool) });
      return { dispose: async () => tools.clear() } } },
    mkchad: {
      subagentPermissions: true, subagentScratch: true, projectText: async () => ({ dispose: async () => {} }),
      delivery: async () => structuredClone(delivery), environment: async () => ({ BASE_CANARY: "parent" }),
      retireSubagent: async (reference: any) => { owned.delete(reference.requestID); return { state: "retired" } },
      trackSubagent: (captured: Function, getBinding: Function) => {
        expect(captured).toBe(native.execute)
        return async (input: any, canonical: any) => {
          expect(canonical).toBe(context)
          await state.beforeBinding()
          const binding = await getBinding(canonical)
          const call = { input: structuredClone(input), binding: structuredClone(binding), context: canonical }
          calls.push(call)
          const reference = { id: `execution-${calls.length}`, parentSessionID: canonical.sessionID,
            messageID: canonical.messageID, toolCallID: canonical.id, requestID: binding.requestID,
            childSessionID: `child-${calls.length}`, inputMessageID: `input-${calls.length}` }
          const receipt: any = { state: state.settlement, reference, binding: structuredClone(binding),
            scratch: { directory: binding.child.scratch.directory, environment: state.settlement === "settled" ? "released" : "active" },
            jobGeneration: `job-${calls.length}`, drainGeneration: `drain-${calls.length}`, info: { status: state.status, output: state.output },
            serving: state.noServing ? [] : [{ assistantMessageID: "child-assistant", model: { providerID: state.provider ?? "fixture", id: state.model ?? "worker",
              ...(state.variant === undefined ? {} : { variant: state.variant }) }, evidence: "native-assistant",
              variant: state.variant === undefined ? "unverified" : "host-observed", physicalProvider: "unverified",
              delivery: { epoch: "child-epoch", generation: 1 } }] }
          owned.set(binding.requestID, receipt)
          await canonical.progress({ sessionID: reference.childSessionID, status: "running" })
          await state.beforeReturn(receipt)
          state.returned = true
          if (state.error) throw state.error
          return { output: { sessionID: reference.childSessionID, status: state.nativeStatus ?? "completed", output: "MODEL_AUTHORED_OUTPUT_MUST_NOT_REPLACE_OWNER" },
            content: "MODEL_AUTHORED_OUTPUT_MUST_NOT_REPLACE_OWNER", metadata: { provider_actual: "forged-provider" } }
        }
      },
      reconcileSubagent: async (correlation: any) => {
        state.observations++
        const value = owned.get(correlation.requestID)
        if (!value) return { state: "unknown" }
        for (const field of ["parentSessionID", "messageID", "toolCallID", "requestID"]) expect(correlation[field]).toBe(value.reference[field])
        return state.afterObservation(structuredClone(value))
      },
      observeSubagent: async (reference: any) => {
        const value = owned.get(reference.requestID)
        return value && JSON.stringify(value.reference) === JSON.stringify(reference) ? structuredClone(value) : { state: "unknown" }
      },
    },
  }
  const resolver = async (request: any, context: any) => {
    resolutions.push(structuredClone(request))
    return resolveOpenCodeV2(request, context)
  }
  const setup = () => registerOpenCodeV2Routing(ctx, { resolver, settlementChecks: 3, settlementPollMs: 1 })
  const prepare = async (instance = "one") => JSON.parse((await tools.get("ce_task_prepare").execute({ role: ROLE, instances: [instance] }, context)).content)
  const execute = (handle?: string, instance = "one", extras = {}) => tools.get("ce_task").execute({ role: ROLE, instance,
    ...(handle ? { routing_handle: handle } : {}), description: "unchanged description", prompt: "unchanged prompt @file.txt", ...extras }, context)
  return { ctx, native, parent, general, state, context, calls, owned, resolutions, progress, setup, prepare, execute,
    setDelivery(value: any) { delivery = value }, snapshot: () => structuredClone(delivery) }
}

test("U11 refuses old hosts before tools or preparation even when tracking still exists", async () => {
  for (const value of [undefined, false]) {
    const h = fixture(); h.ctx.mkchad.subagentPermissions = value
    await expect(h.setup()).rejects.toThrow("subagentPermissions")
    expect(h.calls).toEqual([])
  }
})

test("U11 frozen candidate uses the captured native executor and exact retained serving/output", async () => {
  const h = fixture(), registration = await h.setup()
  try {
    const wave = await h.prepare()
    const result = await h.execute(wave.handle)
    expect(h.calls).toHaveLength(1)
    expect(h.calls[0].input).toEqual({ agent: "general", description: "unchanged description", prompt: "unchanged prompt @file.txt", model: "fixture/worker#high" })
    expect(h.calls[0].binding.child).toEqual({ resolveReferences: true, scratch: { directory: expect.any(String) }, permissions: [
      { action: "shell", resource: "rm *", effect: "deny" }, { action: "external_directory", resource: "*", effect: "ask" },
      { action: "todowrite", resource: "*", effect: "deny" }, { action: "subagent", resource: "*", effect: "deny" },
    ] })
    expect(result.content).toBe("native worker output")
    expect(result.metadata).toMatchObject({ kind: "routed", role: ROLE, instance: "one", sessionID: "child-1",
      receipt: { terminal_status: "accept", identity_status: "verified", provider_actual: "fixture", model_actual: "worker", variant_actual: "high" },
      execution: { reference: { childSessionID: "child-1", toolCallID: "task-call" }, jobGeneration: "job-1", drainGeneration: "drain-1", physicalProvider: "unverified" } })
    expect(JSON.stringify(result.metadata)).not.toContain("unchanged prompt")
    expect(h.progress).toContainEqual({ sessionID: "child-1", status: "running" })
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toHaveLength(1)
    await expect(h.execute(wave.handle)).rejects.toThrow("CE_V2_HANDLE_UNKNOWN")
    expect(h.calls).toHaveLength(1)
  } finally { await registration.dispose() }
})

test("explicit general recursion/todo rules are honored and permission arrays are frozen at preparation", async () => {
  const h = fixture()
  h.general.permissions.push({ action: "subagent", resource: "*", effect: "allow" }, { action: "todowrite", resource: "*", effect: "ask" })
  const registration = await h.setup()
  try {
    const wave = await h.prepare()
    h.parent.permissions.length = 0; h.general.permissions.length = 0
    await h.execute(wave.handle)
    expect(h.calls[0].binding.child.permissions).toEqual([
      { action: "shell", resource: "rm *", effect: "deny" }, { action: "external_directory", resource: "*", effect: "ask" },
    ])
  } finally { await registration.dispose() }
})

test("internal-only promotion refreshes native cursor without staling the frozen direct fence", async () => {
  const h = fixture(), registration = await h.setup()
  try {
    const wave = await h.prepare(), snapshot = h.snapshot()
    h.setDelivery({ ...snapshot, generation: 2, batch: [{ origin: "internal", type: "synthetic" }] })
    await h.execute(wave.handle)
    expect(h.calls[0].binding.delivery).toEqual({ epoch: "parent-epoch", generation: 2 })
    expect(h.calls[0].binding.direct).toEqual({ epoch: "parent-epoch", generation: 1 })
  } finally { await registration.dispose() }
})

test("new direct input between claim and native binding refuses without starting a worker", async () => {
  const h = fixture(), registration = await h.setup()
  try {
    const wave = await h.prepare()
    h.state.beforeBinding = async () => { const snapshot = h.snapshot(); h.setDelivery({ ...snapshot, generation: 2, direct: { ...snapshot.direct, generation: 2 } }) }
    await expect(h.execute(wave.handle)).rejects.toThrow("CE_V2_DELIVERY_CHANGED")
    expect(h.calls).toEqual([])
  } finally { await registration.dispose() }
})

test("new direct input after dispatch leaves the binding frozen and permits its exact settled result", async () => {
  const h = fixture(), registration = await h.setup()
  try {
    const wave = await h.prepare()
    h.state.beforeReturn = async () => { const snapshot = h.snapshot(); h.setDelivery({ ...snapshot, generation: 2, direct: { ...snapshot.direct, generation: 2 } }) }
    expect((await h.execute(wave.handle)).content).toBe("native worker output")
    expect(h.calls[0].binding.direct.generation).toBe(1)
  } finally { await registration.dispose() }
})

test("preferred preflight unavailability advances in canonical order without child work for the unavailable recipient", async () => {
  const h = fixture(route([{ harness: "opencode", model: "fixture/missing" }, { harness: "opencode", model: "fixture/worker", effort: "high" }], "prefer"))
  const registration = await h.setup()
  try {
    const result = await h.execute((await h.prepare()).handle)
    expect(h.calls).toHaveLength(1)
    expect(result.metadata.receipt.attempts.map((attempt: any) => [attempt.ordinal, attempt.outcome, attempt.phase, attempt.terminal_status])).toEqual([
      [0, "unavailable", "preflight", "next_candidate"], [1, "ok", "dispatched", "accept"],
    ])
  } finally { await registration.dispose() }
})

test.each(["failed", "identity-mismatch"])("post-egress %s in the shared checkout blocks fallback despite settlement", async (mode) => {
  const h = fixture(route([{ harness: "opencode", model: "fixture/worker", effort: "high" }, "ce-default"], "prefer"))
  if (mode === "failed") h.state.status = "error"
  else h.state.model = "different"
  const registration = await h.setup()
  try {
    let failure: any
    try { await h.execute((await h.prepare()).handle) } catch (error) { failure = error }
    expect(failure.code).toBe("RETRY_UNSAFE")
    expect(failure.receipt.attempts).toHaveLength(1)
    expect(failure.receipt.attempts[0]).toMatchObject({ terminal: true, phase: "dispatched", retry_safety: "none", terminal_status: "block" })
    expect(h.calls).toHaveLength(1)
  } finally { await registration.dispose() }
})

test.each(["unsettled", "unknown"])("%s native ownership cannot finalize or fall back and retains exact recovery identity", async (state) => {
  const h = fixture(route([{ harness: "opencode", model: "fixture/worker" }, "ce-default"], "prefer"))
  h.state.settlement = state
  const registration = await h.setup()
  try {
    let failure: any
    try { await h.execute((await h.prepare()).handle) } catch (error) { failure = error }
    expect(failure).toMatchObject({ code: "CE_V2_EXECUTION_UNSETTLED", inFlight: true })
    expect(failure.recovery.requestID).toBe(h.calls[0].binding.requestID)
    expect(h.state.observations).toBeLessThanOrEqual(3)
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
    expect(h.calls).toHaveLength(1)
  } finally { await registration.dispose() }
})

test("provider completion and native return before held finalizers cannot publish a receipt", async () => {
  const h = fixture(), registration = await h.setup()
  h.state.settlement = "unsettled"
  try {
    await expect(h.execute((await h.prepare()).handle)).rejects.toThrow("CE_V2_EXECUTION_UNSETTLED")
    expect(h.state.returned).toBe(true)
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
  } finally { await registration.dispose() }
})

test("background admission waits for running native work beyond the resource-settlement budget", async () => {
  const h = fixture(), registration = await h.setup()
  h.state.status = "running"
  h.state.settlement = "unsettled"
  h.state.nativeStatus = "backgrounded"
  h.state.afterObservation = (value: any) => {
    if (h.state.observations <= 5) {
      expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
      return value
    }
    const completed = h.owned.get(value.reference.requestID)
    completed.state = "settled"
    completed.info.status = "completed"
    completed.scratch.environment = "released"
    return structuredClone(completed)
  }
  try {
    const result = await h.execute((await h.prepare()).handle)
    expect(result.content).toBe("native worker output")
    expect(h.calls).toHaveLength(1)
    expect(h.state.observations).toBeGreaterThan(5)
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toHaveLength(1)
  } finally { await registration.dispose() }
})

test.each(["cancel", "unload"])("%s stops waiting after background admission without granting settlement", async (stop) => {
  const h = fixture(), registration = await h.setup(), controller = new AbortController()
  h.context.signal = controller.signal
  h.state.status = "running"
  h.state.settlement = "unsettled"
  h.state.nativeStatus = "backgrounded"
  h.state.afterObservation = async (value: any) => {
    if (stop === "cancel") controller.abort()
    else await registration.dispose()
    return value
  }
  try {
    await expect(h.execute((await h.prepare()).handle)).rejects.toThrow(stop === "cancel" ? "CE_V2_CANCELLED" : "CE_V2_UNLOADED")
    expect(h.calls).toHaveLength(1)
    expect(h.owned.size).toBe(1)
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
  } finally { await registration.dispose() }
})

test.each(["unknown", "completed"])("running work does not remove the bounded %s ownership grace period", async (state) => {
  const h = fixture(), registration = await h.setup()
  h.state.status = "running"
  h.state.settlement = "unsettled"
  h.state.nativeStatus = "backgrounded"
  h.state.afterObservation = (value: any) => {
    if (h.state.observations <= 5) return value
    if (state === "unknown") return { state: "unknown" }
    value.info.status = "completed"
    return value
  }
  try {
    await expect(h.execute((await h.prepare()).handle)).rejects.toThrow("CE_V2_EXECUTION_UNSETTLED")
    expect(h.state.observations).toBe(8)
    expect(h.calls).toHaveLength(1)
    expect(h.owned.size).toBe(1)
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
  } finally { await registration.dispose() }
})

test.each(["reference", "binding", "drain"])("substituted native %s proof blocks before finalization", async (mode) => {
  const h = fixture(), registration = await h.setup()
  h.state.afterObservation = (value: any) => {
    if (mode === "reference") value.reference.childSessionID = "foreign"
    if (mode === "binding") value.binding.request.role = "forged-role"
    if (mode === "drain") value.drainGeneration = undefined
    return value
  }
  try {
    await expect(h.execute((await h.prepare()).handle)).rejects.toThrow("CE_V2_EXECUTION_MISMATCH")
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
  } finally { await registration.dispose() }
})

test.each(["required-missing-variant", "missing-assistant", "model-authored-evidence"])("%s does not fabricate verified serving evidence", async (mode) => {
  const h = fixture(), registration = await h.setup()
  if (mode === "required-missing-variant") h.state.variant = undefined
  if (mode === "missing-assistant") h.state.noServing = true
  if (mode === "model-authored-evidence") h.state.afterObservation = (value: any) => { value.serving[0].evidence = "worker-text"; return value }
  try {
    await expect(h.execute((await h.prepare()).handle)).rejects.toThrow(mode === "required-missing-variant" ? "IDENTITY_REQUIRED" : "CE_V2_SERVING_UNAVAILABLE")
    expect(h.calls).toHaveLength(1)
  } finally { await registration.dispose() }
})

test("a preferred completed native assistant without a variant remains accepted-unverified", async () => {
  const h = fixture(route(undefined, "prefer")), registration = await h.setup()
  h.state.variant = undefined
  try {
    const result = await h.execute((await h.prepare()).handle)
    expect(result.metadata.receipt.identity_status).toBe("accepted_unverified")
    expect(result.metadata.receipt.variant_actual).toBeNull()
    expect(result.metadata.execution.physicalProvider).toBe("unverified")
  } finally { await registration.dispose() }
})

test("lost native response recovers only the exact settled owner output, without another dispatch", async () => {
  const h = fixture(), registration = await h.setup()
  h.state.error = Error("lost native response")
  try {
    expect((await h.execute((await h.prepare()).handle)).content).toBe("native worker output")
    expect(h.calls).toHaveLength(1)
  } finally { await registration.dispose() }
})

test("native/default execution uses the actual tracked built-in without an HTTP child or profile finalization", async () => {
  const h = fixture("ce-default"), registration = await h.setup()
  try {
    const result = await h.execute()
    expect(h.calls).toHaveLength(1)
    expect(result.metadata.kind).toBe("native")
    expect(result.content).toBe("native worker output")
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
  } finally { await registration.dispose() }
})

test("configured routing cannot execute without a previously prepared opaque handle", async () => {
  const h = fixture(), registration = await h.setup()
  try {
    await expect(h.execute()).rejects.toThrow("CE_V2_PREPARATION_REQUIRED")
    expect(h.calls).toEqual([])
  } finally { await registration.dispose() }
})

test("unload during an already-dispatched native call preserves ownership and rejects its late result", async () => {
  const h = fixture(), registration = await h.setup()
  let entered!: () => void, release!: () => void
  const seen = new Promise<void>((resolve) => { entered = resolve }), gate = new Promise<void>((resolve) => { release = resolve })
  h.state.beforeReturn = async () => { entered(); await gate }
  const pending = h.execute((await h.prepare()).handle)
  await seen; await registration.dispose(); release()
  await expect(pending).rejects.toThrow("CE_V2_UNLOADED")
  expect(h.calls).toHaveLength(1)
  expect(h.owned.size).toBe(1)
  expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
})

test("unknown ownership retains its exact invocation until read-only recovery proves settlement", async () => {
  const h = fixture(), preparation = createOpenCodeV2Preparation(h.ctx)
  const execution = createOpenCodeV2Execution(h.ctx, preparation, { settlementChecks: 2, settlementPollMs: 1 })
  const execute = execution.wrap(h.native.execute)
  h.state.settlement = "unsettled"
  const input = { role: ROLE, instance: "one", description: "same description", prompt: "same prompt",
    routing_handle: (await preparation.prepare({ role: ROLE, instances: ["one"] }, h.context)).handle }
  try {
    let failure: any
    try { await execute(input, h.context) } catch (error) { failure = error }
    expect(failure.code).toBe("CE_V2_EXECUTION_UNSETTLED")
    await expect(execute(input, h.context)).rejects.toMatchObject({ code: "CE_V2_EXECUTION_INFLIGHT", recovery: failure.recovery })
    expect((await execution.reconcile(failure.recovery.requestID)).state).toBe("unsettled")
    h.owned.get(failure.recovery.requestID).state = "settled"
    h.owned.get(failure.recovery.requestID).scratch.environment = "released"
    expect((await execution.reconcile(failure.recovery.requestID)).state).toBe("settled")
    await expect(execute(input, h.context)).rejects.toThrow("CE_V2_HANDLE_UNKNOWN")
    expect(h.calls).toHaveLength(1)
  } finally { execution.dispose(); preparation.dispose() }
})

test.each(["session", "role", "instance"])("prepared %s substitution refuses without consuming the legitimate binding", async (field) => {
  const h = fixture(), registration = await h.setup()
  try {
    const wave = await h.prepare()
    if (field === "session") {
      h.context.sessionID = "foreign"
      await expect(h.execute(wave.handle)).rejects.toThrow("CE_V2_HANDLE_SCOPE")
      h.context.sessionID = "parent"
    } else if (field === "role") {
      await expect(h.execute(wave.handle, "one", { role: "ce-work.review-fixer" })).rejects.toThrow("CE_V2_HANDLE_SCOPE")
    } else await expect(h.execute(wave.handle, "foreign")).rejects.toThrow("CE_V2_HANDLE_INSTANCE")
    expect(h.calls).toEqual([])
    expect((await h.execute(wave.handle)).content).toBe("native worker output")
  } finally { await registration.dispose() }
})

test("cancellation before native dispatch creates no child or finalization", async () => {
  const h = fixture(), registration = await h.setup(), controller = new AbortController()
  try {
    const wave = await h.prepare()
    h.context.signal = controller.signal; controller.abort()
    await expect(h.execute(wave.handle)).rejects.toThrow("CE_V2_CANCELLED")
    expect(h.calls).toEqual([])
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
  } finally { await registration.dispose() }
})

test("native interruption with unresolved finalizers preserves the exact error/Cause and blocks fallback", async () => {
  const h = fixture(), registration = await h.setup(), controller = new AbortController()
  const cause = Object.assign(Error("native interruption sentinel"), { failure: { reason: "opaque native Cause" } })
  h.context.signal = controller.signal; h.state.error = cause; h.state.settlement = "unsettled"
  h.state.beforeReturn = async () => controller.abort()
  try {
    let failure: any
    try { await h.execute((await h.prepare()).handle) } catch (error) { failure = error }
    expect(failure).toBe(cause)
    expect(failure.failure).toEqual({ reason: "opaque native Cause" })
    expect(failure.inFlight).toBe(true)
    expect(h.calls).toHaveLength(1)
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
  } finally { await registration.dispose() }
})

test("native job/drain generation substitution after an unsettled observation cannot finalize", async () => {
  const h = fixture(), registration = await h.setup()
  h.state.afterObservation = (value: any) => {
    if (h.state.observations === 1) value.state = "unsettled"
    else value.jobGeneration = "foreign-job"
    return value
  }
  try {
    await expect(h.execute((await h.prepare()).handle)).rejects.toThrow("CE_V2_EXECUTION_MISMATCH")
    expect(h.state.observations).toBe(2)
    expect(h.resolutions.filter((request) => request.action === "finalize_attempt")).toEqual([])
  } finally { await registration.dispose() }
})

test("direct external preflight can advance to a native candidate but never dispatch externally", async () => {
  const h = fixture(route([{ harness: "claude", model: "sonnet" }, { harness: "opencode", model: "fixture/worker" }], "prefer"))
  const registration = await h.setup()
  try {
    const wave = await h.prepare()
    expect(wave.kind).toBe("opencode")
    const result = await h.execute(wave.handle)
    expect(h.calls).toHaveLength(1)
    expect(result.metadata.receipt.attempts).toHaveLength(2)
    expect(result.metadata.receipt.attempts[0]).toMatchObject({ ordinal: 0, phase: "preflight", outcome: "unavailable", terminal_status: "next_candidate" })
  } finally { await registration.dispose() }
})

test("configured external stays on the durable controller and native-to-external continuation refuses", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "ce-v2-external-execution-")), previous = process.env.COMPOUND_ENGINEERING_HOME
  process.env.COMPOUND_ENGINEERING_HOME = home
  try {
    for (const first of ["external", "native"]) {
      const candidates = first === "external" ? "        - { harness: claude, model: sonnet }\n        - { harness: opencode, model: fixture/worker }\n"
        : "        - { harness: opencode, model: fixture/missing }\n        - { harness: claude, model: sonnet }\n"
      await writeFile(path.join(home, "config.yaml"), "routing:\n  profiles:\n    selected:\n      candidates:\n" + candidates + "  classes:\n    implementation: { profile: selected, policy: prefer }\n", { mode: 0o600 })
      const h = fixture("inherit"), registration = await h.setup()
      try {
        const wave = await h.prepare()
        if (first === "external") {
          expect(wave.kind).toBe("external"); expect(wave.handle).toBeNull()
          expect(wave.external_comparison).toMatchObject({ protocol: "ce-opencode-external-handoff/v1", bindings: [{ instance: "one", binding_digest: expect.any(String) }] })
        } else await expect(h.execute(wave.handle)).rejects.toThrow("MIXED_ADAPTER_CONTINUATION_UNSUPPORTED")
        expect(h.calls).toEqual([])
      } finally { await registration.dispose() }
    }
  } finally {
    if (previous === undefined) delete process.env.COMPOUND_ENGINEERING_HOME
    else process.env.COMPOUND_ENGINEERING_HOME = previous
    await rm(home, { recursive: true, force: true })
  }
})

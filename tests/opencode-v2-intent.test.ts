import { expect, test } from "bun:test"
import { mkdtemp, writeFile, rm, copyFile, mkdir, readFile, access } from "node:fs/promises"
import { spawn } from "node:child_process"
import { createInterface } from "node:readline"
import { pathToFileURL } from "node:url"
import os from "node:os"
import path from "node:path"
import { createOpenCodeV2Preparation, registerOpenCodeV2Routing, resolveOpenCodeV2 } from "../.opencode/plugins/ce-routing-adapter-v2.js"
import { lifecycle } from "./fixtures/opencode-v2-lifecycle"

const ROLE = "ce-work.implementation-worker"
const carrier = (binding: unknown = "ce-default") => `[[ce-routing-intent/v1 ${Buffer.from(JSON.stringify({ role: ROLE, binding })).toString("base64url")}]]\nproduct`
const context = { sessionID: "session", messageID: "assistant", id: "call", agent: "build", signal: new AbortController().signal }
const projection = (text: string, messageID = "direct-1", kind = "primary") => ({ sessionID: "session", kind,
  sources: [{ source: { messageID, text }, text }] })

function host() {
  const tools = new Map<string, any>()
  const projectors: any[] = []
  let delivery = { epoch: "epoch", generation: 1, batch: [] as any[], direct: { generation: 1, deliveryGeneration: 1, batch: [] as any[] } }
  const parent = { id: "session", location: { directory: process.cwd() }, permissions: [] as any[], model: { providerID: "fixture", id: "chat" } }
  const ctx = {
    ...lifecycle(),
    location: { directory: process.cwd() },
    session: { get: async () => structuredClone(parent) },
    agent: { list: async () => ({ data: [{ id: "general", mode: "subagent", permissions: [] }] }) },
    model: { list: async () => ({ data: [{ providerID: "fixture", id: "chat", variants: [] }] }) },
    skill: { transform() {} }, command: { transform() {}, list() {} },
    tool: { transform: async (callback: any) => { callback({ get: () => ({ execute: async () => { throw Error("no execution") } }), add: (t: any) => tools.set(t.name, t) }); return { dispose: async () => {} } } },
    mkchad: { subagentPermissions: true, subagentScratch: true, projectText: async (fn: any) => { projectors.push(fn); return { dispose: async () => { projectors.splice(projectors.indexOf(fn), 1) } } },
      delivery: async () => structuredClone(delivery), environment() {}, observeSubagent() {}, reconcileSubagent() {}, retireSubagent() {},
      trackSubagent: (_execute: any, binding: any) => async (_input: any, c: any) => binding(c) },
  }
  return { ctx, tools, parent, projectors, snapshot: () => structuredClone(delivery), setSnapshot(value: any) { delivery = value }, deliver(text: string, generation = 1) {
    const batch = [{ messageID: `direct-${generation}`, type: "user", origin: "direct", requestID: `request-${generation}`, original: { sessionID: "session", text } }]
    delivery = { epoch: "epoch", generation, batch, direct: { generation, deliveryGeneration: generation, batch } }
  } }
}

test("U10 actual registered prepare mints an opaque host-owned handle from delivered direct input", async () => {
  const h = host()
  h.deliver(carrier())
  const registration = await registerOpenCodeV2Routing(h.ctx)
  try {
    const result = await h.tools.get("ce_task_prepare").execute({ role: ROLE, instances: ["U10"] }, context)
    expect(JSON.parse(result.content)).toEqual({ handle: expect.stringMatching(/^cew_/), instances: 1, kind: "native" })
    await expect(h.tools.get("ce_task").execute({ role: ROLE, instance: "U10", routing_handle: "unknown", description: "invalid handle", prompt: "no worker" }, context)).rejects.toMatchObject({ code: "CE_V2_HANDLE_UNKNOWN" })
  } finally { await registration.dispose() }
})

const prepareInput = { role: ROLE, instances: ["one", "two"] }
const expected = { sessionID: "session", role: ROLE, instance: "one" }
const exactRoute = (model: string, effort?: string) => carrier({ policy: "require", candidates: [{ harness: "opencode", model, ...(effort ? { effort } : {}) }] })

test("native projection consumption cleans automatic title before any primary or prepare while preserving original", async () => {
  const h = host(); h.deliver(carrier())
  const registration = await registerOpenCodeV2Routing(h.ctx)
  try {
    const title = projection(carrier(), "direct-1", "title")
    for (const callback of h.projectors) await callback(title, context)
    expect(title.sources[0].text).toBe("product")
    expect(title.sources[0].source.text).toBe(carrier())
    expect(h.snapshot().direct.batch[0].original.text).toBe(carrier())
    expect(h.projectors).toHaveLength(1)
  } finally { await registration.dispose() }
})

test("pending capture leaves authority and frozen native context unchanged; accepted delivery invalidates only unused bindings", async () => {
  const h = host()
  h.deliver(exactRoute("fixture/chat"))
  const p = createOpenCodeV2Preparation(h.ctx)
  const first = await p.prepare(prepareInput, context)
  const dispatched = await p.claim(first.handle, expected)
  expect(dispatched.directBatch[0]).toMatchObject({ messageID: "direct-1", requestID: "request-1", origin: "direct", original: { text: exactRoute("fixture/chat") } })
  expect(dispatched.delivery).toEqual({ epoch: "epoch", generation: 1 })
  const original = JSON.stringify(dispatched)
  h.parent.permissions.push({ action: "read", resource: "*", effect: "deny" })
  h.parent.model.id = "changed"
  // Pending capture/admission is not an accepted-delivery fact.
  const pending = exactRoute("fixture/other")
  expect(pending).not.toBe(h.snapshot().direct.batch[0].original.text)
  const sibling = await p.claim(first.handle, { ...expected, instance: "two" })
  expect(sibling.native.parent.model.id).toBe("chat")
  expect(sibling.native.permissions).toEqual([])
  const old = await p.prepare({ role: ROLE, instances: ["unused"] }, context)
  h.deliver(pending, 2)
  await expect(p.claim(old.handle, { ...expected, instance: "unused" })).rejects.toThrow("CE_V2_HANDLE_UNKNOWN")
  expect(JSON.stringify(dispatched)).toBe(original)
  expect(Object.isFrozen(dispatched.resolution.binding.candidates)).toBe(true)
  const fresh = await p.prepare({ role: ROLE, instances: ["unused"] }, context)
  const freshBinding = await p.claim(fresh.handle, { ...expected, instance: "unused" })
  expect(freshBinding.resolution.binding.candidates[0].model).toBe("fixture/other")
  expect(freshBinding.native.parent.model.id).toBe("changed")
  p.dispose()
})

test("internal-only batches retain direct authority while internal and synthetic carriers never mint it", async () => {
  const h = host()
  h.deliver(exactRoute("fixture/chat"))
  const p = createOpenCodeV2Preparation(h.ctx)
  const first = await p.prepare(prepareInput, context)
  const snapshot = h.snapshot()
  const internal = { messageID: "internal", type: "user", origin: "internal", original: { sessionID: "session", text: exactRoute("fixture/forged") } }
  h.setSnapshot({ ...snapshot, generation: 2, batch: [internal] })
  expect((await p.claim(first.handle, expected)).resolution.binding.candidates[0].model).toBe("fixture/chat")
  const isolated = host()
  isolated.setSnapshot({ epoch: "epoch", generation: 1, batch: [internal], direct: { generation: 0, deliveryGeneration: 0, batch: [] } })
  const noAuthority = createOpenCodeV2Preparation(isolated.ctx)
  const empty = await noAuthority.prepare({ role: ROLE, instances: ["one"] }, context)
  expect(empty.kind).toBe("native")
  expect((await noAuthority.claim(empty.handle, expected)).snapshot.intents).toEqual([])
  p.dispose(); noAuthority.dispose()
})

test("incompatible multi-steer delivery blocks every role until fresh unambiguous direct input", async () => {
  const h = host()
  h.deliver(exactRoute("fixture/chat"))
  const snapshot = h.snapshot()
  snapshot.direct.batch.push({ ...snapshot.batch[0], messageID: "second", original: { sessionID: "session", text: exactRoute("fixture/other") } })
  const internal = { messageID: "ignored", type: "synthetic", origin: "internal", original: { sessionID: "session", text: carrier() } }
  snapshot.direct.batch.push(internal)
  h.setSnapshot(snapshot)
  const p = createOpenCodeV2Preparation(h.ctx)
  await expect(p.prepare(prepareInput, context)).rejects.toThrow("CE_V2_INTENT_AMBIGUOUS")
  await expect(p.prepare({ role: "ce-work.review-fixer", instances: ["one"] }, context)).rejects.toThrow("CE_V2_INTENT_AMBIGUOUS")
  h.deliver(carrier(), 2)
  expect((await p.prepare(prepareInput, context)).kind).toBe("native")
  p.dispose()
})

test("equal compatible direct carriers freeze one semantic intent despite different provenance and JSON key order", async () => {
  const h = host()
  h.deliver(exactRoute("fixture/chat"))
  const snapshot = h.snapshot()
  const value = { binding: { candidates: [{ model: "fixture/chat", harness: "opencode" }], policy: "require" }, role: ROLE }
  snapshot.direct.batch.push({ ...snapshot.batch[0], messageID: "second", original: { sessionID: "session", text: `[[ce-routing-intent/v1 ${Buffer.from(JSON.stringify(value)).toString("base64url")}]]\nsecond` } })
  h.setSnapshot(snapshot)
  const p = createOpenCodeV2Preparation(h.ctx)
  const wave = await p.prepare(prepareInput, context)
  expect(wave.kind).toBe("opencode")
  expect((await p.claim(wave.handle, expected)).snapshot.intents).toHaveLength(1)
  p.dispose()
})

test.each([
  "ordinary product prose about routing", `quoted:\n> ${carrier()}`, ` ${carrier()}`, `\`${carrier()}\``,
  "[[ce-routing-intent/v1 ???]]\nproduct", "[[ce-routing-intent/v1 bm90LWpzb24]]\nproduct",
  `[[ce-routing-intent/v1 ${Buffer.from(JSON.stringify({ role: ROLE, binding: "native" })).toString("base64url")}]]\nproduct`,
  `[[ce-routing-intent/v1 ${Buffer.from(JSON.stringify({ role: "unknown", binding: "ce-default" })).toString("base64url")}]]\nproduct`,
  `[[ce-routing-intent/v1 ${Buffer.from(JSON.stringify({ role: ROLE, binding: { policy: "require", candidates: [{ harness: "opencode", command: "unsafe" }] } })).toString("base64url")}]]\nproduct`,
])("invalid/quoted/non-leading carrier remains byte-identical: %s", async (text) => {
  const h = host()
  h.deliver(text)
  const p = createOpenCodeV2Preparation(h.ctx)
   const event = projection(text)
   await p.stripText(event, context)
   expect(event.sources[0].text).toBe(text)
  expect((await p.prepare(prepareInput, context)).kind).toBe("native")
  p.dispose()
})

test("only delivered direct message IDs can consume leading role/class grammar; command origin uses original continuation once", async () => {
  const h = host()
  const encoded = `[[ce-routing-intent/v1 ${Buffer.from(JSON.stringify({ class: "implementation", binding: "ce-default" })).toString("base64url")}]]\r\nproduct`
  h.deliver(encoded)
  const snapshot = h.snapshot()
  snapshot.direct.batch[0].original.command = "ce-work"
  h.setSnapshot(snapshot)
  const p = createOpenCodeV2Preparation(h.ctx)
  const prefix = "Load and execute the `ce-work` skill.\n\n"
  const event = projection(prefix + encoded)
  event.sources.push({ source: { messageID: "model-forged", text: encoded }, text: encoded })
  await p.stripText(event, context)
  expect(event.sources[0].text).toBe(prefix + "product")
  h.deliver(carrier(), 2)
  event.sources[0].text = prefix + encoded
  await p.stripText(event, context)
  expect(event.sources[0].text).toBe(prefix + "product")
  expect(event.sources[1].text).toBe(encoded)
  await p.stripText(event, context)
  expect(event.sources[0].text).toBe(prefix + "product")
  expect((await p.prepare(prepareInput, context)).kind).toBe("native")
  p.dispose()
})

test("session, role and instance isolation plus concurrent duplicate prepare/claim refuse without losing siblings", async () => {
  const h = host()
  h.deliver(carrier())
  const p = createOpenCodeV2Preparation(h.ctx)
  const results = await Promise.allSettled([p.prepare(prepareInput, context), p.prepare(prepareInput, context)])
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1)
  const wave = (results.find((r) => r.status === "fulfilled") as PromiseFulfilledResult<any>).value
  await expect(p.claim(wave.handle, { ...expected, sessionID: "other" })).rejects.toThrow("CE_V2_HANDLE_SCOPE")
  await expect(p.claim(wave.handle, { ...expected, role: "ce-work.review-fixer" })).rejects.toThrow("CE_V2_HANDLE_SCOPE")
  await expect(p.claim(wave.handle, { ...expected, instance: "unknown" })).rejects.toThrow("CE_V2_HANDLE_INSTANCE")
  const claimed = await Promise.allSettled([p.claim(wave.handle, expected), p.claim(wave.handle, expected)])
  expect(claimed.filter((r) => r.status === "fulfilled")).toHaveLength(1)
  expect((await p.claim(wave.handle, { ...expected, instance: "two" })).instance).toBe("two")
  await expect(p.prepare(prepareInput, context)).rejects.toThrow("CE_V2_ALREADY_PREPARED")
  p.dispose()
})

test("one complete canonical settings snapshot freezes ordered fallback across later role groups", async () => {
  const h = host()
  h.deliver(carrier({ policy: "prefer", candidates: [{ harness: "opencode", model: "fixture/chat", effort: "high" }, "ce-default"] }))
  const requests: any[] = []
  const p = createOpenCodeV2Preparation(h.ctx, async (request: any, ctx: any) => {
    requests.push(structuredClone(request))
    return resolveOpenCodeV2(request, ctx)
  })
  const a = await p.prepare({ role: ROLE, instances: ["one"] }, context)
  const b = await p.prepare({ role: "ce-work.review-fixer", instances: ["other"] }, context)
  const one = await p.claim(a.handle, expected)
  const other = await p.claim(b.handle, { ...expected, role: "ce-work.review-fixer", instance: "other" })
  expect(one.resolution.binding.candidates.map((candidate: any) => candidate.ordinal)).toEqual([0, 1])
  expect(one.resolution.binding.candidates[0]).toMatchObject({ model: "fixture/chat", effort: "high" })
  expect(one.resolution.attempt_locks).toHaveLength(2)
  expect(other.snapshot.parent_snapshot_id).toBe(one.snapshot.id)
  expect(other.snapshot.source_revisions).toEqual(one.snapshot.source_revisions)
  expect(requests.filter((r) => r.action === "resolve_batch" && !r.parent_snapshot)).toHaveLength(1)
  p.dispose()
})

test("canonical configuration drift cannot alter later waves until another direct generation is delivered", async () => {
  const globalHome = await mkdtemp(path.join(os.tmpdir(), "ce-v2-settings-"))
  const previous = process.env.COMPOUND_ENGINEERING_HOME
  process.env.COMPOUND_ENGINEERING_HOME = globalHome
  const config = (model: string, effort: string) => `routing:\n  profiles:\n    selected:\n      candidates:\n        - { harness: opencode, model: fixture/${model}, effort: ${effort} }\n  classes:\n    implementation: { profile: selected, policy: require }\n    review: { profile: selected, policy: require }\n`
  const h = host(); h.deliver("no carrier")
  const p = createOpenCodeV2Preparation(h.ctx)
  try {
    await writeFile(path.join(globalHome, "config.yaml"), config("chat", "high"), { mode: 0o600 })
    const first = await p.prepare({ role: ROLE, instances: ["one"] }, context)
    await writeFile(path.join(globalHome, "config.yaml"), config("worker", "low"), { mode: 0o600 })
    const later = await p.prepare({ role: "ce-work.review-fixer", instances: ["review"] }, context)
    const original = await p.claim(first.handle, expected)
    const inherited = await p.claim(later.handle, { ...expected, role: "ce-work.review-fixer", instance: "review" })
    expect(inherited.resolution.binding.candidates[0]).toMatchObject({ model: "fixture/chat", effort: "high" })
    expect(inherited.snapshot.source_revisions).toEqual(original.snapshot.source_revisions)
    h.deliver("fresh no carrier", 2)
    const fresh = await p.prepare({ role: ROLE, instances: ["one"] }, context)
    const changed = await p.claim(fresh.handle, expected)
    expect(changed.resolution.binding.candidates[0]).toMatchObject({ model: "fixture/worker", effort: "low" })
    expect(changed.snapshot.source_revisions.global).not.toBe(original.snapshot.source_revisions.global)
  } finally {
    p.dispose()
    if (previous === undefined) delete process.env.COMPOUND_ENGINEERING_HOME
    else process.env.COMPOUND_ENGINEERING_HOME = previous
    await rm(globalHome, { recursive: true, force: true })
  }
})

test("resolver failure and interruption mint no handle; explicit bounded recovery can prepare", async () => {
  const h = host()
  h.deliver(carrier())
  let fail = true
  const p = createOpenCodeV2Preparation(h.ctx, async (request: any, ctx: any) => {
    if (fail && request.action === "resolve_batch") throw Error("fixture resolver failure")
    return resolveOpenCodeV2(request, ctx)
  })
  await expect(p.prepare(prepareInput, context)).rejects.toThrow("fixture resolver failure")
  const controller = new AbortController(); controller.abort()
  await expect(p.prepare(prepareInput, { ...context, signal: controller.signal })).rejects.toThrow("CE_V2_CANCELLED")
  fail = false
  expect((await p.prepare(prepareInput, context)).handle).toMatch(/^cew_/)
  p.dispose()
})

test.each([[], ["one", "one"], [""], ["../unsafe"], [1]])("malformed selected instances refuse before resolution: %j", async (instances) => {
  const h = host(); h.deliver(carrier())
  let calls = 0
  const p = createOpenCodeV2Preparation(h.ctx, async () => { calls++; throw Error("must not resolve") })
  await expect(p.prepare({ role: ROLE, instances }, context)).rejects.toThrow("CE_V2_INSTANCES_INVALID")
  expect(calls).toBe(0)
  p.dispose()
})

test("unknown role, moved parent and mismatched original session fail closed without minting handles", async () => {
  const h = host(); h.deliver(carrier())
  const p = createOpenCodeV2Preparation(h.ctx)
  await expect(p.prepare({ role: "ce-work.unknown", instances: ["one"] }, context)).rejects.toThrow("ROLE_UNKNOWN")
  h.parent.location.directory = "/moved"
  await expect(p.prepare(prepareInput, context)).rejects.toThrow("CE_V2_LOCATION_CHANGED")
  p.dispose()
  const wrong = host(); wrong.deliver(carrier())
  const snapshot = wrong.snapshot()
  snapshot.direct.batch[0].original.sessionID = "foreign"
  wrong.setSnapshot(snapshot)
  const q = createOpenCodeV2Preparation(wrong.ctx)
  await expect(q.prepare(prepareInput, context)).rejects.toThrow("CONTEXT_STALE")
  q.dispose()
})

test("delivery/unload during held resolver invalidates its unused result and old handles; restart has no reconstructed direct intent", async () => {
  for (const mode of ["delivery", "unload"]) {
    const h = host(); h.deliver(carrier())
    let entered!: () => void, release!: () => void
    const seen = new Promise<void>((resolve) => { entered = resolve })
    const gate = new Promise<void>((resolve) => { release = resolve })
    const p = createOpenCodeV2Preparation(h.ctx, async (request: any, ctx: any) => {
      const result = await resolveOpenCodeV2(request, ctx)
      if (request.action === "resolve_batch") { entered(); await gate }
      return result
    })
    const pending = p.prepare(prepareInput, context)
    await seen
    if (mode === "delivery") h.deliver(carrier(), 2)
    else p.dispose()
    release()
    await expect(pending).rejects.toThrow(mode === "delivery" ? "CE_V2_DELIVERY_CHANGED" : "CE_V2_UNLOADED")
    p.dispose()
  }
  const h = host(); h.deliver(carrier())
  const before = createOpenCodeV2Preparation(h.ctx)
  const old = await before.prepare(prepareInput, context)
  before.dispose()
  h.setSnapshot({ epoch: "restarted", generation: 0, batch: [], direct: { generation: 0, deliveryGeneration: 0, batch: [] } })
  const after = createOpenCodeV2Preparation(h.ctx)
  await expect(after.claim(old.handle, expected)).rejects.toThrow("CE_V2_HANDLE_UNKNOWN")
  const fresh = await after.prepare(prepareInput, context)
  expect((await after.claim(fresh.handle, expected)).snapshot.intents).toEqual([])
  after.dispose()
})

test("unload during carrier interpretation cannot consume captured model-context bytes", async () => {
  const h = host(); h.deliver(carrier())
  let entered!: () => void, release!: () => void
  const seen = new Promise<void>((resolve) => { entered = resolve })
  const gate = new Promise<void>((resolve) => { release = resolve })
  const p = createOpenCodeV2Preparation(h.ctx, async (request: any, ctx: any) => {
    const result = await resolveOpenCodeV2(request, ctx)
    entered(); await gate
    return result
  })
  const text = carrier()
  const event = projection(text)
  const pending = p.stripText(event, context)
  await seen
  p.dispose(); release()
  await expect(pending).rejects.toThrow("CE_V2_UNLOADED")
  expect(event.sources[0].text).toBe(text)
})

test("carrier-hook acquisition failure retains both rollback errors and invalidates prepared-tool authority", async () => {
  const h = host(); h.deliver(carrier())
  const hookError = Error("hook acquisition failed"), disposalError = Error("tool disposal failed")
  const transform = h.ctx.tool.transform
  h.ctx.tool.transform = async (callback: any) => {
    await transform(callback)
    return { dispose: async () => { throw disposalError } }
  }
  h.ctx.mkchad.projectText = async () => { throw hookError }
  let error: any
  try { await registerOpenCodeV2Routing(h.ctx) } catch (failure) { error = failure }
  expect(error).toBeInstanceOf(AggregateError)
  expect(error.errors).toEqual([hookError, disposalError])
  await expect(h.tools.get("ce_task_prepare").execute({ role: ROLE, instances: ["one"] }, context)).rejects.toThrow("CE_V2_UNLOADED")
})

test("routing disposal attempts every acquired registration and retains all cleanup errors", async () => {
  const h = host()
  const disposed: string[] = []
  const hookError = Error("hook cleanup failed"), toolError = Error("tool cleanup failed")
  h.ctx.mkchad.projectText = async () => ({ dispose: async () => { disposed.push("projectText"); throw hookError } })
  const transform = h.ctx.tool.transform
  h.ctx.tool.transform = async (callback: any) => {
    await transform(callback)
    return { dispose: async () => { disposed.push("tool"); throw toolError } }
  }
  const registration = await registerOpenCodeV2Routing(h.ctx)
  let error: any
  try { await registration.dispose() } catch (failure) { error = failure }
  expect(error.errors).toEqual([hookError, toolError])
  expect(disposed).toEqual(["projectText", "tool"])
  await registration.dispose()
  expect(disposed).toHaveLength(2)
})

test("review #1 large carrier-free input skips grammar IPC; carrier plus large body/attachment retains exact originals", async () => {
  for (const leading of ["", carrier().slice(0, -7)]) {
    const h = host(), text = leading + "x".repeat(300 * 1024)
    h.deliver(text)
    const snapshot = h.snapshot()
    snapshot.direct.batch[0].original.files = [{ uri: "data:text/plain;base64," + Buffer.alloc(300 * 1024, 65).toString("base64") }]
    snapshot.direct.batch[0].original.metadata = { productOnly: "private-product-marker" }
    h.setSnapshot(snapshot)
    const requests: any[] = [], responses: any[] = []
    const p = createOpenCodeV2Preparation(h.ctx, async (r: any, c: any) => {
      requests.push(r)
      const response = await resolveOpenCodeV2(r, c)
      responses.push(response)
      return response
    })
    try {
      const event = projection(text)
      await p.stripText(event, context)
      expect(event.sources[0].text).toBe("x".repeat(300 * 1024))
      const wave = await p.prepare(prepareInput, context)
      const claim = await p.claim(wave.handle, expected)
      expect(claim.directBatch).toEqual(snapshot.direct.batch)
      expect(Object.isFrozen(claim.directBatch[0].original.files)).toBe(true)
      const grammar = requests.filter((r) => r.action === "v2_delivery_intent")
      expect(grammar).toHaveLength(leading ? 1 : 0)
      for (const r of grammar) {
        expect(Buffer.byteLength(JSON.stringify(r))).toBeLessThanOrEqual(262144)
        expect(JSON.stringify(r)).not.toContain("data:text/plain")
        expect(JSON.stringify(r)).not.toContain("private-product-marker")
        expect(JSON.stringify(r)).not.toContain("x".repeat(100))
      }
      expect(JSON.stringify(responses)).not.toContain("x".repeat(100))
      h.setSnapshot({ ...snapshot, generation: 2, batch: [{ type: "synthetic", origin: "internal" }] })
      event.sources[0].text = text
      await p.stripText(event, context)
      expect(event.sources[0].text).toBe("x".repeat(300 * 1024))
      expect((await p.prepare({ role: ROLE, instances: ["continuation"] }, context)).kind).toBe("native")
    } finally { p.dispose() }
  }
})

test("review #2/#4 one dedicated projector consumes complete command source before title/primary/generate/compaction", async () => {
  const h = host(); h.deliver(carrier())
  const snapshot = h.snapshot(); snapshot.direct.batch[0].original.command = "ce-work"; h.setSnapshot(snapshot)
  const hooks: any[] = [], disposed: string[] = []
  ;(h.ctx.session as any).hook = async () => { throw Error("late sanitizers must not register") }
  h.ctx.mkchad.projectText = async (fn: any) => { hooks.push(fn); return { dispose: async () => { disposed.push("projectText") } } }
  const registration = await registerOpenCodeV2Routing(h.ctx)
  try {
    expect(hooks).toHaveLength(1)
    for (const name of ["title", "primary", "generate", "compaction"]) for (const [before, after] of [["", ""], ["template before\n", "\ntemplate after"]]) {
      const event = projection(before + carrier() + after, "direct-1", name)
      await hooks[0](event, context)
      expect(event.sources[0].text).toBe(before + "product" + after)
      expect(event.sources[0].source.text).toBe(before + carrier() + after)
    }
  } finally { await registration.dispose() }
  expect(disposed).toEqual(["projectText"])
})

test("review #3 configured external preparation ignores unrelated role/class and matching inherit; matching task external refuses", async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), "ce-v2-external-")), previous = process.env.COMPOUND_ENGINEERING_HOME
  process.env.COMPOUND_ENGINEERING_HOME = home
  try {
    await writeFile(path.join(home, "config.yaml"), "routing:\n  profiles:\n    selected:\n      candidates:\n        - { harness: claude, model: sonnet }\n  classes:\n    implementation: { profile: selected, policy: require }\n")
    for (const value of [{ role: "ce-work.review-fixer", binding: "ce-default" }, { class: "review", binding: "ce-default" }, { role: ROLE, binding: "inherit" },
      { role: ROLE, binding: { policy: "require", candidates: [{ harness: "claude", model: "sonnet" }] } }]) {
      const h = host(); h.deliver(`[[ce-routing-intent/v1 ${Buffer.from(JSON.stringify(value)).toString("base64url")}]]\nproduct`)
      const p = createOpenCodeV2Preparation(h.ctx)
      try {
        if (typeof value.binding === "object") await expect(p.prepare(prepareInput, context)).rejects.toThrow("DIRECT_EXTERNAL_UNSUPPORTED")
        else {
          const wave = await p.prepare(prepareInput, context)
          expect(wave.kind).toBe("external")
          expect(wave.handle).toBeNull()
          expect(wave.comparison).toMatchObject({ protocol: "ce-opencode-external-handoff/v1",
            source_revisions: { global: expect.any(String), project: expect.any(String) },
            bindings: [{ instance: "one", binding_digest: expect.any(String) }, { instance: "two", binding_digest: expect.any(String) }] })
        }
      } finally { p.dispose() }
    }
  } finally {
    if (previous === undefined) delete process.env.COMPOUND_ENGINEERING_HOME
    else process.env.COMPOUND_ENGINEERING_HOME = previous
    await rm(home, { recursive: true, force: true })
  }
})

test("review #4 configured command exact/original spans preserve templates, ambiguous transformations and unrelated bytes", async () => {
  const h = host(); h.deliver(carrier())
  const snapshot = h.snapshot(); snapshot.direct.batch[0].original.command = "ce-work"; h.setSnapshot(snapshot)
  const p = createOpenCodeV2Preparation(h.ctx)
  try {
    for (const [text, stripped] of [[carrier(), "product"], ["before\n" + carrier() + "\nafter", "before\nproduct\nafter"],
      [carrier() + carrier(), carrier() + carrier()], [carrier().replace("product", "changed"), carrier().replace("product", "changed")]]) {
      const event = projection(text)
      await p.stripText(event, context)
      expect(event.sources[0].text).toBe(stripped)
    }
    for (const event of [projection(carrier(), "internal"), projection(carrier(), "child"),
      projection("different bytes"), { ...projection(carrier()), sources: [...projection(carrier()).sources, ...projection(carrier()).sources] }]) {
      const before = JSON.stringify(event)
      await p.stripText(event, context)
      expect(JSON.stringify(event)).toBe(before)
    }
    const child = host(); child.setSnapshot({ epoch: "child", generation: 1, batch: [], direct: { generation: 0, deliveryGeneration: 0, batch: [] } })
    const q = createOpenCodeV2Preparation(child.ctx)
    const event = projection(carrier())
    await q.stripText(event, context)
    expect(event.sources[0].text).toBe(carrier())
    q.dispose()
  } finally { p.dispose() }
})

test("bounded carrier partitions preserve every valid span and whole-batch ambiguity; oversized control is inert", async () => {
  const padded = (binding: string) => `[[ce-routing-intent/v1 ${Buffer.from(" ".repeat(90000) + JSON.stringify({ role: ROLE, binding })).toString("base64url")}]]\nbody`
  for (const different of [false, true]) {
    const h = host(); h.deliver(padded("ce-default"))
    const snapshot = h.snapshot()
    snapshot.direct.batch = [0, 1, 2].map((index) => ({ ...snapshot.batch[0], messageID: `partition-${index}`, original: { sessionID: "session", text: padded(different && index === 2 ? "inherit" : "ce-default") } }))
    snapshot.direct.batch.push({ ...snapshot.batch[0], messageID: "oversized", original: { sessionID: "session", text: "[[ce-routing-intent/v1 " + "A".repeat(300000) + "]]\nordinary" } })
    snapshot.direct.batch.push({ ...snapshot.batch[0], messageID: "ordinary", original: { sessionID: "session", text: "ordinary".repeat(50000) } })
    h.setSnapshot(snapshot)
    const requests: any[] = []
    const p = createOpenCodeV2Preparation(h.ctx, async (r: any, c: any) => { requests.push(r); return resolveOpenCodeV2(r, c) })
    try {
      const event = { sessionID: "session", kind: "compaction", sources: snapshot.direct.batch.map((f: any) => ({ source: { messageID: f.messageID, text: f.original.text }, text: f.original.text })) }
      await p.stripText(event, context)
      expect(event.sources.slice(0, 3).map((s: any) => s.text)).toEqual(["body", "body", "body"])
      expect(event.sources[3].text).toBe(snapshot.direct.batch[3].original.text)
      expect(event.sources[4].text).toBe(snapshot.direct.batch[4].original.text)
      const grammar = requests.filter((r) => r.action === "v2_delivery_intent")
      expect(grammar).toHaveLength(2)
      expect(grammar.flatMap((r) => r.frames).map((f) => f.messageID)).toEqual(["partition-0", "partition-1", "partition-2"])
      for (const r of grammar) expect(Buffer.byteLength(JSON.stringify(r))).toBeLessThanOrEqual(262144)
      if (different) await expect(p.prepare(prepareInput, context)).rejects.toThrow("CE_V2_INTENT_AMBIGUOUS")
      else expect((await p.prepare(prepareInput, context)).kind).toBe("native")
    } finally { p.dispose() }
  }
})

test("surviving owner resets unused handles and consumed spans on same-ID same-generation new epoch, not returned claims", async () => {
  const h = host(); h.deliver(exactRoute("fixture/chat"))
  const p = createOpenCodeV2Preparation(h.ctx)
  try {
    const wave = await p.prepare(prepareInput, context), claim = await p.claim(wave.handle, expected), before = JSON.stringify(claim)
    const snapshot = h.snapshot(); snapshot.epoch = "new-epoch"; snapshot.direct.batch[0].original.text = exactRoute("fixture/other"); h.setSnapshot(snapshot)
    await expect(p.claim(wave.handle, { ...expected, instance: "two" })).rejects.toThrow("CE_V2_HANDLE_UNKNOWN")
    const event = projection(exactRoute("fixture/chat"))
    await p.stripText(event, context)
    expect(event.sources[0].text).toBe(exactRoute("fixture/chat"))
    const fresh = await p.prepare(prepareInput, context)
    expect((await p.claim(fresh.handle, { ...expected, instance: "two" })).resolution.binding.candidates[0].model).toBe("fixture/other")
    expect(JSON.stringify(claim)).toBe(before)
    expect(Object.isFrozen(claim)).toBe(true)
  } finally { p.dispose() }
})

test.each([{ agents: [] }, { agents: [{ id: "general", mode: "primary", permissions: [] }] }])("missing/primary-only native general reserves no handle; explicit same-generation recovery: %j", async ({ agents }) => {
  const h = host(); h.deliver(carrier())
  const list = h.ctx.agent.list; h.ctx.agent.list = async () => ({ data: agents })
  const p = createOpenCodeV2Preparation(h.ctx)
  try {
    await expect(p.prepare(prepareInput, context)).rejects.toThrow("CE_V2_NATIVE_CONTEXT")
    h.ctx.agent.list = list
    expect((await p.prepare(prepareInput, context)).handle).toMatch(/^cew_/)
  } finally { p.dispose() }
})

test("projection acquisition failure rolls back tools and retains every error", async () => {
  const h = host(), order: string[] = [], errors = [Error("projection acquisition"), Error("tool cleanup")]
  const transform = h.ctx.tool.transform
  h.ctx.tool.transform = async (fn: any) => { await transform(fn); return { dispose: async () => { order.push("tool"); throw errors[1] } } }
  h.ctx.mkchad.projectText = async () => { throw errors[0] }
  let failure: any
  try { await registerOpenCodeV2Routing(h.ctx) } catch (error) { failure = error }
  expect(failure.errors).toEqual(errors)
  expect(order).toEqual(["tool"])
  await expect(h.tools.get("ce_task_prepare").execute(prepareInput, context)).rejects.toThrow("CE_V2_UNLOADED")
})

const waitFile = async (file: string) => {
  const deadline = Date.now() + 3000
  while (Date.now() < deadline) {
    try { await access(file); return } catch {}
    await Bun.sleep(10)
  }
  throw Error("fixture startup deadline")
}

test("title before primary and same-session concurrent projections resolve authority once without reparsing huge product", async () => {
  for (const leading of ["", carrier().slice(0, -7)]) {
    const h = host(), raw = leading + "ordinary ".repeat(40000)
    h.deliver(raw)
    const requests: any[] = []
    const p = createOpenCodeV2Preparation(h.ctx, async (r: any, c: any) => { requests.push(r); return resolveOpenCodeV2(r, c) })
    try {
      const title = projection(raw, "direct-1", "title"), primary = projection(raw)
      await Promise.all([p.stripText(title, context), p.stripText(primary, context)])
      expect(title.sources[0].text).toBe("ordinary ".repeat(40000))
      expect(primary.sources[0].text).toBe(title.sources[0].text)
      expect(title.sources[0].source.text).toBe(raw)
      expect(requests.filter((r) => r.action === "v2_delivery_intent")).toHaveLength(leading ? 1 : 0)
      const wave = await p.prepare(prepareInput, context)
      expect((await p.claim(wave.handle, expected)).directBatch[0].original.text).toBe(raw)
    } finally { p.dispose() }
  }
})

test.each(["epoch", "direct", "abort", "unload"])("held projection %s refuses stale draft and cannot revive unused handles", async (mode) => {
  const h = host(); h.deliver(carrier())
  let entered!: () => void, release!: () => void, held = false
  const seen = new Promise<void>((r) => { entered = r }), gate = new Promise<void>((r) => { release = r })
  const controller = new AbortController()
  const p = createOpenCodeV2Preparation(h.ctx, async (r: any, c: any) => {
    expect(c.signal).toBe(held ? controller.signal : context.signal)
    const result = await resolveOpenCodeV2(r, c)
    if (held) { entered(); await gate }
    return result
  })
  try {
    const old = await p.prepare(prepareInput, context), claim = await p.claim(old.handle, expected), before = JSON.stringify(claim)
    h.deliver(carrier(), 2)
    held = true
    const event = projection(carrier(), "direct-2", "title")
    const pending = p.stripText(event, { signal: controller.signal })
    await seen
    if (mode === "direct") h.deliver(carrier(), 3)
    if (mode === "epoch") { const next = h.snapshot(); next.epoch = "new-epoch"; h.setSnapshot(next) }
    if (mode === "abort") controller.abort()
    if (mode === "unload") p.dispose()
    release()
    await expect(pending).rejects.toThrow(mode === "abort" ? "CE_V2_CANCELLED" : mode === "unload" ? "CE_V2_UNLOADED" : "CE_V2_DELIVERY_CHANGED")
    expect(event.sources[0].text).toBe(carrier())
    expect(JSON.stringify(claim)).toBe(before)
    held = false
    if (mode !== "unload") {
      await expect(p.claim(old.handle, { ...expected, instance: "two" })).rejects.toThrow("CE_V2_HANDLE_UNKNOWN")
      expect((await p.prepare(prepareInput, context)).handle).toMatch(/^cew_/)
    }
  } finally { release(); p.dispose() }
})

test("source correlation and current editable composition both required; source drafts never supply authority", async () => {
  for (const command of [false, true]) {
    const h = host(); h.deliver(carrier())
    if (command) { const s = h.snapshot(); s.direct.batch[0].original.command = "ce-work"; h.setSnapshot(s) }
    const p = createOpenCodeV2Preparation(h.ctx)
    try {
      const raw = command ? "before\n" + carrier() + "\nafter" : carrier()
      for (const [source, current, after] of [[raw, raw, raw.replace(carrier(), "product")],
        [raw, raw.replace("product", "earlier plugin edit"), raw.replace("product", "earlier plugin edit")],
        ["substituted source", raw, raw], [raw, "earlier-prefix\n" + raw + "\nearlier-suffix", command ? "earlier-prefix\n" + raw.replace(carrier(), "product") + "\nearlier-suffix" : "earlier-prefix\n" + raw + "\nearlier-suffix"]]) {
        const event = projection(source); event.sources[0].text = current
        await p.stripText(event, context)
        expect(event.sources[0].text).toBe(after)
        expect(event.sources[0].source.text).toBe(source)
      }
    } finally { p.dispose() }
  }
  const h = host(); h.deliver("ordinary accepted text")
  const p = createOpenCodeV2Preparation(h.ctx)
  try {
    const event = projection(carrier(), "direct-1", "title")
    await p.stripText(event, context)
    expect(event.sources[0].text).toBe(carrier())
    const wave = await p.prepare(prepareInput, context)
    expect((await p.claim(wave.handle, expected)).snapshot.intents).toEqual([])
  } finally { p.dispose() }
})

test("abort during awaited native fact read prevents draft changes and grammar work", async () => {
  const h = host(); h.deliver(carrier())
  const read = h.ctx.mkchad.delivery, controller = new AbortController()
  h.ctx.mkchad.delivery = async () => { const result = await read(); controller.abort(); return result }
  let calls = 0
  const p = createOpenCodeV2Preparation(h.ctx, async (r: any, c: any) => { calls++; return resolveOpenCodeV2(r, c) })
  const event = projection(carrier())
  try {
    await expect(p.stripText(event, { signal: controller.signal })).rejects.toThrow("CE_V2_CANCELLED")
    expect(event.sources[0].text).toBe(carrier())
    expect(calls).toBe(0)
  } finally { p.dispose() }
})

test.each(["abort", "timeout", "stdout", "stderr", "stdin", "malformed", "nonzero", "refused"])("real v2 resolver lifecycle %s closes owned child before settlement and same-generation retry succeeds", async (mode) => {
  const root = await mkdtemp(path.join(os.tmpdir(), "ce-v2-lifecycle-"))
  await mkdir(path.join(root, "plugins"))
  await writeFile(path.join(root, "package.json"), '{"type":"module"}')
  await copyFile(path.resolve(import.meta.dir, "../.opencode/plugins/ce-routing-adapter-v2.js"), path.join(root, "plugins/adapter.js"))
  await copyFile(path.resolve(import.meta.dir, "../.opencode/plugins/ce-retirement-v2.js"), path.join(root, "plugins/ce-retirement-v2.js"))
  const actualWrapper = path.resolve(import.meta.dir, "../.opencode/plugins/ce-routing-host.py")
  await writeFile(path.join(root, "plugins/ce-routing-host.py"), `import json, os, pathlib, runpy, sys, time
root = pathlib.Path(${JSON.stringify(root)})
mode = (root / 'mode').read_text()
if mode == 'success':
    runpy.run_path(${JSON.stringify(actualWrapper)}, run_name='__main__')
    raise SystemExit(0)
(root / 'started').write_text(str(os.getpid()))
while not (root / 'release').exists(): time.sleep(.005)
if mode in ('abort', 'timeout'): time.sleep(30)
elif mode == 'stdout': sys.stdout.write('x' * 1048577); sys.stdout.flush(); time.sleep(30)
elif mode == 'stderr': sys.stderr.write('x' * 65537); sys.stderr.flush(); time.sleep(30)
elif mode == 'stdin': os.close(0); time.sleep(30)
elif mode == 'malformed': print('not json')
elif mode in ('nonzero', 'refused'):
    print(json.dumps({'ok': False, 'error': {'code': 'FIXTURE_REFUSAL'}}))
    raise SystemExit(7 if mode == 'nonzero' else 0)
`)
  await writeFile(path.join(root, "mode"), mode)
  const module = await import(pathToFileURL(path.join(root, "plugins/adapter.js")).href)
  const h = host(); h.deliver(mode === "abort" ? carrier() : "ordinary no grammar")
  const controller = new AbortController()
  const p = module.createOpenCodeV2Preparation(h.ctx, (request: any, c: any) => module.resolveOpenCodeV2(mode === "stdin" && !success ? { ...request, padding: "x".repeat(8 * 1024 * 1024) } : request, c))
  let success = false, probe: ReturnType<typeof spawn> | undefined
  try {
    const started = Date.now()
    const event = projection(carrier())
    const pending = (mode === "abort" ? p.stripText(event, { signal: controller.signal }) : p.prepare(prepareInput, { ...context, signal: controller.signal })).then(() => ({ error: undefined }), (error: any) => ({ error }))
    await waitFile(path.join(root, "started"))
    const pid = Number(await readFile(path.join(root, "started"), "utf8"))
    // Acquire a kernel handle while this newly created fixture child is held alive.
    probe = spawn("python3", ["-I", "-S", "-c", `import os, select, sys
fd = os.pidfd_open(${pid})
print('attached', flush=True)
for line in sys.stdin:
    print('closed' if select.select([fd], [], [], 0)[0] else 'live', flush=True)
os.close(fd)
`], { stdio: ["pipe", "pipe", "pipe"] })
    const lines = createInterface({ input: probe.stdout! })[Symbol.asyncIterator]()
    expect((await lines.next()).value).toBe("attached")
    await writeFile(path.join(root, "release"), "go")
    if (mode === "abort") controller.abort()
    const { error } = await pending
    expect(error).toBeDefined()
    if (mode === "abort") expect(event.sources[0].text).toBe(carrier())
    probe.stdin!.write("probe\n")
    expect((await lines.next()).value).toBe("closed")
    const code = mode === "abort" ? "CE_V2_CANCELLED" : mode === "timeout" ? "CE_V2_RESOLVER_TIMEOUT" : mode === "stdout" || mode === "stderr" ? "CE_V2_RESOLVER_OUTPUT" : mode === "stdin" ? "CE_V2_RESOLVER_IO" : mode === "malformed" ? undefined : "FIXTURE_REFUSAL"
    if (code) expect(error.code).toBe(code)
    else expect(error).toBeInstanceOf(SyntaxError)
    if (mode === "timeout") {
      expect(Date.now() - started).toBeGreaterThanOrEqual(9900)
      expect(Date.now() - started).toBeLessThan(13000)
    }
    success = true
    await writeFile(path.join(root, "mode"), "success")
    const retry = await p.prepare(prepareInput, context)
    expect(retry.handle).toMatch(/^cew_/)
    expect((await p.claim(retry.handle, expected)).direct.generation).toBe(1)
  } finally {
    p.dispose()
    if (probe) {
      const closed = new Promise<void>((resolve) => probe!.once("close", () => resolve()))
      probe.stdin!.end()
      await closed
    }
    await rm(root, { recursive: true, force: true })
  }
}, 20000)

test("real v2 resolver unavailable python is a scoped spawn failure with explicit recovery", async () => {
  const previous = process.env.PATH, h = host(); h.deliver("ordinary")
  const p = createOpenCodeV2Preparation(h.ctx)
  try {
    process.env.PATH = os.tmpdir()
    await expect(p.prepare(prepareInput, context)).rejects.toMatchObject({ code: "ENOENT" })
    process.env.PATH = previous
    expect((await p.prepare(prepareInput, context)).handle).toMatch(/^cew_/)
  } finally { process.env.PATH = previous; p.dispose() }
})

import { expect, test } from "bun:test"
import { mkdtemp, mkdir, readFile, writeFile, lstat, rm, symlink } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { createOpenCodeV2Retirement } from "../.opencode/plugins/ce-routing-adapter-v2.js"
import { lifecycle } from "./fixtures/opencode-v2-lifecycle"

async function fixture() {
  const base = await mkdtemp(path.join(os.tmpdir(), "ce-v2-retirement-"))
  const location = path.join(base, "project")
  await mkdir(location)
  await writeFile(path.join(location, "protected-user-file"), "unrelated fixture work")
  const life = lifecycle(), native = new Map<string, any>(), retired: any[] = [], reads: any[] = []
  const ctx: any = { location: { directory: location }, storage: life.storage, event: life.event, mkchad: {
    subagentScratch: true,
    environment: async ({ sessionID }: any) => { reads.push(sessionID); return { TMPDIR: base, NATIVE_CANARY: "parent", PRIVATE_VALUE: "must-not-persist" } },
    reconcileSubagent: async (correlation: any) => structuredClone(native.get(correlation.requestID) ?? { state: "unknown" }),
    retireSubagent: async (reference: any) => { retired.push(structuredClone(reference)); native.delete(reference.requestID); return { state: "retired" } },
  } }
  const managers: any[] = []
  const manager = () => { const value = createOpenCodeV2Retirement(ctx); managers.push(value); return value }
  const allocate = async (owner: any, id = "cex_first") => {
    const attempt: any = { requestID: id, correlation: { parentSessionID: "parent", messageID: "message", toolCallID: id, requestID: id } }
    const directory = await owner.allocate(attempt)
    attempt.binding = { requestID: id, request: { promptDigest: "digest-only" }, delivery: { epoch: "epoch", generation: 1 },
      child: { scratch: { directory }, permissions: [] } }
    await owner.bind(attempt)
    attempt.bound = true
    const facts = { state: "unsettled", binding: structuredClone(attempt.binding),
      reference: { id: "ref-" + id, ...attempt.correlation, childSessionID: "child-" + id, inputMessageID: "input-" + id },
      jobGeneration: "job-" + id, drainGeneration: "drain-" + id,
      scratch: { directory, environment: "active" }, info: { status: "running", output: "PRIVATE_WORKER_OUTPUT" } }
    native.set(id, facts)
    return { attempt, facts, directory }
  }
  const close = async () => { for (const owner of managers) await owner.dispose(); await rm(base, { recursive: true, force: true }) }
  return { base, ctx, native, retired, reads, life, manager, allocate, close }
}

test("U12 refuses missing/false native scratch and incomplete storage before allocation", async () => {
  const h = await fixture()
  try {
    for (const value of [undefined, false]) {
      h.ctx.mkchad.subagentScratch = value
      expect(() => h.manager()).toThrow("subagentScratch")
    }
    h.ctx.mkchad.subagentScratch = true
    h.ctx.storage.scan = undefined
    expect(() => h.manager()).toThrow("ctx.storage.scan")
    expect(h.life.records.size).toBe(0)
    expect(h.reads).toEqual([])
  } finally { await h.close() }
})

test("private roots use the parent's session environment, never persist its values or output", async () => {
  const h = await fixture(), owner = h.manager()
  try {
    const a = await h.allocate(owner), b = await h.allocate(owner, "cex_second")
    expect(a.directory).not.toBe(b.directory)
    expect(path.dirname(path.dirname(a.directory))).toBe(h.base)
    expect((await lstat(a.directory)).mode & 0o777).toBe(0o700)
    expect(h.reads).toEqual(["parent", "parent"])
    await owner.observe(a.attempt, a.facts)
    const persisted = JSON.stringify([...h.life.records.values()])
    expect(persisted).not.toContain("PRIVATE_VALUE")
    expect(persisted).not.toContain("must-not-persist")
    expect(persisted).not.toContain("PRIVATE_WORKER_OUTPUT")
  } finally { await h.close() }
})

test.each(["unknown", "unsettled", "active", "retained"])("%s native proof never deletes or acknowledges scratch", async (state) => {
  const h = await fixture(), owner = h.manager()
  try {
    const { attempt, facts, directory } = await h.allocate(owner)
    if (state === "unknown") h.native.clear()
    else if (state !== "unsettled") { facts.state = "settled"; facts.scratch.environment = state }
    if (state !== "unknown") await owner.observe(attempt, facts)
    expect((await owner.release(attempt)).state).toBe("retained")
    expect((await owner.recover())[0].state).toBe("retained")
    expect((await lstat(directory)).isDirectory()).toBe(true)
    expect(h.retired).toEqual([])
    expect(h.life.records.size).toBe(1)
  } finally { await h.close() }
})

test("exact released settlement deletes owned contents before acknowledging one receipt", async () => {
  const h = await fixture(), owner = h.manager()
  try {
    const { attempt, facts, directory } = await h.allocate(owner)
    await writeFile(path.join(directory, "worker-output"), "fixture data")
    facts.state = "settled"; facts.scratch.environment = "released"
    await owner.observe(attempt, facts)
    h.ctx.mkchad.retireSubagent = async (reference: any) => {
      await expect(lstat(directory)).rejects.toMatchObject({ code: "ENOENT" })
      h.retired.push(reference); return { state: "retired" }
    }
    expect(await owner.release(attempt)).toEqual({ state: "retired" })
    expect(await owner.recover()).toEqual([])
    expect(h.retired).toEqual([facts.reference])
    expect(h.life.records.size).toBe(0)
  } finally { await h.close() }
})

test("active consumer prevents recovery from retiring its output evidence prematurely", async () => {
  const h = await fixture(), owner = h.manager()
  try {
    const { attempt, facts, directory } = await h.allocate(owner)
    facts.state = "settled"; facts.scratch.environment = "released"
    await owner.observe(attempt, facts)
    expect(await owner.recover()).toEqual([{ state: "retained", reason: "active-consumer" }])
    expect(h.retired).toEqual([])
    expect((await lstat(directory)).isDirectory()).toBe(true)
    expect(await owner.release(attempt)).toEqual({ state: "retired" })
  } finally { await h.close() }
})

test("unload transfers only cleanup records; later exact settlement cleans without execution", async () => {
  const h = await fixture(), first = h.manager()
  try {
    const { attempt, facts, directory } = await h.allocate(first)
    await first.observe(attempt, facts)
    await first.dispose()
    expect((await first.release(attempt)).state).toBe("retained")
    const next = h.manager()
    expect((await next.recover())[0].state).toBe("retained")
    expect((await lstat(directory)).isDirectory()).toBe(true)
    facts.state = "settled"; facts.scratch.environment = "released"
    expect(await next.recover()).toEqual([{ state: "retired" }])
    expect(h.retired).toEqual([facts.reference])
    expect(h.life.records.size).toBe(0)
  } finally { await h.close() }
})

test("restart with no native fact retains pending allocations and recreates no handles", async () => {
  const h = await fixture(), first = h.manager()
  try {
    const { directory } = await h.allocate(first)
    await first.dispose(); h.native.clear()
    const next = h.manager()
    expect(await next.recover()).toEqual([{ state: "retained", reason: "unknown-native-owner" }])
    expect((await lstat(directory)).isDirectory()).toBe(true)
    expect(h.retired).toEqual([])
    expect(Object.keys(next)).not.toContain("wrap")
    expect(JSON.stringify([...h.life.records.values()])).not.toContain("routing_handle")
  } finally { await h.close() }
})

test("persisted settled certificate allows restart cleanup; unknown alone cannot delete", async () => {
  const h = await fixture(), first = h.manager()
  try {
    const { attempt, facts, directory } = await h.allocate(first)
    facts.state = "settled"; facts.scratch.environment = "released"
    await first.observe(attempt, facts)
    await first.dispose(); h.native.clear()
    h.ctx.mkchad.retireSubagent = async () => ({ state: "unknown" })
    expect(await h.manager().recover()).toEqual([{ state: "retired" }])
    await expect(lstat(directory)).rejects.toMatchObject({ code: "ENOENT" })
    expect(h.life.records.size).toBe(0)
  } finally { await h.close() }
})

test("lost acknowledgment persists deleted proof and retries bookkeeping, not deletion", async () => {
  const h = await fixture(), first = h.manager()
  try {
    const { attempt, facts, directory } = await h.allocate(first)
    facts.state = "settled"; facts.scratch.environment = "released"
    await first.observe(attempt, facts)
    h.ctx.mkchad.retireSubagent = async () => { throw Error("lost acknowledgment") }
    await expect(first.release(attempt)).rejects.toThrow("lost acknowledgment")
    expect([...h.life.records.values()][0].stage).toBe("deleted")
    await expect(lstat(directory)).rejects.toMatchObject({ code: "ENOENT" })
    await first.dispose()
    h.ctx.mkchad.retireSubagent = async () => ({ state: "unknown" })
    expect(await h.manager().recover()).toEqual([{ state: "retired" }])
  } finally { await h.close() }
})

test.each(["reference", "generation", "binding", "scratch"])("reload refuses substituted %s proof", async (field) => {
  const h = await fixture(), first = h.manager()
  try {
    const { attempt, facts, directory } = await h.allocate(first)
    await first.observe(attempt, facts); await first.dispose()
    facts.state = "settled"; facts.scratch.environment = "released"
    if (field === "reference") facts.reference.childSessionID = "foreign"
    if (field === "generation") facts.drainGeneration = "foreign"
    if (field === "binding") facts.binding.child.permissions = [{ action: "*", effect: "allow", resource: "*" }]
    if (field === "scratch") facts.scratch.directory = h.base
    await expect(h.manager().recover()).rejects.toThrow("CE_V2_EXECUTION_MISMATCH")
    expect((await lstat(directory)).isDirectory()).toBe(true)
    expect(h.retired).toEqual([])
  } finally { await h.close() }
})

test.each(["marker", "directory-link", "future-record", "incomplete-certificate"])("%s never authorizes unrelated cleanup", async (mode) => {
  const h = await fixture(), first = h.manager()
  try {
    const { attempt, facts, directory } = await h.allocate(first)
    facts.state = "settled"; facts.scratch.environment = "released"
    await first.observe(attempt, facts); await first.dispose()
    const record = [...h.life.records.values()][0]
    if (mode === "marker") await writeFile(path.join(directory, ".ce-allocation.json"), "{}")
    if (mode === "directory-link") { await rm(directory, { recursive: true }); await symlink(h.base, directory) }
    if (mode === "future-record") record.protocol = "ce-native-cleanup/v2"
    if (mode === "incomplete-certificate") delete record.reference.inputMessageID
    const next = h.manager()
    if (["marker", "directory-link"].includes(mode)) await expect(next.recover()).rejects.toThrow("CE_V2_SCRATCH_OWNERSHIP")
    else expect((await next.recover())[0].state).toBe("retained")
    expect(h.retired).toEqual([])
    expect(await readFile(path.join(h.base, "project/protected-user-file"), "utf8")).toBe("unrelated fixture work")
    expect(h.life.records.size).toBe(1)
  } finally { await h.close() }
})

test("concurrent recovery coalesces and acknowledges exactly once", async () => {
  const h = await fixture(), first = h.manager()
  try {
    const { attempt, facts } = await h.allocate(first)
    facts.state = "settled"; facts.scratch.environment = "released"
    await first.observe(attempt, facts); await first.dispose()
    const next = h.manager()
    await Promise.all([next.recover(), next.recover(), next.recover()])
    expect(h.retired).toHaveLength(1)
  } finally { await h.close() }
})

test("allocation never submitted to native cleans locally without native retirement", async () => {
  const h = await fixture(), owner = h.manager()
  try {
    const attempt: any = { requestID: "cex_local", correlation: { parentSessionID: "parent", messageID: "m", toolCallID: "t", requestID: "cex_local" } }
    const directory = await owner.allocate(attempt)
    expect(await owner.release(attempt)).toEqual({ state: "retired" })
    await expect(lstat(directory)).rejects.toMatchObject({ code: "ENOENT" })
    expect(h.retired).toEqual([])
  } finally { await h.close() }
})

test("scoped event subscription invalidates deleted/moved handles and closes on disposal", async () => {
  const h = await fixture(), owner = h.manager(), invalidated: string[] = []
  try {
    await owner.start((id: string) => { invalidated.push(id) })
    h.life.emit({ type: "session.moved", data: { sessionID: "moved" } })
    h.life.emit({ type: "session.deleted", data: { sessionID: "deleted" } })
    for (let count = 0; count < 20 && invalidated.length < 2; count++) await new Promise((resolve) => setTimeout(resolve, 1))
    expect(invalidated).toEqual(["moved", "deleted"])
    await owner.dispose()
    h.life.emit({ type: "session.deleted", data: { sessionID: "after-dispose" } })
    expect(invalidated).toEqual(["moved", "deleted"])
  } finally { await h.close() }
})

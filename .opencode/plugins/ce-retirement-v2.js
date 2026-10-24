/** Private native-v2 scratch allocation and cleanup-only recovery; no executor or dispatch authority. */
import { randomBytes } from "node:crypto"
import { mkdir, mkdtemp, chmod, lstat, readFile, writeFile, rm } from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { isDeepStrictEqual } from "node:util"

const prefix = "retirement/v1/"
const uid = process.geteuid?.() ?? process.getuid?.()
const namespace = `ce-opencode-v2-${uid}`
const marker = ".ce-allocation.json"
const failure = (code) => Object.assign(new Error(`${code}: native CE scratch retained`), { code })
const clone = (value) => structuredClone(value)
const correlationFields = ["parentSessionID", "messageID", "toolCallID", "requestID"]

/**
 * Refuse unsupported hosts before any allocation, subscriptions or registration.
 * @param {object} ctx Native Promise context with actual scratch capability,
 * storage get/set/remove/scan and abortable event.subscribe.
 * @returns {void} No work or filesystem mutation.
 * @throws {Error} CE_V2_UNSUPPORTED_HOST when a required capability is absent.
 */
export function requireOpenCodeV2Retirement(ctx) {
  if (uid === undefined || ctx?.mkchad?.subagentScratch !== true) throw failure("CE_V2_UNSUPPORTED_HOST: ctx.mkchad.subagentScratch")
  for (const [domain, name] of [["event", "subscribe"], ...["get", "set", "remove", "scan"].map((name) => ["storage", name])]) {
    if (typeof ctx?.[domain]?.[name] !== "function") throw failure(`CE_V2_UNSUPPORTED_HOST: ctx.${domain}.${name}`)
  }
}

/**
 * Own private allocations and bounded cleanup-only recovery in native plugin KV.
 * @param {object} ctx Qualified native MkChad, storage and event domains.
 * @returns {object} allocate(attempt), bind(attempt), observe(attempt,facts),
 * release(attempt), recover(), start(invalidate) and async dispose(). Allocations
 * inherit the parent's effective temp placement via the session environment API;
 * the native exact Scope owns variable inheritance/restoration. Allocation proof
 * and exact binding/reference/generations are persisted, never prompts, environment
 * contents, serving output, routing handles or executable state. Only settled
 * released/unapplied native facts or locally proven unsubmitted allocation permit
 * deletion. Recovery reads at most 64 records per pass, with a 256-record ceiling.
 * Reload/restart can recover cleanup certificates, never preparation/dispatch.
 * @throws {Error} On unsupported host, capacity, malformed placement/ownership or
 * filesystem/storage failure. Unknown/unsettled/retained proof keeps scratch. A
 * deleted certificate survives lost acknowledgment; unknown can complete that
 * bookkeeping only after certified deletion, never authorize new deletion.
 */
export function createOpenCodeV2Retirement(ctx) {
  requireOpenCodeV2Retirement(ctx)
  const activation = randomBytes(24).toString("base64url"), busy = new Set(), locks = new Map()
  const controller = new AbortController()
  let disposed = false, timer, listener, recovering, cursor
  const active = () => { if (disposed) throw failure("CE_V2_UNLOADED") }
  const serial = async (id, operation) => {
    const prior = locks.get(id) ?? Promise.resolve()
    const next = prior.catch(() => {}).then(operation)
    locks.set(id, next)
    try { return await next } finally { if (locks.get(id) === next) locks.delete(id) }
  }
  const key = (id) => prefix + id
  const save = (record) => ctx.storage.set(key(record.requestID), record)
  const valid = (record, storageKey) => record?.protocol === "ce-native-cleanup/v1"
    && /^[A-Za-z0-9_-]{1,128}$/.test(record.requestID) && storageKey === key(record.requestID)
    && typeof record.token === "string" && /^[a-f0-9]{64}$/.test(record.token)
    && typeof record.root === "string" && path.isAbsolute(record.root) && path.basename(record.root) === namespace
    && typeof record.directory === "string" && path.dirname(record.directory) === record.root
    && /^task-[A-Za-z0-9_-]+$/.test(path.basename(record.directory))
    && record.location === ctx.location.directory
    && correlationFields.every((field) => typeof record.correlation?.[field] === "string" && record.correlation[field])
    && record.correlation.requestID === record.requestID
    && ["allocated", "pending", "ready", "deleted"].includes(record.stage)
    && (record.stage === "allocated" || record.localUnsubmitted === true || record.binding?.requestID === record.requestID
      && record.binding.child?.scratch?.directory === record.directory)
  const exact = (record, facts) => facts && ["unsettled", "settled"].includes(facts.state)
    && facts.reference?.id && facts.reference.childSessionID && facts.reference.inputMessageID
    && correlationFields.every((field) => facts.reference[field] === record.correlation[field])
    && isDeepStrictEqual(facts.binding, record.binding)
    && (!record.reference || isDeepStrictEqual(record.reference, facts.reference))
    && (!record.jobGeneration || record.jobGeneration === facts.jobGeneration)
    && (!record.drainGeneration || record.drainGeneration === facts.drainGeneration)
    && facts.scratch?.directory === record.directory
  const certificate = (record) => record.localUnsubmitted === true || record.certified === true
    && typeof record.reference?.id === "string" && typeof record.reference.childSessionID === "string" && typeof record.reference.inputMessageID === "string"
    && correlationFields.every((field) => record.reference[field] === record.correlation[field])
    && typeof record.jobGeneration === "string" && record.jobGeneration && typeof record.drainGeneration === "string" && record.drainGeneration
    && ["released", "unapplied"].includes(record.environment)
  async function removeOwned(record) {
    const info = await lstat(record.directory).catch((error) => { if (error.code !== "ENOENT") throw error })
    if (!info) return
    const root = await lstat(record.root)
    if (!root.isDirectory() || root.isSymbolicLink() || root.uid !== uid || root.mode & 0o077
      || !info.isDirectory() || info.isSymbolicLink() || info.uid !== uid) throw failure("CE_V2_SCRATCH_OWNERSHIP")
    const proofPath = path.join(record.directory, marker), proofInfo = await lstat(proofPath)
    if (!proofInfo.isFile() || proofInfo.isSymbolicLink() || proofInfo.size > 4096) throw failure("CE_V2_SCRATCH_OWNERSHIP")
    const proof = JSON.parse(await readFile(proofPath, "utf8"))
    if (!isDeepStrictEqual(proof, { protocol: record.protocol, requestID: record.requestID, token: record.token })) throw failure("CE_V2_SCRATCH_OWNERSHIP")
    await rm(record.directory, { recursive: true, force: true })
  }
  async function clean(id) {
    active()
    const record = await ctx.storage.get(key(id))
    active()
    if (!record) return { state: "unknown" }
    if (!valid(record, key(id))) return { state: "retained", reason: "invalid-record" }
    if (record.activation === activation && busy.has(id)) return { state: "retained", reason: "active-consumer" }
    if (record.stage === "allocated") {
      // The pending write completes before the binding callback can return to native.
      record.localUnsubmitted = true; record.stage = "ready"
      await save(record)
    }
    if (record.stage === "pending") {
      const facts = await ctx.mkchad.reconcileSubagent(record.correlation)
      active()
      if (facts.state === "unknown") return { state: "retained", reason: "unknown-native-owner" }
      if (!exact(record, facts)) throw failure("CE_V2_EXECUTION_MISMATCH")
      if (facts.state !== "settled" || !facts.jobGeneration || !facts.drainGeneration
        || !["released", "unapplied"].includes(facts.scratch.environment)) return { state: "retained", reason: facts.scratch.environment }
      Object.assign(record, { reference: facts.reference, jobGeneration: facts.jobGeneration,
        drainGeneration: facts.drainGeneration, environment: facts.scratch.environment, certified: true, stage: "ready" })
      await save(record)
    }
    active()
    if (!certificate(record)) return { state: "retained", reason: "missing-certificate" }
    if (record.stage === "ready") {
      await removeOwned(record)
      record.stage = "deleted"
      await save(record)
    }
    active()
    const retired = record.localUnsubmitted ? { state: "retired" } : await ctx.mkchad.retireSubagent(record.reference)
    active()
    if (!["retired", "unknown"].includes(retired.state)) return { state: "retained", reason: "acknowledgment-pending" }
    await ctx.storage.remove(key(id))
    return { state: "retired" }
  }
  const api = {
    async allocate(attempt) {
      active()
      const count = await ctx.storage.scan({ prefix, limit: 256 })
      if (count.next || count.entries.length >= 256) throw failure("CE_V2_SCRATCH_CAPACITY")
      const variables = await ctx.mkchad.environment({ sessionID: attempt.correlation.parentSessionID })
      active()
      const parent = variables.TMPDIR ?? os.tmpdir()
      if (!path.isAbsolute(parent)) throw failure("CE_V2_SCRATCH_PLACEMENT")
      const root = path.join(parent, namespace)
      await mkdir(root, { mode: 0o700 }).catch((error) => { if (error.code !== "EEXIST") throw error })
      const rootInfo = await lstat(root)
      if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink() || rootInfo.uid !== uid || rootInfo.mode & 0o077) throw failure("CE_V2_SCRATCH_OWNERSHIP")
      active()
      const directory = await mkdtemp(path.join(root, "task-"))
      const record = { protocol: "ce-native-cleanup/v1", requestID: attempt.requestID, correlation: clone(attempt.correlation),
        location: ctx.location.directory, activation, token: randomBytes(32).toString("hex"), root, directory, stage: "allocated" }
      busy.add(attempt.requestID)
      attempt.scratch = record
      try {
        await chmod(directory, 0o700)
        await writeFile(path.join(directory, marker), JSON.stringify({ protocol: record.protocol, requestID: record.requestID, token: record.token }), { flag: "wx", mode: 0o600 })
        await save(record)
        active()
        return directory
      } catch (error) {
        await rm(directory, { recursive: true, force: true })
        busy.delete(attempt.requestID)
        throw error
      }
    },
    async bind(attempt) {
      active()
      const record = attempt.scratch
      record.binding = clone(attempt.binding); record.stage = "pending"
      await save(record)
      active()
    },
    async observe(attempt, facts) {
      const record = attempt.scratch
      if (!record || !exact(record, facts)) throw failure("CE_V2_EXECUTION_MISMATCH")
      Object.assign(record, { reference: clone(facts.reference),
        ...(facts.jobGeneration ? { jobGeneration: facts.jobGeneration } : {}),
        ...(facts.drainGeneration ? { drainGeneration: facts.drainGeneration } : {}), environment: facts.scratch.environment })
      if (facts.state === "settled" && facts.jobGeneration && facts.drainGeneration && ["released", "unapplied"].includes(record.environment)) {
        record.certified = true; record.stage = "ready"
      }
      await save(record)
    },
    async release(attempt) {
      if (!attempt.scratch) return { state: "unknown" }
      busy.delete(attempt.requestID)
      if (disposed) return { state: "retained", reason: "activation-ended" }
      if (!attempt.bound) {
        attempt.scratch.localUnsubmitted = true; attempt.scratch.stage = "ready"
        await save(attempt.scratch)
      }
      if (attempt.bound && !["ready", "deleted"].includes(attempt.scratch.stage)) return { state: "retained", reason: attempt.scratch.environment ?? "unsettled" }
      return serial(attempt.requestID, () => clean(attempt.requestID))
    },
    recover() {
      active()
      if (recovering) return recovering
      recovering = (async () => {
        const page = await ctx.storage.scan({ prefix, ...(cursor ? { after: cursor } : {}), limit: 64 })
        active()
        cursor = page.next
        const results = []
        for (const entry of page.entries) {
          active()
          if (!valid(entry.value, entry.key)) { results.push({ state: "retained", reason: "invalid-record" }); continue }
          results.push(await serial(entry.value.requestID, () => clean(entry.value.requestID)))
        }
        return results
      })().finally(() => { recovering = undefined })
      return recovering
    },
    async start(invalidate) {
      await api.recover()
      listener = (async () => {
        for await (const event of ctx.event.subscribe({ signal: controller.signal })) {
          if (disposed) break
          if (["session.deleted", "session.moved"].includes(event.type)) invalidate(event.data.sessionID)
          if (["session.deleted", "session.idle", "session.execution.succeeded", "session.execution.failed", "session.execution.interrupted"].includes(event.type)) await api.recover()
        }
      })().catch((error) => {
        if (!disposed) { invalidate(); console.warn("CE_V2_RETIREMENT_EVENT_FAILED", error.code ?? "event-stream") }
      })
      timer = setInterval(() => { if (!disposed) api.recover().catch((error) => console.warn("CE_V2_RETIREMENT_RETAINED", error.code ?? "cleanup")) }, 1000)
      timer.unref?.()
    },
    async dispose() {
      disposed = true
      clearInterval(timer); controller.abort()
      await listener
      await Promise.allSettled([recovering, ...locks.values()])
    },
  }
  return api
}

/** Native v2 delivered authority, execution and exact scratch retirement; native leaves own authorization/resources. */
import { createHash, randomBytes } from "node:crypto"
import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"
import { isDeepStrictEqual } from "node:util"
import { createOpenCodeV2Retirement, requireOpenCodeV2Retirement } from "./ce-retirement-v2.js"
export { createOpenCodeV2Retirement } from "./ce-retirement-v2.js"

const wrapper = fileURLToPath(new URL("./ce-routing-host.py", import.meta.url))
const requestBytes = 262_144

function refusal(code, message) {
  return Object.assign(new Error(`${code}: ${message}`), { code })
}

function frozen(value) {
  if (value && typeof value === "object") {
    for (const item of Object.values(value)) frozen(item)
    Object.freeze(value)
  }
  return value
}

/**
 * Invoke the fixed private canonical wrapper with bounded output and cancellation.
 * @param {object} request Host-only routing request; never model tool arguments.
 * @param {object} context Existing directory and optional AbortSignal.
 * @returns {Promise<object>} Detached JSON response after the owned child closes.
 * @throws {Error} On cancellation, timeout (10s), output overflow, I/O or resolver refusal.
 * Canonical finalized block responses (exit 4) are returned with their receipt;
 * other refusals reject. No failed operation is automatically retried; no shell or
 * child Session is started.
 */
export async function resolveOpenCodeV2(request, context) {
  if (context.signal?.aborted) throw refusal("CE_V2_CANCELLED", "routing preparation interrupted")
  const payload = JSON.stringify(request)
  return new Promise((resolve, reject) => {
    const child = spawn("python3", ["-I", "-S", wrapper], { cwd: context.directory, env: process.env, stdio: ["pipe", "pipe", "pipe"] })
    let stdout = "", size = 0, failure
    const stop = (error) => { failure ??= error; child.kill("SIGKILL") }
    const abort = () => stop(refusal("CE_V2_CANCELLED", "routing preparation interrupted"))
    const timer = setTimeout(() => stop(refusal("CE_V2_RESOLVER_TIMEOUT", "canonical resolver deadline")), 10_000)
    context.signal?.addEventListener("abort", abort, { once: true })
    child.stdout.setEncoding("utf8")
    child.stdout.on("data", (part) => {
      size += Buffer.byteLength(part)
      if (size > 1_048_576) stop(refusal("CE_V2_RESOLVER_OUTPUT", "canonical resolver output limit"))
      else stdout += part
    })
    let stderrSize = 0
    child.stderr.on("data", (part) => {
      stderrSize += part.length
      if (stderrSize > 65_536) stop(refusal("CE_V2_RESOLVER_OUTPUT", "canonical resolver diagnostic limit"))
    })
    child.on("error", (error) => { failure ??= error })
    child.stdin.on("error", () => stop(refusal("CE_V2_RESOLVER_IO", "canonical resolver input failed")))
    child.on("close", (code) => {
      clearTimeout(timer)
      context.signal?.removeEventListener("abort", abort)
      if (failure) return reject(failure)
      try {
        const body = JSON.parse(stdout)
        if (request.action === "finalize_attempt" && code === 4 && body.protocol === "ce-routing/v1"
          && body.op === "opencode_host" && body.action === "block" && body.receipt && body.error) return resolve(body)
        if (code !== 0 || body.ok !== true) throw refusal(body.error?.code ?? "CE_V2_RESOLVER_INVALID", "canonical resolver refused preparation")
        resolve(body)
      } catch (error) { reject(error) }
    })
    if (context.signal?.aborted) abort()
    child.stdin.end(payload)
  })
}

/**
 * Own native v2 preparation state independently of pending admissions and native batches.
 * @param {object} ctx Native session/agent/model/MkChad Promise domains with
 * subagentPermissions === true; rules-requiring preparation refuses older hosts.
 * @param {Function} [resolver] Private canonical resolver override for deterministic tests.
 * @returns {object} Host-only prepare, claim, stripText, invalidate and dispose methods.
 * prepare(input, context) returns an opaque handle/count/kind for native work;
 * configured external work returns no handle and only comparison identifiers for
 * the existing durable controller. claim(handle,
 * expected) consumes exactly one session/role/instance and returns its immutable
 * frozen binding for the captured native executor; it performs no execution. New direct
 * generations invalidate unused entries, never returned claims. dispose invalidates
 * all handles; invalidate(sessionID) expires a deleted/moved Session's unused state,
 * and invalidate() ends this authority activation. Lost state is never rehydrated
 * from model-visible arguments/history or cleanup records.
 * Bindings retain the accepted direct batch and both cursors. Execution reads the
 * current native cursor before tracking, preserving the prepared direct fence.
 * Frozen child rules retain parent denies/external_directory and append missing
 * general recursion/todo denies; the general-plus-parent union is not child policy.
 * Grammar IPC carries only bounded leading control lines and native identities;
 * complete input/attachments stay frozen locally. Carrier-free input starts no
 * grammar child. Oversized control frames remain unchanged and confer no intent.
 * stripText(event, {signal}) returns Promise<void>, projecting only transient
 * source-correlated native user text before primary/title/generate/compaction
 * derivation. Authority comes exclusively from delivery(), never event sources.
 * Both complete durable source bytes and current editable bytes must correlate:
 * plain input matches exactly; command input occurs once in both. Prefix/suffix
 * edits survive; altered/duplicated arguments and old anonymous checkpoints are
 * preserved. Durable originals/attachments stay intact. Fresh native epoch/direct
 * generation and activation are checked after awaits before any draft is applied.
 * @throws {Error} On ambiguous/stale delivery, duplicate preparation, wrong handle,
 * interrupted resolution, unavailable native context or disposal. Failed resolution
 * frees reservations for explicit retry; successful generations reuse one snapshot.
 */
export function createOpenCodeV2Preparation(ctx, resolver = resolveOpenCodeV2) {
  childPermissionCapability(ctx)
  const sessions = new Map(), handles = new Map(), locks = new Map()
  let disposed = false
  const active = (signal) => {
    if (disposed) throw refusal("CE_V2_UNLOADED", "preparation activation ended")
    if (signal?.aborted) throw refusal("CE_V2_CANCELLED", "preparation interrupted")
  }
  const serial = async (id, signal, fn) => {
    const prior = locks.get(id) ?? Promise.resolve()
    let release
    const gate = new Promise((resolve) => { release = resolve })
    const tail = prior.catch(() => {}).then(() => gate)
    locks.set(id, tail)
    await prior.catch(() => {})
    try { active(signal); return await fn() } finally { release(); if (locks.get(id) === tail) locks.delete(id) }
  }
  async function read(sessionID, signal) {
    active(signal)
    const delivery = await ctx.mkchad.delivery({ sessionID })
    active(signal)
    const key = JSON.stringify([delivery.epoch, delivery.direct.generation])
    let state = sessions.get(sessionID)
    if (!state || state.key !== key) {
      for (const [handle, wave] of handles) if (wave.sessionID === sessionID) handles.delete(handle)
      state = { key, delivery: frozen(delivery), prepared: new Set(),
        consumed: state?.delivery.epoch === delivery.epoch ? state.consumed : new Map() }
      sessions.set(sessionID, state)
    }
    return { state, delivery }
  }
  async function fresh(sessionID, state, signal) {
    const latest = await read(sessionID, signal)
    if (latest.state !== state) throw refusal("CE_V2_DELIVERY_CHANGED", "new direct input or Session epoch arrived during preparation")
    return latest
  }
  async function intent(sessionID, state, directory, signal) {
    if (!state.authority) {
      const envelope = { protocol: "ce-routing/v1", op: "opencode_host", action: "v2_delivery_intent", session_id: sessionID, frames: [] }
      const batches = [], originals = new Map()
      let frames = [], bytes = Buffer.byteLength(JSON.stringify(envelope))
      for (const fact of state.delivery.direct.batch) {
        if (fact.type !== "user" || fact.origin !== "direct") continue
        const original = fact.original
        if (original.sessionID !== sessionID) throw refusal("CONTEXT_STALE", "native direct input session mismatch")
        if (typeof original.text !== "string") continue
        // Only the bounded leading line is inspected; product bytes never enter IPC.
        const match = original.text.slice(0, requestBytes).match(/^\[\[ce-routing-intent\/v1 [A-Za-z0-9_-]+\]\](?:\r?\n|$)/)
        if (!match) continue
        if (match[0].length < original.text.length && !match[0].endsWith("\n")) continue
        const frame = { messageID: fact.messageID, sessionID, carrier: match[0], ...(original.command ? { command: original.command } : {}) }
        const size = Buffer.byteLength(JSON.stringify(frame))
        const base = Buffer.byteLength(JSON.stringify(envelope))
        if (base + size > requestBytes) continue
        if (bytes + size + (frames.length ? 1 : 0) > requestBytes) {
          batches.push(frames); frames = []; bytes = base
        }
        bytes += size + (frames.length ? 1 : 0)
        frames.push(frame)
        originals.set(fact.messageID, original)
      }
      if (frames.length) batches.push(frames)
      const signatures = new Set(), consumed = []
      let selected, ambiguous = false
      for (const batch of batches) {
        const result = await resolver({ ...envelope, frames: batch }, { directory, signal })
        active(signal)
        for (const signature of result.signatures) signatures.add(signature)
        ambiguous ||= result.ambiguous
        selected ??= result.intent
        for (const span of result.consumed) {
          const frame = batch.find((frame) => frame.messageID === span.messageID)
          if (!frame || span.offset !== frame.carrier.length) throw refusal("CE_V2_RESOLVER_INVALID", "canonical carrier span mismatch")
          const original = originals.get(span.messageID)
          consumed.push({ messageID: span.messageID, original: original.text, text: original.text.slice(span.offset), command: original.command })
        }
      }
      await fresh(sessionID, state, signal)
      ambiguous ||= signatures.size > 1
      state.authority = frozen({ intent: ambiguous ? null : selected ?? null, ambiguous, consumed })
      for (const consumed of state.authority.consumed) state.consumed.set(consumed.messageID, consumed)
    }
    return state.authority
  }
  return {
    async prepare(input, context) {
      if (!context?.sessionID || typeof ctx.session?.get !== "function" || typeof ctx.agent?.list !== "function" || typeof ctx.model?.list !== "function") {
        throw refusal("CE_V2_NATIVE_CONTEXT", "native CE requires the parent Session, general agent and model catalog")
      }
      const ids = input.instances
      if (!Array.isArray(ids) || !ids.length || ids.some((id) => typeof id !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,127}$/.test(id)) || new Set(ids).size !== ids.length) {
        throw refusal("CE_V2_INSTANCES_INVALID", "selected instance IDs must be safe, nonempty and unique")
      }
      return serial(context.sessionID, context.signal, async () => {
        const { state } = await read(context.sessionID, context.signal)
        const parent = await ctx.session.get({ sessionID: context.sessionID })
        const directory = parent.location.directory
        if (directory !== ctx.location.directory) throw refusal("CE_V2_LOCATION_CHANGED", "parent no longer belongs to this native location")
        const authority = await intent(context.sessionID, state, directory, context.signal)
        if (authority.ambiguous) throw refusal("CE_V2_INTENT_AMBIGUOUS", "incompatible delivered carriers; fresh unambiguous direct input required")
        const keys = ids.map((id) => JSON.stringify([input.role, id]))
        if (keys.some((key) => state.prepared.has(key))) throw refusal("CE_V2_ALREADY_PREPARED", "instance already prepared or dispatched for this direct generation")
        const roles = ids.map((id, ordinal) => ({ role: input.role, instance: { id, ordinal } }))
        const location = { directory }
        if (!state.root) {
          const resolved = await resolver({ protocol: "ce-routing/v1", op: "opencode_host", action: "resolve_batch",
            session_id: context.sessionID, cwd: directory, host: { harness: "opencode", serving_family: "host-reported" },
            ...(authority.intent ? { intent: authority.intent } : {}), roles }, { directory, signal: context.signal })
          const agents = (await ctx.agent.list({ location })).data
          const models = (await ctx.model.list({ location })).data
          const general = agents.find((agent) => agent.id === "general")
          if (!general || general.mode === "primary") throw refusal("CE_V2_NATIVE_CONTEXT", "native general subagent unavailable")
          state.root = frozen({ resolved, rolesKey: JSON.stringify(roles), parent, general, models, childPermissions: childRules(parent, general),
            permissions: [...general.permissions, ...(parent.permissions ?? [])] })
        }
        const root = state.root
        const resolved = root.rolesKey === JSON.stringify(roles) ? root.resolved : frozen(await resolver({
          protocol: "ce-routing/v1", op: "opencode_host", action: "resolve_batch", cwd: directory,
          parent_snapshot: root.resolved.snapshot, roles }, { directory, signal: context.signal }))
        const latest = await read(context.sessionID, context.signal)
        if (latest.state !== state) throw refusal("CE_V2_DELIVERY_CHANGED", "new direct input arrived during preparation")
        active(context.signal)
        const entries = new Map()
        for (let index = 0; index < roles.length; index++) {
          const item = resolved.resolutions[index]
          if (item.role !== input.role || item.instance.id !== ids[index]) throw refusal("CE_V2_RESOLUTION_INVALID", "canonical role/instance mismatch")
          entries.set(ids[index], Object.freeze({ sessionID: context.sessionID, role: input.role, instance: ids[index],
            delivery: Object.freeze({ epoch: latest.delivery.epoch, generation: latest.delivery.generation }),
            direct: Object.freeze({ epoch: latest.delivery.epoch, generation: latest.delivery.direct.generation }),
            directBatch: state.delivery.direct.batch, directDeliveryGeneration: state.delivery.direct.deliveryGeneration,
            resolution: item, snapshot: resolved.snapshot, native: root, directory }))
        }
        const kinds = new Set([...entries.values()].map(({ resolution }) => {
          const first = resolution.binding.candidates?.[0]
          return !first || first.kind === "ce-default" ? "native" : first.harness === "opencode"
            || resolution.binding.source_layer === "task" && resolution.binding.candidates.some((candidate) => candidate.kind === "ce-default" || candidate.harness === "opencode")
            ? "opencode" : "external"
        }))
        if (kinds.size !== 1) throw refusal("CE_V2_MIXED_WAVE", "mixed adapter families in selected wave")
        const kind = [...kinds][0]
        if (kind === "external" && resolved.resolutions.some((item) => item.binding.source_layer === "task")) throw refusal("DIRECT_EXTERNAL_UNSUPPORTED", "direct authority cannot leave native boundary")
        if (kind === "external") {
          keys.forEach((key) => state.prepared.add(key))
          return { handle: null, instances: ids.length, kind, comparison: {
            protocol: "ce-opencode-external-handoff/v1", source_revisions: resolved.snapshot.source_revisions,
            bindings: resolved.resolutions.map((item, index) => ({ instance: ids[index], binding_digest: item.binding_digest })),
          } }
        }
        const handle = `cew_${randomBytes(24).toString("base64url")}`
        handles.set(handle, { sessionID: context.sessionID, role: input.role, state, entries })
        keys.forEach((key) => state.prepared.add(key))
        return { handle, instances: ids.length, kind }
      })
    },
    async claim(handle, expected) {
      return serial(expected.sessionID, expected.signal, async () => {
        await read(expected.sessionID, expected.signal)
        const wave = handles.get(handle)
        if (!wave) throw refusal("CE_V2_HANDLE_UNKNOWN", "unknown, stale or consumed routing handle")
        if (wave.sessionID !== expected.sessionID || wave.role !== expected.role) throw refusal("CE_V2_HANDLE_SCOPE", "routing handle session/role mismatch")
        const entry = wave.entries.get(expected.instance)
        if (!entry) throw refusal("CE_V2_HANDLE_INSTANCE", "routing handle instance mismatch or consumed")
        wave.entries.delete(expected.instance)
        if (!wave.entries.size) handles.delete(handle)
        return entry
      })
    },
    async stripText(event, context) {
      const signal = context?.signal
      return serial(event.sessionID, signal, async () => {
        const { state } = await read(event.sessionID, signal)
        await intent(event.sessionID, state, ctx.location.directory, signal)
        const edits = []
        for (const consumed of state.consumed.values()) {
          const sources = event.sources.filter((entry) => entry.source.messageID === consumed.messageID)
          if (sources.length !== 1) continue
          const entry = sources[0]
          const offset = (text) => {
            if (!consumed.command) return text === consumed.original ? 0 : -1
            const start = text.indexOf(consumed.original)
            return start !== -1 && text.indexOf(consumed.original, start + 1) === -1 ? start : -1
          }
          if (offset(entry.source.text) === -1) continue
          const start = offset(entry.text)
          if (start === -1) continue
          edits.push({ entry, before: entry.text,
            after: entry.text.slice(0, start) + consumed.text + entry.text.slice(start + consumed.original.length) })
        }
        await fresh(event.sessionID, state, signal)
        active(signal)
        for (const { entry, before, after } of edits) if (entry.text === before) entry.text = after
      })
    },
    invalidate(sessionID) {
      if (sessionID === undefined) { disposed = true; handles.clear(); sessions.clear(); return }
      for (const [handle, wave] of handles) if (wave.sessionID === sessionID) handles.delete(handle)
      sessions.delete(sessionID)
    },
    dispose() { disposed = true; handles.clear(); sessions.clear() },
  }
}

function childPermissionCapability(ctx) {
  if (ctx?.mkchad?.subagentPermissions !== true) throw refusal("CE_V2_UNSUPPORTED_HOST", "native CE requires ctx.mkchad.subagentPermissions === true; older hosts discard child rules")
}

function childRules(parent, general) {
  const inherited = parent.permissions ?? [], agent = general.permissions
  const valid = (rule) => rule && typeof rule.action === "string" && typeof rule.resource === "string" && ["allow", "ask", "deny"].includes(rule.effect)
  if (!Array.isArray(inherited) || !Array.isArray(agent) || !inherited.every(valid) || !agent.every(valid)) {
    throw refusal("CE_V2_NATIVE_CONTEXT", "native parent/general permission rules unavailable")
  }
  const result = inherited.filter((rule) => rule.action === "external_directory" || rule.effect === "deny").map((rule) => ({ ...rule }))
  for (const action of ["todowrite", "subagent"]) {
    if (!agent.some((rule) => rule.action === action)) result.push({ action, resource: "*", effect: "deny" })
  }
  return result
}

function selectorFor(candidate, native) {
  if (candidate.route != null) return undefined
  const inherited = native.general.model ?? native.parent.model
  let providerID, id
  if (candidate.model) {
    const separator = candidate.model.indexOf("/")
    if (separator > 0) {
      providerID = candidate.model.slice(0, separator); id = candidate.model.slice(separator + 1)
    } else {
      const matches = native.models.filter((model) => model.id === candidate.model && model.enabled !== false)
      if (matches.length !== 1) return undefined
      providerID = matches[0].providerID; id = matches[0].id
    }
  } else { providerID = inherited?.providerID; id = inherited?.id }
  const model = native.models.find((model) => model.providerID === providerID && model.id === id && model.enabled !== false)
  if (!model) return undefined
  const variant = candidate.effort ?? (candidate.model ? undefined : inherited?.variant)
  if (variant && !model.variants.some((item) => item.id === variant)) return undefined
  return { providerID, id, ...(variant ? { variant } : {}) }
}

/**
 * Bind a CE invocation to the captured native leaf and retained execution facts.
 * @param {object} ctx Qualified native Promise domains with true child-permission
 * and scoped-scratch capabilities, native storage and abortable events; no SDK client.
 * @param {object} preparation Delivered-authority prepare/claim owner.
 * @param {object} [options] Canonical resolver and bounded settlement polling options.
 * @param {Function} [options.resolver] Fixed private canonical resolver override.
 * @param {number} [options.settlementChecks=40] Maximum read-only polls of unknown ownership or non-running work awaiting resource closure. Running native work does not consume this budget.
 * @param {number} [options.settlementPollMs=50] Interval between ownership polls.
 * @returns {object} wrap(nativeExecutor), reconcile(requestID), dispose(), and a
 * cleanup-only retirement owner. Reconcile reads exact native facts and may persist
 * cleanup proof/delete/acknowledge after settlement; it never resumes or dispatches.
 * wrap returns the CE tool executor. It consumes an opaque role/instance binding,
 * derives frozen child rules, preflights candidates in order and invokes the actual
 * native owner with the original canonical context and awaited progress. Native
 * admission, authorization, references, cancellation and resources remain native.
 * Completed non-error assistant facts from that exact settled drain alone supply
 * output/model/variant. No history scans, model arguments or requested selectors
 * can supply serving truth. Preflight unavailability may advance canonically;
 * dispatched shared-checkout work has no isolation/discard proof and cannot fall back.
 * No-route/default uses the actual tracked native path without profile finalization.
 * External first candidates stay on CE Work's durable controller via preparation;
 * native-to-external continuation refuses rather than transferring partial history.
 * @throws {Error} On missing preparation, mismatched proof, cancellation/unload,
 * unsettled/unknown ownership, invalid serving or canonical policy refusal. Unknown
 * attempts retain exact recovery identity; no automatic execution retry occurs.
 * Native scoped scratch is private and inherited from the parent's environment.
 * Only exact settled released/unapplied scratch plus allocation proof permits
 * cleanup and retirement. Cleanup metadata transfers across activation loss,
 * never handles, routing authority or execution. Native errors retain their Cause.
 * dispose invalidates dispatch; native owners keep consumed resource lifetime.
 */
export function createOpenCodeV2Execution(ctx, preparation, options = {}) {
  childPermissionCapability(ctx)
  const retirement = createOpenCodeV2Retirement(ctx)
  const resolver = options.resolver ?? resolveOpenCodeV2
  const checks = options.settlementChecks ?? 40, interval = options.settlementPollMs ?? 50
  if (!Number.isInteger(checks) || checks < 1 || checks > 200 || !Number.isInteger(interval) || interval < 0 || interval > 1000) throw refusal("CE_V2_POLL_INVALID", "settlement polling must be bounded")
  const pending = new Map(), attempts = new Map()
  const key = (context) => JSON.stringify([context.sessionID, context.messageID, context.id])
  let disposed = false
  const active = (context) => {
    if (disposed) throw refusal("CE_V2_UNLOADED", "native CE execution activation ended")
    if (context.signal?.aborted) throw refusal("CE_V2_CANCELLED", "native CE execution interrupted")
  }
  const inFlight = (attempt, code, message) => Object.assign(refusal(code, message), { inFlight: true, recovery: { requestID: attempt.requestID } })
  async function observe(attempt) {
    const value = await ctx.mkchad.reconcileSubagent(attempt.correlation)
    if (value.state === "unknown") return value
    const reference = value.reference
    if (!["unsettled", "settled"].includes(value.state) || !reference?.id || !reference.childSessionID || !reference.inputMessageID
      || !Object.entries(attempt.correlation).every(([field, expected]) => reference[field] === expected)
      || !isDeepStrictEqual(value.binding, attempt.binding)
      || attempt.reference && !isDeepStrictEqual(reference, attempt.reference)
      || attempt.jobGeneration && value.jobGeneration !== attempt.jobGeneration
      || attempt.drainGeneration && value.drainGeneration !== attempt.drainGeneration
      || value.state === "settled" && (!value.jobGeneration || !value.drainGeneration)
      || attempt.nativeResult?.output?.sessionID && attempt.nativeResult.output.sessionID !== reference.childSessionID) {
      throw inFlight(attempt, "CE_V2_EXECUTION_MISMATCH", "native execution facts do not match the frozen attempt")
    }
    attempt.reference ??= frozen(reference)
    attempt.jobGeneration ??= value.jobGeneration
    attempt.drainGeneration ??= value.drainGeneration
    await retirement.observe(attempt, value)
    return value
  }
  async function settlement(attempt, context) {
    for (let index = 0; index < checks;) {
      active(context)
      const value = await observe(attempt)
      active(context)
      if (value.state === "settled") return value
      // The native leaf returns admission, not completion. Its running lifetime is not the cleanup grace period.
      if (value.state !== "unsettled" || value.info?.status !== "running") index++
      if (index < checks) await new Promise((resolve) => setTimeout(resolve, interval))
    }
    throw inFlight(attempt, "CE_V2_EXECUTION_UNSETTLED", "exact native resource settlement unavailable; retain ownership and use explicit read-only recovery")
  }
  async function finalize(entry, candidate, outcome, report, prior, phase) {
    const lock = entry.resolution.attempt_locks[candidate.ordinal]
    const finalized = await resolver({ protocol: "ce-routing/v1", op: "opencode_host", action: "finalize_attempt",
      cwd: entry.directory, snapshot: entry.snapshot, attempt_lock: lock,
      attempt: { ordinal: candidate.ordinal, terminal: true, integrated: false, phase, retry_safety: "none" },
      outcome, report, prior_attempts: prior }, { directory: entry.directory })
    if (!["accept", "block", "next_candidate"].includes(finalized.action) || finalized.receipt?.attempt_lock_digest !== lock.lock_digest) {
      throw refusal("CE_V2_RESOLVER_INVALID", "canonical finalization does not match the frozen attempt lock")
    }
    return finalized
  }
  function blocked(finalized) {
    return Object.assign(refusal(finalized.error?.code ?? "ROUTE_UNAVAILABLE", "native CE attempt did not satisfy its frozen route policy"), { receipt: finalized.receipt })
  }
  return {
    wrap(native) {
      const tracked = ctx.mkchad.trackSubagent(native, async (context) => {
        const attempt = pending.get(key(context))
        if (!attempt || attempt.bound) throw refusal("CE_V2_EXECUTION_CONTEXT", "native binding has no exact CE invocation")
        active(context)
        const delivered = await ctx.mkchad.delivery({ sessionID: context.sessionID })
        active(context)
        if (delivered.epoch !== attempt.entry.direct.epoch || delivered.direct.generation !== attempt.entry.direct.generation) {
          throw refusal("CE_V2_DELIVERY_CHANGED", "direct authority changed before native dispatch")
        }
        const parent = await ctx.session.get({ sessionID: context.sessionID })
        active(context)
        if (parent.location.directory !== attempt.entry.directory || parent.location.directory !== ctx.location.directory) throw refusal("CE_V2_LOCATION_CHANGED", "parent moved before scratch binding")
        const directory = await retirement.allocate(attempt)
        active(context)
        attempt.binding = frozen({ requestID: attempt.requestID, request: attempt.request,
          delivery: { epoch: delivered.epoch, generation: delivered.generation }, direct: attempt.entry.direct,
          child: { resolveReferences: true, permissions: attempt.entry.native.childPermissions, scratch: { directory } } })
        await retirement.bind(attempt)
        active(context)
        attempt.bound = true
        return attempt.binding
      })
      return async (input, context) => {
        active(context)
        if (!context.sessionID || !context.messageID || !context.id || typeof input.role !== "string"
          || typeof input.description !== "string" || typeof input.prompt !== "string") throw refusal("CE_V2_EXECUTION_CONTEXT", "complete CE/native invocation required")
        const invocation = key(context)
        if (pending.has(invocation)) throw inFlight(pending.get(invocation), "CE_V2_EXECUTION_INFLIGHT", "native CE invocation is already in flight")
        const instance = input.instance ?? context.id
        let handle = input.routing_handle
        const unprepared = !handle
        if (unprepared) {
          const wave = await preparation.prepare({ role: input.role, instances: [instance] }, context)
          if (wave.kind === "external") throw refusal("CE_V2_EXTERNAL_CONTROLLER_REQUIRED", "configured external work must use CE Work's durable controller and prepared comparison")
          handle = wave.handle
        }
        const entry = await preparation.claim(handle, { sessionID: context.sessionID, role: input.role, instance, signal: context.signal })
        if (unprepared && entry.resolution.binding.kind !== "ce-default") throw refusal("CE_V2_PREPARATION_REQUIRED", "configured routing requires a previously prepared selected-wave handle")
        const parent = await ctx.session.get({ sessionID: context.sessionID })
        active(context)
        if (parent.location.directory !== entry.directory || entry.directory !== ctx.location.directory) throw refusal("CE_V2_LOCATION_CHANGED", "parent moved before native dispatch")
        const defaultBinding = entry.resolution.binding.kind === "ce-default"
        const candidates = defaultBinding ? [{ kind: "ce-default", ordinal: 0 }] : entry.resolution.binding.candidates
        let prior = []
        for (const candidate of candidates) {
          active(context)
          if (candidate.kind !== "ce-default" && candidate.harness !== "opencode" && entry.resolution.binding.source_layer !== "task") {
            throw Object.assign(refusal("MIXED_ADAPTER_CONTINUATION_UNSUPPORTED", "native attempt history cannot transfer to CE Work's durable external controller"), { attempts: prior })
          }
          const selector = candidate.kind === "ce-default" ? undefined
            : candidate.harness === "opencode" ? selectorFor(candidate, entry.native) : undefined
          if (candidate.kind !== "ce-default" && !selector) {
            const finalized = await finalize(entry, candidate, "unavailable", {}, prior, "preflight")
            if (finalized.action !== "next_candidate") throw blocked(finalized)
            prior = finalized.receipt.attempts
            continue
          }
          const requestID = `cex_${randomBytes(24).toString("base64url")}`
          const request = frozen({ protocol: "ce-native-attempt/v1", parentSessionID: context.sessionID,
            messageID: context.messageID, toolCallID: context.id, role: entry.role, instance: entry.instance,
            snapshotID: entry.snapshot.id, candidateOrdinal: candidate.ordinal,
            ...(defaultBinding ? {} : { attemptLockDigest: entry.resolution.attempt_locks[candidate.ordinal].lock_digest }),
            directory: entry.directory, promptDigest: createHash("sha256").update(input.prompt).digest("hex"),
            descriptionDigest: createHash("sha256").update(input.description).digest("hex"),
            ...(selector ? { selector } : {}) })
          const attempt = { requestID, request, entry, invocation,
            correlation: { parentSessionID: context.sessionID, messageID: context.messageID, toolCallID: context.id, requestID } }
          attempts.set(requestID, attempt)
          pending.set(invocation, attempt)
          try {
            await context.progress({ role: entry.role, instance: entry.instance, status: "preparing", correlation: attempt.correlation })
            active(context)
            try {
              attempt.nativeResult = await tracked({ agent: "general", description: input.description, prompt: input.prompt,
                ...(selector ? { model: `${selector.providerID}/${selector.id}${selector.variant ? "#" + selector.variant : ""}` } : {}) }, context)
            } catch (error) { attempt.nativeError = error }
            if (!attempt.bound) {
              if (attempt.nativeError) throw attempt.nativeError
              throw inFlight(attempt, "CE_V2_EXECUTION_MISMATCH", "native execution did not consume its trusted binding")
            }
            if (!attempt.nativeError) {
              active(context)
              await context.progress({ role: entry.role, instance: entry.instance, status: "settling",
                correlation: attempt.correlation, ...(attempt.nativeResult?.output?.sessionID ? { sessionID: attempt.nativeResult.output.sessionID } : {}) })
            }
            let facts
            try { facts = await settlement(attempt, context) } catch (error) {
              if (attempt.nativeError) {
                Object.assign(attempt.nativeError, { inFlight: true, recovery: { requestID } })
                throw attempt.nativeError
              }
              throw error
            }
            attempt.settled = true
            active(context)
            const success = facts.info?.status === "completed"
            const serving = facts.serving?.at(-1)
            if (success && (!serving || serving.evidence !== "native-assistant" || serving.physicalProvider !== "unverified"
              || !serving.assistantMessageID || !serving.model?.providerID || !serving.model.id
              || !serving.delivery?.epoch || !Number.isInteger(serving.delivery.generation) || serving.delivery.generation < 1
              || serving.variant !== (serving.model.variant === undefined ? "unverified" : "host-observed"))) {
              throw refusal("CE_V2_SERVING_UNAVAILABLE", "exact completed native assistant serving evidence unavailable")
            }
            let receipt
            if (!defaultBinding) {
              const report = success ? { ...(selector ? { provider_selected: selector.providerID, model_selected: selector.id,
                ...(selector.variant ? { variant_selected: selector.variant } : {}) } : {}),
                provider_actual: serving.model.providerID, model_actual: serving.model.id,
                ...(serving.model.variant === undefined ? {} : { variant_actual: serving.model.variant, effort_actual: serving.model.variant }) } : {}
              const finalized = await finalize(entry, candidate, success ? "ok" : "failed", report, prior, "dispatched")
              active(context)
              if (finalized.action !== "accept") {
                if (attempt.nativeError) { Object.assign(attempt.nativeError, { receipt: finalized.receipt }); throw attempt.nativeError }
                throw blocked(finalized)
              }
              receipt = finalized.receipt
            } else if (!success) {
              if (attempt.nativeError) throw attempt.nativeError
              throw refusal("CE_V2_NATIVE_FAILED", "native default execution did not complete successfully")
            }
            if (typeof facts.info.output !== "string") throw refusal("CE_V2_SERVING_UNAVAILABLE", "native owned output unavailable")
            return { content: facts.info.output, metadata: {
              kind: candidate.kind === "ce-default" ? "native" : "routed", role: entry.role, instance: entry.instance,
              parentSessionID: context.sessionID, sessionID: facts.reference.childSessionID,
              ...(receipt ? { receipt } : {}), execution: { reference: facts.reference,
                jobGeneration: facts.jobGeneration, drainGeneration: facts.drainGeneration,
                serving: facts.serving, physicalProvider: "unverified" },
            } }
          } finally {
            try {
              const cleaned = await retirement.release(attempt)
              if (cleaned.state === "retired") attempts.delete(requestID)
            } catch (error) {
              if (!disposed && !context.signal?.aborted) {
                if (attempt.nativeError) { Object.assign(attempt.nativeError, { cleanupError: error }); throw attempt.nativeError }
                throw error
              }
            } finally { if (!attempt.bound || attempt.settled) pending.delete(invocation) }
          }
        }
        throw refusal("ROUTE_UNAVAILABLE", "native candidate list exhausted")
      }
    },
    async reconcile(requestID) {
      if (disposed) throw refusal("CE_V2_UNLOADED", "native CE observation activation ended")
      const attempt = attempts.get(requestID)
      if (!attempt?.bound) return { state: "unknown" }
      const value = await observe(attempt)
      if (value.state === "settled") {
        attempt.settled = true; pending.delete(attempt.invocation)
        if ((await retirement.release(attempt)).state === "retired") attempts.delete(requestID)
      }
      return value
    },
    dispose() { disposed = true },
    retirement,
  }
}

/**
 * Gate native host domains and register callable CE tools using a captured native leaf.
 * @param {object} ctx Native Promise plugin context with all scoped MkChad methods
 * and actual subagentPermissions/subagentScratch === true, plugin storage and events.
 * @param {object} [options] Canonical resolver and bounded settlement polling
 * overrides for deterministic tests; see createOpenCodeV2Execution.
 * @returns {Promise<object>} Native registration with cleanup-only recover() and
 * async dispose(). Recover performs bounded exact cleanup/acknowledgment, not work.
 * @throws {Error} CE_V2_UNSUPPORTED_HOST if domains or the preceding native subagent
 * are missing. No partial tools/skills/commands are registered on capability refusal.
 * Preparation returns a process-local handle/count/kind, or an external-controller
 * comparison with no handle. ce_task consumes frozen native bindings, runs the
 * actual built-in and accepts only exact settled owner output/serving. Awaited
 * preparing/settling progress exposes role/instance and read-only correlation,
 * never a completed receipt or authority. Unknown work
 * remains retained; canonical policy gates preflight fallback and blocks unsafe
 * shared-checkout retry. Native scoped scratch is allocated privately; exact
 * cleanup/acknowledgment records survive unload without transferring authority.
 * A scoped event listener and bounded periodic recovery read native facts only.
 * Requires dedicated mkchad.projectText before any registration; arbitrary hook
 * names are not capability detection. Owns one pre-flattening projector with native
 * cancellation, rolled back/disposed in reverse acquisition order retaining every
 * error. Requests/new checkpoints consume projected text; durable originals and
 * old anonymous checkpoints are not modified or retroactively repaired.
 */
export async function registerOpenCodeV2Routing(ctx, options = {}) {
  const required = [
    ["skill", "transform"], ["command", "transform"], ["command", "list"], ["tool", "transform"],
    ...["projectText", "environment", "delivery", "trackSubagent", "observeSubagent", "reconcileSubagent", "retireSubagent"]
      .map((name) => ["mkchad", name]),
  ]
  for (const [domain, name] of required) {
    if (typeof ctx?.[domain]?.[name] !== "function") {
      throw new Error(`CE_V2_UNSUPPORTED_HOST: native CE requires ctx.${domain}.${name} from a qualified MkChad native host`)
    }
  }
  childPermissionCapability(ctx)
  requireOpenCodeV2Retirement(ctx)
  const preparation = createOpenCodeV2Preparation(ctx, options.resolver)
  const execution = createOpenCodeV2Execution(ctx, preparation, options)
  const registration = await ctx.tool.transform((editor) => {
    const native = editor.get("subagent")
    if (typeof native?.execute !== "function") {
      throw new Error("CE_V2_UNSUPPORTED_HOST: preceding native subagent executor is unavailable")
    }
    const execute = execution.wrap(native.execute)
    const role = { type: "string", description: "Fully qualified stable CE dispatch role; never a dispatch-site label or bare worker name" }
    editor.add({
      name: "ce_task_prepare",
      description: "Freeze one already-selected homogeneous role group behind a process-local handle using accepted delivered direct-user authority.",
      options: { codemode: false },
      input: { type: "object", additionalProperties: false, required: ["role", "instances"], properties: {
        role, instances: { type: "array", minItems: 1, items: { type: "string" }, description: "Stable selected worker instance IDs" },
      } },
      execute: async (input, context) => {
        const prepared = await preparation.prepare(input, context)
        return { content: JSON.stringify({ handle: prepared.handle, instances: prepared.instances, kind: prepared.kind,
          ...(prepared.comparison ? { external_comparison: prepared.comparison } : {}) }) }
      },
    })
    editor.add({
      name: "ce_task",
      description: "Run one already-selected Compound Engineering generic subagent through native execution; accept output only from its exact settled child and host-observed serving receipt.",
      options: { codemode: false, permission: "subagent" },
      input: { type: "object", additionalProperties: false, required: ["role", "description", "prompt"], properties: {
        role, instance: { type: "string", description: "Stable selected worker instance ID" },
        routing_handle: { type: "string", description: "Opaque handle returned by ce_task_prepare" },
        description: { type: "string", description: "Existing task description" },
        prompt: { type: "string", description: "Unchanged CE worker prompt" },
      } },
      execute,
    })
  })
  const owned = [registration]
  try {
    owned.push(await ctx.mkchad.projectText((event, context) => preparation.stripText(event, context)))
    await execution.retirement.start((sessionID) => preparation.invalidate(sessionID))
    owned.push(execution.retirement)
  } catch (error) {
    execution.dispose()
    preparation.dispose()
    await execution.retirement.dispose()
    const errors = [error]
    for (const registration of owned.reverse()) {
      try { await registration.dispose() } catch (cleanupError) { errors.push(cleanupError) }
    }
    if (errors.length > 1) throw new AggregateError(errors, "CE v2 routing registration and rollback failed")
    throw error
  }
  return { recover: () => execution.retirement.recover(), async dispose() {
    execution.dispose()
    preparation.dispose()
    const errors = []
    for (const registration of owned.splice(0).reverse()) {
      try { await registration.dispose() } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, "CE v2 routing cleanup failed")
  } }
}

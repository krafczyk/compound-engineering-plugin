/** Native v2 delivered-authority preparation. Execution/settlement/retirement remain U11-U12. */
import { randomBytes } from "node:crypto"
import { spawn } from "node:child_process"
import { fileURLToPath } from "node:url"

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
 * No failed operation is automatically retried; no shell or child Session is started.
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
 * @param {object} ctx Native session/agent/model/MkChad Promise domains.
 * @param {Function} [resolver] Private canonical resolver override for deterministic tests.
 * @returns {object} Host-only prepare, claim, stripText and dispose methods.
 * prepare(input, context) returns only an opaque handle/count/kind. claim(handle,
 * expected) consumes exactly one session/role/instance and returns its immutable
 * frozen binding for a future native executor; it performs no execution. New direct
 * generations invalidate unused entries, never returned claims. dispose invalidates
 * all handles; lost state is never rehydrated from model-visible arguments/history.
 * Bindings retain the accepted direct batch and both cursors; U11 must read the
 * then-current native cursor before tracking execution, preserving the direct fence.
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
      if (!context?.sessionID || typeof ctx.session?.get !== "function" || typeof ctx.agent?.list !== "function" || typeof ctx.model?.list !== "function") notReady()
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
          state.root = frozen({ resolved, rolesKey: JSON.stringify(roles), parent, general, models,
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
          return !first || first.kind === "ce-default" ? "native" : first.harness === "opencode" ? "opencode" : "external"
        }))
        if (kinds.size !== 1) throw refusal("CE_V2_MIXED_WAVE", "mixed adapter families in selected wave")
        const kind = [...kinds][0]
        if (kind === "external" && resolved.resolutions.some((item) => item.binding.source_layer === "task")) throw refusal("DIRECT_EXTERNAL_UNSUPPORTED", "direct authority cannot leave native boundary")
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
    dispose() { disposed = true; handles.clear(); sessions.clear() },
  }
}

function notReady() {
  throw Object.assign(new Error("CE_V2_ROUTING_NOT_READY: native CE preparation is available on a complete host; execution, settled fallback and scratch retirement require U11-U12. No worker was started."), {
    code: "CE_V2_ROUTING_NOT_READY",
  })
}

/**
 * Gate native host domains and register callable CE tools using a captured native leaf.
 * @param {object} ctx Native Promise plugin context with all scoped MkChad methods.
 * @returns {Promise<object>} Native registration with async dispose().
 * @throws {Error} CE_V2_UNSUPPORTED_HOST if domains or the preceding native subagent
 * are missing. No partial tools/skills/commands are registered on capability refusal.
 * Preparation returns only an opaque process-local handle/count/kind. ce_task
 * rejects CE_V2_ROUTING_NOT_READY before consuming a binding or executing a child;
 * execution and retirement remain staged. No legacy fallback or scratch deletion.
 * Requires dedicated mkchad.projectText before any registration; arbitrary hook
 * names are not capability detection. Owns one pre-flattening projector with native
 * cancellation, rolled back/disposed in reverse acquisition order retaining every
 * error. Requests/new checkpoints consume projected text; durable originals and
 * old anonymous checkpoints are not modified or retroactively repaired.
 */
export async function registerOpenCodeV2Routing(ctx) {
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
  const preparation = createOpenCodeV2Preparation(ctx)
  const registration = await ctx.tool.transform((editor) => {
    const native = editor.get("subagent")
    if (typeof native?.execute !== "function") {
      throw new Error("CE_V2_UNSUPPORTED_HOST: preceding native subagent executor is unavailable")
    }
    // Tracking verifies native provenance. The refusing binding cannot authorize
    // work; later units replace it with delivered, frozen attempt ownership.
    const execute = ctx.mkchad.trackSubagent(native.execute, async () => notReady())
    const role = { type: "string", description: "Fully qualified stable CE dispatch role; never a dispatch-site label or bare worker name" }
    editor.add({
      name: "ce_task_prepare",
      description: "Freeze one already-selected homogeneous role group behind a process-local handle using accepted delivered direct-user authority. Execution remains staged.",
      options: { codemode: false },
      input: { type: "object", additionalProperties: false, required: ["role", "instances"], properties: {
        role, instances: { type: "array", minItems: 1, items: { type: "string" }, description: "Stable selected worker instance IDs" },
      } },
      execute: async (input, context) => ({ content: JSON.stringify(await preparation.prepare(input, context)) }),
    })
    editor.add({
      name: "ce_task",
      description: "Run one already-selected Compound Engineering generic subagent through the OpenCode routing boundary. Execution remains staged for U11-U12.",
      options: { codemode: false },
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
  } catch (error) {
    preparation.dispose()
    const errors = [error]
    for (const registration of owned.reverse()) {
      try { await registration.dispose() } catch (cleanupError) { errors.push(cleanupError) }
    }
    if (errors.length > 1) throw new AggregateError(errors, "CE v2 routing registration and rollback failed")
    throw error
  }
  return { async dispose() {
    preparation.dispose()
    const errors = []
    for (const registration of owned.splice(0).reverse()) {
      try { await registration.dispose() } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, "CE v2 routing cleanup failed")
  } }
}

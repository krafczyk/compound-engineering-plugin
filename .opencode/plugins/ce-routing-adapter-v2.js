/** U9 native registration seam. Delivered authority, dispatch and cleanup remain U10-U12. */

function notReady() {
  throw Object.assign(new Error("CE_V2_ROUTING_NOT_READY: native CE registration is available; delivered-authority routing, settled fallback and scratch retirement require U10-U12. No worker was started."), {
    code: "CE_V2_ROUTING_NOT_READY",
  })
}

/**
 * Gate U8 domains and register direct callable CE tools using a captured native leaf.
 * @param {object} ctx Native Promise plugin context with all scoped MkChad methods.
 * @returns {Promise<object>} Native registration with async dispose().
 * @throws {Error} CE_V2_UNSUPPORTED_HOST if domains or the preceding native subagent
 * are missing. No partial tools/skills/commands are registered on capability refusal.
 * Both tools currently reject CE_V2_ROUTING_NOT_READY before minting a handle,
 * consuming a binding, executing a child or deleting scratch. No legacy fallback.
 */
export async function registerOpenCodeV2Routing(ctx) {
  const required = [
    ["skill", "transform"], ["command", "transform"], ["command", "list"], ["tool", "transform"],
    ...["environment", "delivery", "trackSubagent", "observeSubagent", "reconcileSubagent", "retireSubagent"]
      .map((name) => ["mkchad", name]),
  ]
  for (const [domain, name] of required) {
    if (typeof ctx?.[domain]?.[name] !== "function") {
      throw new Error(`CE_V2_UNSUPPORTED_HOST: native CE requires ctx.${domain}.${name} from the accepted MkChad U8 host`)
    }
  }
  return ctx.tool.transform((editor) => {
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
      description: "Freeze one already-selected homogeneous role group for a Compound Engineering OpenCode dispatch. U9 registration only: routing is not ready.",
      options: { codemode: false },
      input: { type: "object", additionalProperties: false, required: ["role", "instances"], properties: {
        role, instances: { type: "array", minItems: 1, items: { type: "string" }, description: "Stable selected worker instance IDs" },
      } },
      execute: async () => notReady(),
    })
    editor.add({
      name: "ce_task",
      description: "Run one already-selected Compound Engineering generic subagent through the OpenCode routing boundary. U9 registration only: routing is not ready.",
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
}

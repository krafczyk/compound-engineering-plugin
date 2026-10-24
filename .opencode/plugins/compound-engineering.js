/** Dual native CE registration with fail-closed v2 inventory/replay admission. Legacy SDK/tool imports are deferred to server(). */
import path from "path"
import fs from "fs"
import { fileURLToPath } from "url"

const skillsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../skills")

function unquote(value) {
  if (value.length < 2) return value
  const quote = value[0]
  if ((quote !== '"' && quote !== "'") || value[value.length - 1] !== quote) return value
  const inner = value.slice(1, -1)
  return quote === '"' ? inner.replace(/\\(["\\])/g, "$1") : inner.replace(/''/g, "'")
}

function loadSkills() {
  const skills = []
  let entries
  try {
    entries = fs.readdirSync(skillsDir)
  } catch (cause) {
    throw new Error(`CE v2 failed to read bundled skills directory: ${skillsDir}`, { cause })
  }
  for (const entry of entries) {
    const file = path.join(skillsDir, entry, "SKILL.md")
    let content
    try {
      content = fs.readFileSync(file, "utf8")
    } catch (cause) {
      if (cause.code === "ENOENT" || cause.code === "ENOTDIR") continue
      throw new Error(`CE v2 failed to read bundled skill: ${file}`, { cause })
    }
    const block = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    if (!block) continue
    const fields = {}
    for (const line of block[1].split(/\r?\n/)) {
      const pair = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/)
      if (pair) fields[pair[1]] = unquote(pair[2].trim())
    }
    if (!fields.name) continue
    skills.push({
      id: entry, name: fields.name,
      ...(fields.description ? { description: fields.description } : {}),
      path: file,
      content: content.slice(block[0].length).replace(/^\r?\n/, ""),
      autoinvoke: fields["disable-model-invocation"] !== "true",
      commandable: fields["user-invocable"] !== "false" && fields.slash !== "false",
    })
  }
  return skills
}

/**
 * Create a legacy initializer without loading its dependencies until invocation.
 * @param {object} [options] Legacy dependency overrides, including createClient.
 * @returns {Function} Async v1 initializer returning config, tools and lifecycle hooks.
 * @throws {Error} On invocation if legacy dependencies or host operations fail.
 */
export function createCompoundEngineeringPlugin(options = {}) {
  return async (input) => {
    const legacy = await import("./compound-engineering-v1.js")
    return legacy.createCompoundEngineeringPlugin(options)(input)
  }
}

/**
 * Register native v2 skills, commands and correlated routing tools on a MkChad host
 * with dedicated mkchad.projectText, actual subagentPermissions === true and
 * synchronous CommandEditor.has. Preserve existing skill IDs and command names
 * at each transform replay; later user-config command definitions retain priority.
 * @param {object} ctx Native Promise plugin domains (not a legacy SDK client),
 * including projectText(callback): Promise<Registration> and a command transform
 * editor with synchronous has(name): boolean. The projector callback receives
 * native source-correlated user text and {signal: AbortSignal}.
 * @returns {Promise<Function>} Cleanup disposing registrations in reverse order.
 * @throws {Error} Unsupported domains/native leaf refuse before additions; missing
 * editor.has refuses transform admission. Setup failure rolls back prior
 * registrations, including inventory I/O errors carrying path and cause
 * (only per-entry ENOENT/ENOTDIR is skipped). Registration and cleanup failures
 * retain both causes in AggregateError. Commands require invocation.submission.prompt
 * and forward attachments/delivery once. Preparation freezes delivered-authority
 * handles; bounded control-only IPC excludes ordinary input/attachments. Exact-ID
 * pre-flattening primary/title/generate/compaction projections consume captured
 * input spans only when complete sources and current edits correlate. Native abort,
 * unload or changed epoch/direct generation rejects held work before draft edits.
 * Durable originals/attachments remain intact; old anonymous checkpoints and lost
 * restart authority are not repaired. Commands support one exact original argument
 * occurrence and unambiguous surrounding templates, not arbitrary transformations.
 * ce_task uses the captured native leaf and frozen derived child rules; exact
 * native resource settlement and completed assistant serving facts gate output.
 * Unknown ownership retains recovery identity and blocks fallback; shared-checkout
 * dispatched failures cannot claim isolation/discard proof. Configured external
 * preparation stays on CE Work's durable controller. Native scoped scratch combines
 * exact resource/environment settlement and private allocation proof for cleanup
 * and acknowledgment. Cleanup-only records survive activation loss; handles do not.
 */
async function setup(ctx) {
  const { registerOpenCodeV2Routing } = await import("./ce-routing-adapter-v2.js")
  const registrations = []
  const cleanup = async () => {
    const errors = []
    for (const registration of registrations.splice(0).reverse()) {
      try { await registration.dispose() } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, "CE v2 registration cleanup failed")
  }
  try {
    registrations.push(await registerOpenCodeV2Routing(ctx))
    const skills = loadSkills()
    registrations.push(await ctx.skill.transform((editor) => {
      for (const { commandable, ...skill } of skills) {
        if (!editor.get(skill.id)) editor.add(skill)
      }
    }))
    registrations.push(await ctx.command.transform((editor) => {
      if (typeof editor.has !== "function") {
        throw new Error("CE_V2_UNSUPPORTED_HOST: native CE requires command editor.has(name) from the MkChad presence-capable host; no setup inventory fallback")
      }
      for (const skill of skills) {
        if (!skill.commandable || editor.has(skill.name)) continue
        editor.add({
          name: skill.name,
          ...(skill.description ? { description: skill.description } : {}),
          execute: async (invocation) => {
            if (typeof invocation.submission?.prompt !== "function") {
              throw new Error("CE_V2_UNSUPPORTED_HOST: command requires invocation.submission.prompt; no internal prompt fallback")
            }
            await invocation.submission.prompt({
              ...invocation.prompt,
              sessionID: invocation.sessionID,
              text: `Load and execute the \`${skill.name}\` skill.\n\n${invocation.prompt.text}`,
              delivery: invocation.delivery,
            })
          },
        })
      }
    }))
    return cleanup
  } catch (error) {
    try { await cleanup() } catch (failure) {
      throw new AggregateError([error, failure], "CE v2 registration and rollback failed")
    }
    throw error
  }
}

/** Native dual definition: v1 >=1.18.29 uses server; v2 uses setup. Neither branch loads the other implementation. */
export const CompoundEngineeringPlugin = {
  id: "compound-engineering",
  server: createCompoundEngineeringPlugin(),
  setup,
}

export default CompoundEngineeringPlugin

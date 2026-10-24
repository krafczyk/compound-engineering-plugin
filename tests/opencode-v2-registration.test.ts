import { describe, expect, spyOn, test } from "bun:test"
import { mkdtemp, mkdir, cp, writeFile, rm, symlink } from "fs/promises"
import os from "os"
import path from "path"
import plugin from "../.opencode/plugins/compound-engineering.js"
import { parseFrontmatter } from "../src/utils/frontmatter"
import fs from "fs"
import { lifecycle } from "./fixtures/opencode-v2-lifecycle"

function host(seedSkills: any[] = []) {
  const disposed: string[] = []
  const captured: Function[] = []
  const native = { name: "subagent", execute: async () => { throw new Error("native must not run in U9") } }
  const priorCommand = { name: "ce-plan", execute: async () => {} }
  const domain = (name: string, initial: any[], key: string) => {
    let records = new Map(initial.map((record) => [record[key], record]))
    const callbacks: Function[] = []
    const reload = async () => {
      const next = new Map(initial.map((record) => [record[key], record]))
      const editor = { get: (id: string) => next.get(id), has: (id: string) => next.has(id),
        add: (record: any) => next.set(record[key], record) }
      for (const callback of callbacks) callback(editor)
      records = next
    }
    return {
      values: () => [...records.values()],
      reload,
      transform: async (callback: Function) => {
        callbacks.push(callback)
        try { await reload() } catch (error) { callbacks.pop(); throw error }
        let active = true
        return { dispose: async () => {
          if (!active) return
          active = false
          disposed.push(name)
          callbacks.splice(callbacks.indexOf(callback), 1)
          await reload()
        } }
      },
    }
  }
  const skill = domain("skill", seedSkills, "id")
  const command = domain("command", [priorCommand], "name")
  const tool = domain("tool", [native], "name")
  const ctx = {
    ...lifecycle(), location: { directory: "/fixture" },
    mkchad: {
      subagentPermissions: true,
      subagentScratch: true,
      projectText: async (_callback: Function) => ({ dispose: async () => { disposed.push("projectText") } }),
      environment: async () => ({}), delivery: async () => ({}),
      observeSubagent: async () => ({}), reconcileSubagent: async () => ({}),
      retireSubagent: async () => ({}),
      trackSubagent: (execute: Function, binding: Function) => {
        captured.push(execute)
        return async (_input: unknown, context: unknown) => { await binding(context); return execute() }
      },
    },
    skill,
    command: {
      ...command,
      list: async () => ({ location: { directory: "/fixture" }, data: command.values() }),
    },
    tool,
  }
  return { ctx, disposed, captured, native, priorCommand,
    get skills() { return skill.values() },
    get commands() { return command.values().filter((record) => record !== priorCommand) },
    get tools() { return tool.values().filter((record) => record !== native) },
  }
}

async function privatePlugin() {
  const root = await mkdtemp(path.join(os.tmpdir(), "ce-v2-inventory-"))
  await mkdir(path.join(root, ".opencode"))
  await cp(path.resolve(import.meta.dir, "../.opencode/plugins"), path.join(root, ".opencode/plugins"), { recursive: true })
  await writeFile(path.join(root, "package.json"), JSON.stringify({ type: "module" }))
  const { default: privateDefinition } = await import(path.join(root, ".opencode/plugins/compound-engineering.js"))
  return { root, plugin: privateDefinition, skillsDir: path.join(root, "skills") }
}

describe("native OpenCode v2 CE registration boundary", () => {
  test("exports a dual definition while retaining the v1 server", () => {
    expect(plugin.id).toBe("compound-engineering")
    expect(typeof plugin.server).toBe("function")
    expect(typeof plugin.setup).toBe("function")
  })

  test("registers native skills, preserves prior commands and captures the preceding native leaf", async () => {
    const h = host()
    const cleanup = await plugin.setup(h.ctx)
    expect(h.skills.find((s) => s.name === "ce-work")).toMatchObject({ id: "ce-work", autoinvoke: true })
    expect(h.skills.find((s) => s.name === "ce-dogfood")).toMatchObject({ autoinvoke: false })
    expect(h.skills.every((s) => path.isAbsolute(s.path) && !s.content.startsWith("---"))).toBe(true)
    expect(h.commands.some((c) => c.name === "ce-plan")).toBe(false)
    expect(h.commands.some((c) => c.name === "ce-work")).toBe(true)
    expect(h.captured).toEqual([h.native.execute])
    expect(h.tools.map((t) => t.name).sort()).toEqual(["ce_task", "ce_task_prepare"])
    for (const t of h.tools) {
      expect(t.options.codemode).toBe(false)
      await expect(t.execute({}, {})).rejects.toMatchObject({ code: t.name === "ce_task" ? "CE_V2_EXECUTION_CONTEXT" : "CE_V2_NATIVE_CONTEXT" })
    }
    await cleanup()
    expect(h.disposed).toEqual(["command", "skill", "projectText", "tool"])
  })

  test("native inventory honors bundled frontmatter and keeps descriptions/body paths", async () => {
    const h = host()
    await plugin.setup(h.ctx)
    const dir = path.resolve(import.meta.dir, "../skills")
    const expected = fs.readdirSync(dir).flatMap((name) => {
      const file = path.join(dir, name, "SKILL.md")
      if (!fs.existsSync(file)) return []
      const { data, body } = parseFrontmatter(fs.readFileSync(file, "utf8"), file)
      return [{ id: name, name: data.name, description: data.description, path: file,
        content: body,
        autoinvoke: data["disable-model-invocation"] !== true,
        commandable: data["user-invocable"] !== false && data.slash !== false }]
    })
    expect(h.skills.map((s) => s.id).sort()).toEqual(expected.map((s) => s.id).sort())
    expect(h.commands.map((c) => c.name).sort()).toEqual(expected.filter((s) => s.commandable && s.name !== "ce-plan").map((s) => s.name).sort())
    for (const { commandable, ...record } of expected) {
      expect(h.skills.find((s) => s.id === record.id)).toMatchObject(record)
    }
  })

  test("preserves a distinctive existing skill through setup, replay and cleanup", async () => {
    const existing = { id: "ce-work", name: "user work", description: "user description",
      path: "/user/ce-work/SKILL.md", content: "Distinctive user-owned body\n", autoinvoke: false }
    const original = { ...existing }
    const h = host([existing])
    expect(h.skills).toEqual([original])
    const cleanup = await plugin.setup(h.ctx)
    for (let replay = 0; replay < 2; replay++) {
      expect(h.skills.find((s) => s.id === "ce-work")).toBe(existing)
      expect(existing).toEqual(original)
      expect(h.skills.filter((s) => s.id === "ce-work")).toHaveLength(1)
      expect(h.skills.some((s) => s.id === "ce-plan")).toBe(true)
      await h.ctx.skill.reload()
    }
    await cleanup()
    await h.ctx.skill.reload()
    expect(h.skills).toEqual([original])
    expect(h.skills[0]).toBe(existing)
    expect(h.commands).toEqual([])
    expect(h.tools).toEqual([])
  })

  test("checks command presence on every replay and retains exact earlier/later callbacks", async () => {
    const h = host()
    const seen: unknown[] = []
    const prior = { name: "ce-work", execute: async (input: unknown) => { seen.push(input) } }
    const user = { name: "ce-work", execute: async (input: unknown) => { seen.push(input) } }
    let enabled = false
    const earlier = await h.ctx.command.transform((editor: any) => { if (enabled) editor.add(prior) })
    const cleanup = await plugin.setup(h.ctx)
    expect(h.commands.find((c) => c.name === "ce-work")?.execute).not.toBe(prior.execute)
    enabled = true
    await h.ctx.command.reload()
    expect(h.commands.find((c) => c.name === "ce-work")?.execute).toBe(prior.execute)
    const input = { sessionID: "identity" }
    await h.commands.find((c) => c.name === "ce-work").execute(input)
    expect(seen).toEqual([input])
    expect(seen[0]).toBe(input)
    enabled = false
    await h.ctx.command.reload()
    const calls: any[] = []
    await h.commands.find((c) => c.name === "ce-work").execute({ sessionID: "ce", prompt: { text: "fallback" },
      submission: { prompt: async (value: any) => { calls.push(value) } } })
    expect(calls).toEqual([{ sessionID: "ce", text: "Load and execute the `ce-work` skill.\n\nfallback", delivery: undefined }])
    const later = await h.ctx.command.transform((editor: any) => editor.add(user))
    enabled = true
    await h.ctx.command.reload()
    expect(h.commands.find((c) => c.name === "ce-work")?.execute).toBe(user.execute)
    await cleanup()
    expect(h.commands.find((c) => c.name === "ce-work")?.execute).toBe(user.execute)
    await later.dispose()
    expect(h.commands.find((c) => c.name === "ce-work")?.execute).toBe(prior.execute)
    await earlier.dispose()
    expect(h.commands).toEqual([])
    expect(h.ctx.command.values()).toEqual([h.priorCommand])
  })

  test("missing or non-callable command editor has refuses with rollback", async () => {
    for (const has of [undefined, false]) {
      const h = host()
      const transform = h.ctx.command.transform
      h.ctx.command.transform = (callback: Function) => transform((editor: any) => callback({ ...editor, has }))
      await expect(plugin.setup(h.ctx)).rejects.toThrow(/CE_V2_UNSUPPORTED_HOST.*editor.has/)
      expect([...h.skills, ...h.commands, ...h.tools]).toEqual([])
      expect(h.disposed).toEqual(["skill", "projectText", "tool"])
    }
  })

  test("bundled directory I/O failure surfaces its path and cause and rolls back tools", async () => {
    const fixture = await privatePlugin()
    const h = host()
    let error: any
    try {
      try { await fixture.plugin.setup(h.ctx) } catch (failure) { error = failure }
      expect(error).toBeInstanceOf(Error)
      expect(error.message).toContain(fixture.skillsDir)
      expect(error.cause).toMatchObject({ code: "ENOENT", path: fixture.skillsDir })
      expect(h.disposed).toEqual(["projectText", "tool"])
      expect([...h.skills, ...h.commands, ...h.tools]).toEqual([])
    } finally { await rm(fixture.root, { recursive: true, force: true }) }
  })

  test("unexpected per-file I/O errors retain original causes and roll back", async () => {
    const fixture = await privatePlugin()
    await mkdir(path.join(fixture.skillsDir, "broken"), { recursive: true })
    const file = path.join(fixture.skillsDir, "broken/SKILL.md")
    const read = fs.readFileSync
    try {
      for (const code of ["EACCES", "EIO"]) {
        const cause = Object.assign(new Error(`fixture ${code}`), { code })
        const spy = spyOn(fs, "readFileSync").mockImplementation(((target: any, ...args: any[]) => {
          if (target === file) throw cause
          return (read as any)(target, ...args)
        }) as any)
        const h = host()
        let error: any
        try {
          try { await fixture.plugin.setup(h.ctx) } catch (failure) { error = failure }
          expect(error).toBeInstanceOf(Error)
          expect(error.message).toContain(file)
          expect(error.cause).toBe(cause)
          expect(h.disposed).toEqual(["projectText", "tool"])
          expect([...h.skills, ...h.commands, ...h.tools]).toEqual([])
        } finally { spy.mockRestore() }
      }
    } finally { await rm(fixture.root, { recursive: true, force: true }) }
  })

  test("private invocation flags suppress only commands; non-skill entries are skipped", async () => {
    const fixture = await privatePlugin()
    try {
      for (const [name, flag] of [["private", "user-invocable: false"], ["no-slash", "slash: false"], ["control", ""]]) {
        await mkdir(path.join(fixture.skillsDir, name), { recursive: true })
        await writeFile(path.join(fixture.skillsDir, name, "SKILL.md"), `---\nname: ${name}\n${flag}\n---\n${name} body\n`)
      }
      await mkdir(path.join(fixture.skillsDir, "empty"))
      await writeFile(path.join(fixture.skillsDir, "plain-file"), "not a skill directory")
      const h = host()
      const cleanup = await fixture.plugin.setup(h.ctx)
      expect(h.skills.map((s) => s.id).sort()).toEqual(["control", "no-slash", "private"])
      expect(h.commands.map((c) => c.name)).toEqual(["control"])
      expect(h.skills.map((s) => s.content).sort()).toEqual(["control body\n", "no-slash body\n", "private body\n"])
      await cleanup()
      expect([...h.skills, ...h.commands, ...h.tools]).toEqual([])
    } finally { await rm(fixture.root, { recursive: true, force: true }) }
  })

  test("each missing U8 method refuses before registration", async () => {
    for (const name of Object.keys(host().ctx.mkchad)) {
      const h = host()
      delete (h.ctx.mkchad as any)[name]
      await expect(plugin.setup(h.ctx)).rejects.toThrow(`ctx.mkchad.${name}`)
      expect([...h.skills, ...h.commands, ...h.tools]).toEqual([])
    }
  })

  test("old hosts accepting unknown session hook names cannot partially register CE", async () => {
    for (const value of [undefined, false]) {
      const h = host()
      ;(h.ctx.mkchad as any).projectText = value
      let hooks = 0
      ;(h.ctx as any).session = { hook: async () => { hooks++; return { dispose() {} } } }
      await expect(plugin.setup(h.ctx)).rejects.toThrow("ctx.mkchad.projectText")
      expect([...h.skills, ...h.commands, ...h.tools, ...h.captured, ...h.disposed]).toEqual([])
      expect(hooks).toBe(0)
    }
  })

  test("missing or non-callable required native domain methods refuse before additions", async () => {
    for (const [domain, method] of [["skill", "transform"], ["command", "transform"], ["command", "list"], ["tool", "transform"]]) {
      for (const value of [undefined, false]) {
        const h = host()
        ;(h.ctx as any)[domain][method] = value
        await expect(plugin.setup(h.ctx)).rejects.toThrow(`CE_V2_UNSUPPORTED_HOST: native CE requires ctx.${domain}.${method}`)
        expect([...h.skills, ...h.commands, ...h.tools]).toEqual([])
        expect(h.disposed).toEqual([])
      }
    }
  })

  test("missing native subagent refuses and creates no skill, command or tool", async () => {
    const h = host()
    const transform = h.ctx.tool.transform
    h.ctx.tool.transform = (callback: Function) => transform((editor: any) => callback({ ...editor, get: () => undefined }))
    await expect(plugin.setup(h.ctx)).rejects.toThrow(/native subagent/i)
    expect([...h.skills, ...h.commands, ...h.tools]).toEqual([])
  })

  test("commands explicitly forward same-invocation submission and preserve attachments", async () => {
    const h = host()
    await plugin.setup(h.ctx)
    const command = h.commands.find((c) => c.name === "ce-work")
    const prompt = { text: "unit @file", files: [{ uri: "file:///fixture" }], agents: [{ id: "general" }] }
    const calls: any[] = []
    const input = { sessionID: "session", delivery: "queue", prompt,
      submission: { prompt: async (v: any) => { calls.push(v) } } }
    await command.execute(input)
    expect(calls).toEqual([{ ...prompt, sessionID: "session", delivery: "queue",
      text: "Load and execute the `ce-work` skill.\n\nunit @file" }])
    expect(prompt.text).toBe("unit @file")
    await expect(command.execute({ ...input, submission: undefined })).rejects.toThrow(/submission.prompt/)
    expect(calls).toHaveLength(1)
  })

  test("failed later registration disposes already registered domains", async () => {
    const h = host()
    h.ctx.command.transform = async () => { throw new Error("registration failure") }
    await expect(plugin.setup(h.ctx)).rejects.toThrow("registration failure")
    expect(h.disposed).toEqual(["skill", "projectText", "tool"])
  })

  test("simultaneous registration and rollback failures retain both causes and all disposal attempts", async () => {
    const h = host()
    const registrationError = new Error("registration failed")
    const disposalError = new Error("skill disposal failed")
    const transform = h.ctx.skill.transform
    h.ctx.skill.transform = async (callback: Function) => {
      const registration = await transform(callback)
      return { dispose: async () => { await registration.dispose(); throw disposalError } }
    }
    h.ctx.command.transform = async () => { throw registrationError }
    let error: any
    try { await plugin.setup(h.ctx) } catch (failure) { error = failure }
    expect(error).toBeInstanceOf(AggregateError)
    expect(error.message).toBe("CE v2 registration and rollback failed")
    expect(error.errors[0]).toBe(registrationError)
    expect(error.errors[1]).toBeInstanceOf(AggregateError)
    expect(error.errors[1].errors).toEqual([disposalError])
    expect(error.errors[1].errors[0]).toBe(disposalError)
    expect(h.disposed).toEqual(["skill", "projectText", "tool"])
    expect([...h.skills, ...h.commands, ...h.tools]).toEqual([])
  })

  test("cleanup is idempotent and attempts every domain when one disposal rejects", async () => {
    const h = host()
    h.ctx.command.transform = async () => ({ dispose: async () => { h.disposed.push("command"); throw new Error("dispose failed") } })
    const cleanup = await plugin.setup(h.ctx)
    await expect(cleanup()).rejects.toThrow("CE v2 registration cleanup failed")
    expect(h.disposed).toEqual(["command", "skill", "projectText", "tool"])
    await cleanup()
    expect(h.disposed).toHaveLength(4)
  })

  test("v2 imports and setup work with only branch dependencies at a private package root", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "ce-v2-import-"))
    try {
      await mkdir(path.join(root, ".opencode"), { recursive: true })
      await cp(path.resolve(import.meta.dir, "../.opencode/plugins"), path.join(root, ".opencode/plugins"), { recursive: true })
      await writeFile(path.join(root, "package.json"), JSON.stringify({ type: "module", main: ".opencode/plugins/compound-engineering.js" }))
      // Poison the legacy implementation itself, not just SDK resolution.
      await writeFile(path.join(root, ".opencode/plugins/compound-engineering-v1.js"), 'throw new Error("legacy eagerly imported")\n')
      const script = `import p from ${JSON.stringify(path.join(root, ".opencode/plugins/compound-engineering.js"))};
        if (p.id !== 'compound-engineering') throw Error('dual definition absent');
        try { await p.setup({}); } catch(e) { if (!String(e).includes('CE_V2_UNSUPPORTED_HOST')) throw e; }
        console.log('isolated-v2-import');`
      const child = Bun.spawn([process.execPath, "--eval", script], { cwd: root, stdout: "pipe", stderr: "pipe" })
      const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
      expect({ stdout, stderr, code }).toEqual({ stdout: "isolated-v2-import\n", stderr: "", code: 0 })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })

  test("v1 server/factory load without the v2 implementation", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "ce-v1-import-"))
    try {
      await mkdir(path.join(root, ".opencode"))
      await cp(path.resolve(import.meta.dir, "../.opencode/plugins"), path.join(root, ".opencode/plugins"), { recursive: true })
      await symlink(path.resolve(import.meta.dir, "../node_modules"), path.join(root, "node_modules"), "dir")
      await cp(path.resolve(import.meta.dir, "../skills"), path.join(root, "skills"), { recursive: true })
      await writeFile(path.join(root, "package.json"), JSON.stringify({ type: "module" }))
      await writeFile(path.join(root, ".opencode/plugins/ce-routing-adapter-v2.js"), 'throw Error("v2 eagerly imported")\n')
      const script = `import p, {createCompoundEngineeringPlugin} from ${JSON.stringify(path.join(root, ".opencode/plugins/compound-engineering.js"))};
        const hooks = await p.server(); const config = {}; await hooks.config(config);
        if (!config.command['ce-work']) throw Error('v1 registration missing');
        if (!(await createCompoundEngineeringPlugin({createClient: () => { throw Error('guard bypassed'); }})()).config) throw Error('guard missing');
        console.log('isolated-v1-import');`
      const child = Bun.spawn([process.execPath, "--eval", script], { cwd: root, stdout: "pipe", stderr: "pipe" })
      const [stdout, stderr, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited])
      expect({ stdout, stderr, code }).toEqual({ stdout: "isolated-v1-import\n", stderr: "", code: 0 })
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }, 10000)
})

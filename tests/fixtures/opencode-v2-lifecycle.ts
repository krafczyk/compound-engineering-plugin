/** Deterministic native storage/event fixture; no filesystem cleanup or execution emulation. */
export function lifecycle() {
  const records = new Map<string, any>()
  const subscribers = new Set<(event: any) => void>()
  return {
    records,
    storage: {
      get: async (key: string) => structuredClone(records.get(key)),
      set: async (key: string, value: any) => { records.set(key, structuredClone(value)) },
      remove: async (key: string) => { records.delete(key) },
      scan: async ({ prefix, after, limit = 100 }: any) => {
        const keys = [...records.keys()].sort().filter((key) => key.startsWith(prefix) && (!after || key > after))
        return { entries: keys.slice(0, limit).map((key) => ({ key, value: structuredClone(records.get(key)) })),
          ...(keys.length > limit ? { next: keys[limit - 1] } : {}) }
      },
    },
    event: {
      async *subscribe({ signal }: { signal: AbortSignal }) {
        const queue: any[] = []
        let wake = () => {}
        const receive = (event: any) => { queue.push(event); wake() }
        subscribers.add(receive)
        signal.addEventListener("abort", () => wake(), { once: true })
        try {
          while (!signal.aborted) {
            if (!queue.length) await new Promise<void>((resolve) => { wake = resolve })
            while (queue.length && !signal.aborted) yield queue.shift()
          }
        } finally { subscribers.delete(receive) }
      },
    },
    emit(event: any) { for (const receive of subscribers) receive(event) },
  }
}

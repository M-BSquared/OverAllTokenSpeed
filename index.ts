import { Plugin, Rpc } from "@opencode/plugin"
import { existsSync, appendFileSync } from "node:fs"
import { Families } from "./rpc"

// Server-Part von OverAllTokenSpeed: stellt den Clients die Session-Familien
// bereit (parentID + Agent je Session). Die Messlogik läuft clientseitig
// (TUI-Fußzeile + Desktop-Pill) über den Event-Stream.

const DEBUG_LOG = "/tmp/opencode/overalltokenspeed-server.log"

export default Plugin.define({
  id: "M-BSquared.overall-token-speed",
  async setup(ctx) {
    const dbg = ((ctx.options ?? {}) as { debug?: boolean }).debug === true
    const say = (message: string) => {
      if (!dbg) return
      if (existsSync("/tmp/opencode")) appendFileSync(DEBUG_LOG, `${message}\n`)
    }
    say(`setup start — ctx.rpc=${typeof (ctx as { rpc?: unknown }).rpc}`)
    if (typeof (ctx as { rpc?: unknown }).rpc !== "function") {
      say("ABBRUCH: ctx.rpc existiert in dieser OpenCode-Version nicht")
      return undefined
    }
    try {
      const registration = await ctx.rpc.register(Families, {
        families: async (_input, _context) => {
          say("families aufgerufen")
          try {
            const out: Array<{ id: string; parentID?: string; agent: string }> = []
            let cursor: string | undefined = undefined
            for (let page = 0; page < 20; page += 1) {
              // OHNE directory-Filter: der zentrale Host-Service listet ALLER
              // Projekte Sessions — mit Filter hätte die Familie Projekte von
              // anderen Projekten verpasst (CorvusGCS/TAK: 8 Subagents).
              const res = await ctx.session.list({ limit: 200, cursor })
              const list = (res?.data ?? []) as Array<Record<string, any>>
              for (const s of list) {
                if (!s?.id) continue
                // parentID NUR mitsetzen, wenn vorhanden — ein undefined-Schlüssel
                // wird vom RPC-Schema abgelehnt ("Expected string").
                const entry: {
                  id: string
                  parentID?: string
                  agent: string
                  tokens: { in: number; out: number; reasoning: number }
                  created: number
                  updated: number
                  busy?: number
                } = {
                  id: String(s.id),
                  agent: s.agent ? String(s.agent) : "",
                  tokens: {
                    in: Number(s.tokens?.input ?? 0),
                    out: Number(s.tokens?.output ?? 0),
                    reasoning: Number(s.tokens?.reasoning ?? 0),
                  },
                  created: Number(s.time?.created ?? 0),
                  updated: Number(s.time?.updated ?? 0),
                }
                if (s.parentID) entry.parentID = String(s.parentID)
                if (s.time?.busy) entry.busy = Number(s.time.busy)
                out.push(entry)
              }
              cursor = res?.cursor?.next as string | undefined
              if (!cursor) break
            }
            say(`families ok: ${out.length} sessions, children=${out.filter((s) => s.parentID).length}`)
            return { sessions: out }
          } catch (error) {
            say(`families error: ${error instanceof Error ? error.message : String(error)}`)
            return { sessions: [] }
          }
        },
      })
      say("rpc register OK")
      return () => registration?.dispose?.()
    } catch (error) {
      say(`rpc register failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  },
})

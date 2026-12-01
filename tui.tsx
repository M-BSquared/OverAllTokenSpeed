import { Plugin } from "@opencode/plugin/tui"

// ─────────────────────────────────────────────────────────────────────────────
// OverAllTokenSpeed — Ø Tokens/Sekunde aller laufenden Modelle/Aufgaben, unten
// links in der TUI-Fußzeile, mit Mini-Sparkline der letzten Steps.
// Struktur stark an M-BSquared/OverAllCost angelehnt.
//
// Messung (pro Model-Call = "Step"):
//   tok/s = (output- + reasoning-Tokens) / Generierungsdauer
//   Dauer bei Streaming-Modellen aus den LIVE-Delta-Events (text/reasoning/
//   tool-input), denn die durable Events (step.started/first-token) werden vom
//   Server teils mit Sekunden- bis Minuten-Verzögerung geflusht — ihre
//   Zeitstempel sind für die Generierungsdauer unbrauchbar. Ohne Deltas
//   (Non-Streaming-Modell) Fallback: step.ended.created - data.started.
//   Pro Modell ein Rolling-Ø über die letzten N Steps (Summe Tokens / Summe Zeit)
//   plus Verlaufs-Historie je Step für die Sparkline; parallel wird je SESSION
//   mitgezählt (Desktop zeigt daraus die Session-Tabelle — hier identisch
//   gehalten, die Fußzeile nutzt nur die Modell-Aggregate).
//   Gesamt-Ø über alle Modelle token-gewichtet. Läuft nichts: dimmed stehen lassen.
// ─────────────────────────────────────────────────────────────────────────────

type TuiOptions = {
  steps?: number
  window?: string
  digits?: number
  models?: number
  sparkline?: boolean
  slowBelow?: number
  midBelow?: number
  minMs?: number
  minTokens?: number
  debug?: boolean
}

// JSONC-toleranter Parser: Kommentare (// und /* */) außerhalb von Strings
// entfernen, überzählige Kommas glätten — opencode.json darf Kommentare enthalten.
const parseJsonc = (text: string): unknown => {
  let out = ""
  let inStr = false
  let esc = false
  let lineC = false
  let blockC = false
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]
    const nx = i + 1 < text.length ? text[i + 1] : ""
    if (lineC) {
      if (ch === "\n") {
        lineC = false
        out += ch
      }
      continue
    }
    if (blockC) {
      if (ch === "*" && nx === "/") {
        blockC = false
        i += 1
      }
      continue
    }
    if (inStr) {
      out += ch
      if (esc) esc = false
      else if (ch === "\\") esc = true
      else if (ch === '"') inStr = false
      continue
    }
    if (ch === '"') {
      inStr = true
      out += ch
      continue
    }
    if (ch === "/" && nx === "/") {
      lineC = true
      continue
    }
    if (ch === "/" && nx === "*") {
      blockC = true
      i += 1
      continue
    }
    out += ch
  }
  out = out.replace(/,(\s*[}\]])/g, "$1")
  try {
    return JSON.parse(out)
  } catch {
    return undefined
  }
}

/**
 * Options aus den Config-Dateien lesen. OpenCode v2.4.x übergibt an TUI-Plugins
 * kein `context.options` (Upstream-Lücke) — deshalb liest die TUI die Optionen
 * selbst: `opencode.json` zuerst, `cli.json` überschreibt (wie bei OverAllCost).
 */
const readOptions = async (): Promise<TuiOptions> => {
  const { readFileSync } = await import("node:fs")
  const { homedir } = await import("node:os")
  // OpenCode nutzt $XDG_CONFIG_HOME direkt als Konfig-Ordner (kein /opencode-Anhängsel),
  // sonst ~/.config/opencode.
  const base = (process.env.XDG_CONFIG_HOME ?? `${homedir()}/.config/opencode`).replace(/\/+$/, "")
  const files = [`${base}/opencode.json`, `${base}/cli.json`, `${base}/opencode.jsonc`, `${base}/cli.jsonc`]
  const merged: Record<string, unknown> = {}
  for (const file of files) {
    try {
      const parsed = parseJsonc(readFileSync(file, "utf8")) as
        | { plugins?: Array<{ package?: unknown; options?: Record<string, unknown> } | string> }
        | undefined
      for (const entry of parsed?.plugins ?? []) {
        if (!entry || typeof entry !== "object") continue
        const pkg = String((entry as { package?: unknown }).package ?? "")
        if (!/overall[-_]?token[-_]?speed/i.test(pkg)) continue
        Object.assign(merged, (entry as { options?: Record<string, unknown> }).options ?? {})
      }
    } catch {
      /* Datei existiert nicht oder parst nicht — weiter */
    }
  }
  return merged as TuiOptions
}

// ─── Geschwindigkeits-Tracker (event-getrieben, identisch zur GUI-Logik) ──────

type SpeedStep = { tokens: number; ms: number }
type HistPoint = { at: number; tps: number }
type ModelEntry = {
  providerID: string
  modelID: string
  steps: SpeedStep[]
  hist: HistPoint[]
  lastAt: number
}
type SessionEntry = {
  sessionID: string
  modelKey: string
  steps: SpeedStep[]
  hist: HistPoint[]
  // Agent-Id des letzten Steps ("build", "general", …) — Badge in der
  // Desktop-Session-Tabelle, damit Subagent-Sessions sichtbar sind.
  agent: string
  // Verbrauch der Session (in/out/reasoning) — akkumuliert aus JEDEM
  // Step-Ende-Event, auch aus Steps, die der tok/s-Rauschenfilter aussortiert.
  // (Desktop zeigt daraus die Token-Zeile; hier identisch mitgezählt.)
  tokensIn: number
  tokensOut: number
  tokensReasoning: number
  lastAt: number
}
// step.started: modeliert den Call; data.started ist das präzise Server-Startfeld
// (im Gegensatz zum event.created, das durch den durable-Flush verzögert sein kann).
type StepMeta = { modelKey: string; startedData: number; at: number; agent: string }
type DeltaTimes = { first: number; last: number; touch: number }

const stepKey = (sessionID: string, messageID: string) => `${sessionID}:${messageID}`

type AnyEvent = { created?: number; data?: Record<string, any> }

type SessionRow = {
  sessionID: string
  avg: number // -1 = noch kein Messwert
  agent: string
  running: boolean
  streaming: boolean
  lastAt: number
}

type ModelRow = {
  key: string
  providerID: string
  modelID: string
  avg: number
  tasks: number
  streaming: boolean
  lastAt: number
  hist: HistPoint[]
  sessions: SessionRow[]
}

type View = {
  has: boolean
  total: number
  running: number
  streaming: boolean
  hidden: number
  models: ModelRow[]
  totalHist: HistPoint[]
  streamingSids: Set<string>
}

// Ein Chunk-Takt ≈ 110 ms — Paddings, weil nach dem letzten Delta noch ein
// Chunk Generierungszeit liegt, bevor step.ended kommt.
const CHUNK_MS = 110
// Lose Map-Einträge (Events verloren/abgebrochen) nach 5–10 Minuten entsorgen.
const SWEEP_STALE_MS = 5 * 60_000
const SWEEP_OLD_MS = 10 * 60_000
// Verlaufs-Historie je Modell/Session: max. 240 Step-Messpunkte (Graph-Fenster 30 min).
const HIST_MAX = 240
// Session-Tabelle: max. Zeilen je Modell und max. gemerkte Sessions insgesamt.
const SESSION_ROWS_MAX = 8
const SESSIONS_MAX = 60

const makeTracker = (opts: {
  window: "generation" | "total"
  steps: number
  minMs: number
  minTokens: number
  sessionTtlMs?: number
}) => {
  const SESSION_TTL_MS = opts.sessionTtlMs ?? 30 * 60_000
  const models = new Map<string, ModelEntry>()
  const sessions = new Map<string, SessionEntry>()
  const stepMeta = new Map<string, StepMeta>()
  const deltaTimes = new Map<string, DeltaTimes>()
  const pendingEnds = new Map<string, { ev: AnyEvent; touch: number }>()
  const finishedSteps = new Map<string, number>()
  const lastModelOfSession = new Map<string, string>()
  const executions = new Map<string, string | undefined>()

  const sweep = () => {
    const now = Date.now()
    const stale = now - SWEEP_STALE_MS
    const old = now - SWEEP_OLD_MS
    for (const [k, p] of pendingEnds) if (p.touch < old) pendingEnds.delete(k)
    for (const [k, f] of finishedSteps) if (f < old) finishedSteps.delete(k)
    for (const [k, d] of deltaTimes) {
      if (d.touch < stale) {
        deltaTimes.delete(k)
        stepMeta.delete(k)
      }
    }
    // Hängende aktive Steps ohne Deltas (Non-Streaming/abgebrochen) aufräumen.
    for (const [k, m] of stepMeta) if (m.at < old && !deltaTimes.has(k)) stepMeta.delete(k)
    // Alte, nicht laufende Sessions aus der Tabelle entfernen.
    for (const [sid, s] of sessions) {
      if (s.lastAt < now - SESSION_TTL_MS && !executions.has(sid)) sessions.delete(sid)
    }
  }

  const execStarted = (sessionID: string) => {
    executions.set(sessionID, lastModelOfSession.get(sessionID))
  }
  const execEnded = (sessionID: string) => {
    executions.delete(sessionID)
    // Hängende Streaming-Flags der Session räumen (Schritt wurde abgebrochen,
    // ohne dass step.ended/failed kam).
    const prefix = `${sessionID}:`
    for (const k of stepMeta.keys()) if (k.startsWith(prefix)) stepMeta.delete(k)
    for (const k of deltaTimes.keys()) if (k.startsWith(prefix)) deltaTimes.delete(k)
  }

  const ensureSession = (sessionID: string, modelKey: string, agent = ""): SessionEntry => {
    let s = sessions.get(sessionID)
    if (!s) {
      s = { sessionID, modelKey, steps: [], hist: [], agent, tokensIn: 0, tokensOut: 0, tokensReasoning: 0, lastAt: 0 }
      sessions.set(sessionID, s)
    }
    s.modelKey = modelKey
    if (agent) s.agent = agent
    return s
  }

  // Ein Step fließt in Modell- UND Session-Ring sowie beide Verläufe ein; der
  // Token-Verbrauch der Session wird bei JEDEM Ende akkumuliert — vor dem
  // Rauschenfilter, denn auch ausgesiebte Mini-Steps haben verbraucht.
  const pushStep = (
    sessionID: string,
    modelKey: string,
    usage: { input?: number; output?: number; reasoning?: number } | undefined,
    tokens: number,
    ms: number,
    agent: string,
  ) => {
    const model = models.get(modelKey)
    if (!model) return
    const sess = ensureSession(sessionID, modelKey, agent)
    const at = Date.now()
    model.lastAt = at
    sess.lastAt = at
    if (usage) {
      sess.tokensIn += Number(usage.input ?? 0)
      sess.tokensOut += Number(usage.output ?? 0)
      sess.tokensReasoning += Number(usage.reasoning ?? 0)
    }
    if (!(tokens >= opts.minTokens) || !(ms >= opts.minMs)) return
    const step = { tokens, ms }
    model.steps.push(step)
    if (model.steps.length > opts.steps) model.steps.splice(0, model.steps.length - opts.steps)
    sess.steps.push(step)
    if (sess.steps.length > opts.steps) sess.steps.splice(0, sess.steps.length - opts.steps)
    const point = { at, tps: ms > 0 ? (tokens / ms) * 1000 : 0 }
    model.hist.push(point)
    if (model.hist.length > HIST_MAX) model.hist.splice(0, model.hist.length - HIST_MAX)
    sess.hist.push(point)
    if (sess.hist.length > HIST_MAX) sess.hist.splice(0, sess.hist.length - HIST_MAX)
    // Session-Budget: älteste inaktive Sessions verwerfen.
    if (sessions.size > SESSIONS_MAX) {
      const idle = [...sessions.values()]
        .filter((s) => !executions.has(s.sessionID))
        .sort((a, b) => a.lastAt - b.lastAt)
      const excess = sessions.size - SESSIONS_MAX
      for (let i = 0; i < excess && i < idle.length; i += 1) sessions.delete(idle[i].sessionID)
    }
  }

  const stepStarted = (ev: AnyEvent) => {
    const d = ev.data ?? {}
    const sessionID = String(d.sessionID ?? "")
    const messageID = String(d.assistantMessageID ?? "")
    const providerID = String(d.model?.providerID ?? "?")
    const modelID = String(d.model?.id ?? "?")
    const key = `${providerID}/${modelID}`
    if (!models.has(key)) models.set(key, { providerID, modelID, steps: [], hist: [], lastAt: 0 })
    lastModelOfSession.set(sessionID, key)
    if (executions.has(sessionID)) executions.set(sessionID, key)
    const k = stepKey(sessionID, messageID)
    // Bereits optimistisch verrechnet (Ended kam vor dem verzögerten Started)?
    // Dann nicht nochmal zählen und kein aktives Streaming-Flag setzen.
    if (finishedSteps.has(k)) {
      finishedSteps.delete(k)
      sweep()
      return
    }
    stepMeta.set(k, {
      modelKey: key,
      startedData: Number(d.started ?? ev.created ?? Date.now()),
      at: Date.now(),
      agent: String(d.agent ?? ""),
    })
    // Ended-Event kam vor dem (verzögert geflushten) Started-Event? Jetzt verrechnen.
    const pending = pendingEnds.get(k)
    if (pending) {
      pendingEnds.delete(k)
      finishStep(sessionID, k, pending.ev, stepMeta.get(k)!)
      stepMeta.delete(k)
    }
    sweep()
  }

  // Live-Deltas (text/reasoning/tool-input) — Nicht-durable, treffen pünktlich.
  const delta = (ev: AnyEvent) => {
    const k = stepKey(String(ev.data?.sessionID ?? ""), String(ev.data?.assistantMessageID ?? ""))
    const now = Date.now()
    const d = deltaTimes.get(k)
    if (d) {
      d.last = now
      d.touch = now
    } else {
      deltaTimes.set(k, { first: now, last: now, touch: now })
    }
  }

  const finishStep = (sessionID: string, k: string, ev: AnyEvent, meta: StepMeta) => {
    const d = ev.data ?? {}
    // Output + Reasoning: alles, was das Modell generiert hat.
    const tokens = Number(d.tokens?.output ?? 0) + Number(d.tokens?.reasoning ?? 0)
    const deltas = deltaTimes.get(k)
    deltaTimes.delete(k)
    const endServer = Number(ev.created ?? 0)
    let ms = 0
    if (opts.window === "total") {
      // Gesamter Call inkl. Latenz bis zum ersten Token (Server-Felder, präzise).
      ms = endServer - meta.startedData
    } else if (deltas && deltas.last > deltas.first) {
      // Streaming-Modell: Live-Ankunftszeiten der Deltas — unbeeindruckt vom
      // Flush-Rhythmus der durable Events.
      ms = deltas.last - deltas.first + CHUNK_MS
    } else {
      // Non-Streaming-Modell (keine Deltas): Dauer des ganzen Calls.
      ms = endServer - meta.startedData
    }
    pushStep(sessionID, meta.modelKey, d.tokens as Record<string, number> | undefined, tokens, ms, meta.agent)
  }

  const stepEnded = (ev: AnyEvent) => {
    const d = ev.data ?? {}
    const sessionID = String(d.sessionID ?? "")
    const messageID = String(d.assistantMessageID ?? "")
    const k = stepKey(sessionID, messageID)
    const meta = stepMeta.get(k)
    if (meta) {
      stepMeta.delete(k)
      finishStep(sessionID, k, ev, meta)
      sweep()
      return
    }
    // step.started noch nicht geflusht. Streaming-Steps mit bekanntem Session-Modell
    // OPTIMISTISCH verrechnen — Modellwechsel mitten in einer Ausführung kommt
    // praktisch nicht vor, und so aktualisiert die Anzeige ohne Flush-Wartezeit.
    const deltas = deltaTimes.get(k)
    const known = lastModelOfSession.get(sessionID)
    if (opts.window !== "total" && deltas && deltas.last > deltas.first && known && models.has(known)) {
      deltaTimes.delete(k)
      finishedSteps.set(k, Date.now())
      const tokens = Number(d.tokens?.output ?? 0) + Number(d.tokens?.reasoning ?? 0)
      pushStep(
        sessionID,
        known,
        d.tokens as Record<string, number> | undefined,
        tokens,
        deltas.last - deltas.first + CHUNK_MS,
        "",
      )
      sweep()
      return
    }
    // Sonst zur Nachverarbeitung einreihen; stepStarted holt den Eintrag ab.
    pendingEnds.set(k, { ev, touch: Date.now() })
    sweep()
  }

  // Sicht: je Modell Rolling-Ø + Verlauf + Session-Zeilen, Gesamt-Ø
  // token-gewichtet, laufende Tasks/Streams. totalHist für die Sparkline.
  const streamIds = (): Set<string> => {
    const streamingSids = new Set<string>()
    for (const k of stepMeta.keys()) streamingSids.add(k.slice(0, k.lastIndexOf(":")))
    return streamingSids
  }

  // Session-Sicht für die Desktop-Pill/das Popover: eigener Rolling-Ø,
  // Streaming-Flag, akkumulierter Token-Verbrauch und Messverlauf DIESER
  // Session. Die TUI-Fußzeile nutzt sie (noch) nicht — Logik bleibt aber
  // identisch zur GUI gehalten.
  const sessionView = (
    sessionID: string,
  ): {
    sessionID: string
    modelKey: string
    avg: number // -1 = noch kein Messwert
    streaming: boolean
    running: boolean
    agent: string
    tokensIn: number
    tokensOut: number
    tokensReasoning: number
    hist: HistPoint[]
  } | undefined => {
    const s = sessions.get(sessionID)
    if (!s) return undefined
    const t = s.steps.reduce((a, x) => a + x.tokens, 0)
    const d = s.steps.reduce((a, x) => a + x.ms, 0)
    return {
      sessionID,
      modelKey: s.modelKey,
      avg: s.steps.length === 0 ? -1 : d > 0 ? (t / d) * 1000 : 0,
      streaming: streamIds().has(sessionID),
      running: executions.has(sessionID),
      agent: s.agent,
      tokensIn: s.tokensIn,
      tokensOut: s.tokensOut,
      tokensReasoning: s.tokensReasoning,
      hist: s.hist,
    }
  }

  // Familien-Sicht (Desktop): die geroutete Session + ihre Subagent-Sessions —
  // token-gewichteter Ø, Streaming-Flag, Verbrauchssummen, gemischter Verlauf
  // und je Mitglied eine Zeile. Die GUI reicht childIDs (aus parentID-Daten)
  // nach; der Tracker kennt Eltern-Beziehungen nicht selbst. Genau das schließt
  // die Lücke „Haupt-Agent wartet nur auf einen Subagenten → die Pill zeigte
  // nichts“: die Subagent-Werte fließen jetzt in die Anzeige ein.
  const familySummary = (
    sessionID: string,
    childIDs: string[],
  ): {
    sessionID: string
    avg: number // -1 = es gab noch keinen Messwert
    hasData: boolean
    streaming: boolean
    running: boolean
    tokensIn: number
    tokensOut: number
    tokensReasoning: number
    hist: HistPoint[]
    members: Array<{
      sessionID: string
      agent: string
      avg: number
      tokens: { in: number; out: number; reasoning: number }
      running: boolean
      streaming: boolean
    }>
  } => {
    const ids = [sessionID, ...childIDs.filter((c) => c && c !== sessionID)]
    const members: Array<{ id: string; s: SessionEntry }> = []
    for (const id of ids) {
      const s = sessions.get(id)
      if (s) members.push({ id, s })
    }
    const streamingIds = streamIds()
    const streaming = members.some((m) => streamingIds.has(m.id))
    const running = ids.some((id) => executions.has(id))
    let sumTokens = 0
    let sumMs = 0
    let tokensIn = 0
    let tokensOut = 0
    let tokensReasoning = 0
    const points: HistPoint[] = []
    const rows: Array<{
      sessionID: string
      agent: string
      avg: number
      tokens: { in: number; out: number; reasoning: number }
      running: boolean
      streaming: boolean
    }> = []
    for (const m of members) {
      const st = m.s.steps.reduce((a, x) => a + x.tokens, 0)
      const sm = m.s.steps.reduce((a, x) => a + x.ms, 0)
      sumTokens += st
      sumMs += sm
      tokensIn += m.s.tokensIn
      tokensOut += m.s.tokensOut
      tokensReasoning += m.s.tokensReasoning
      points.push(...m.s.hist)
      rows.push({
        sessionID: m.id,
        agent: m.s.agent,
        avg: m.s.steps.length === 0 ? -1 : sm > 0 ? (st / sm) * 1000 : 0,
        tokens: { in: m.s.tokensIn, out: m.s.tokensOut, reasoning: m.s.tokensReasoning },
        running: executions.has(m.id),
        streaming: streamingIds.has(m.id),
      })
    }
    rows.sort(
      (a, b) =>
        Number(b.streaming) - Number(a.streaming) || Number(b.running) - Number(a.running),
    )
    points.sort((a, b) => a.at - b.at)
    let familySpanStart = Number.POSITIVE_INFINITY
    for (const m of members) {
      if (m.s && m.s.hist.length > 0) familySpanStart = Math.min(familySpanStart, m.s.hist[0].at)
      const coldData = cold[m.id]
      if (coldData && coldData.created > 0) familySpanStart = Math.min(familySpanStart, coldData.created)
    }
    const generatedTotal = tokensOut + tokensReasoning
    const familyAvgCold =
      members.length > 0 && generatedTotal > 0 && Number.isFinite(familySpanStart)
        ? generatedTotal / Math.max(1, (Date.now() - familySpanStart) / 1000)
        : 0
    const hasAny = members.length > 0 && (sumMs > 0 || generatedTotal > 0)
    return {
      sessionID,
      avg: sumMs > 0 ? (sumTokens / sumMs) * 1000 : hasAny && familyAvgCold > 0 ? familyAvgCold : members.length > 0 ? -1 : 0,
      hasData: hasAny,
      streaming,
      running,
      tokensIn,
      tokensOut,
      tokensReasoning,
      hist: points,
      members: rows,
    }
  }

  const compute = (limit: number): View => {
    const streamingSids = streamIds()
    const rows: ModelRow[] = []
    let sumTokens = 0
    let sumMs = 0
    const merged: HistPoint[] = []
    for (const [key, m] of models) {
      if (m.steps.length === 0) continue
      const t = m.steps.reduce((a, s) => a + s.tokens, 0)
      const d = m.steps.reduce((a, s) => a + s.ms, 0)
      sumTokens += t
      sumMs += d
      merged.push(...m.hist)
      // Session-Zeilen: alle Sessions dieses Modells, laufende zuerst.
      const sessRows: SessionRow[] = []
      for (const [sid, s] of sessions) {
        if (s.modelKey !== key) continue
        const running = executions.has(sid)
        if (s.steps.length === 0 && !running) continue
        const st = s.steps.reduce((a, x) => a + x.tokens, 0)
        const sm = s.steps.reduce((a, x) => a + x.ms, 0)
        sessRows.push({
          sessionID: sid,
          avg: s.steps.length === 0 ? -1 : sm > 0 ? (st / sm) * 1000 : 0,
          agent: s.agent,
          running,
          streaming: streamingSids.has(sid),
          lastAt: s.lastAt,
        })
      }
      sessRows.sort(
        (a, b) =>
          Number(b.running) - Number(a.running) ||
          Number(b.streaming) - Number(a.streaming) ||
          b.lastAt - a.lastAt,
      )
      rows.push({
        key,
        providerID: m.providerID,
        modelID: m.modelID,
        avg: d > 0 ? (t / d) * 1000 : 0,
        tasks: 0,
        streaming: false,
        lastAt: m.lastAt,
        hist: m.hist,
        sessions: sessRows.slice(0, SESSION_ROWS_MAX),
      })
    }
    for (const key of executions.values()) {
      if (!key) continue
      const row = rows.find((r) => r.key === key)
      if (row) row.tasks += 1
    }
    for (const meta of stepMeta.values()) {
      const row = rows.find((r) => r.key === meta.modelKey)
      if (row) row.streaming = true
    }
    rows.sort((a, b) => b.lastAt - a.lastAt)
    merged.sort((a, b) => a.at - b.at)
    return {
      has: rows.length > 0,
      total: sumMs > 0 ? (sumTokens / sumMs) * 1000 : 0,
      running: executions.size,
      streaming: stepMeta.size > 0,
      hidden: Math.max(0, rows.length - limit),
      models: rows.slice(0, limit),
      totalHist: merged.slice(-HIST_MAX),
      streamingSids,
    }
  }

  return { execStarted, execEnded, stepStarted, delta, stepEnded, compute, sessionView, familySummary }
}

// Unicode-Block-Sparkline aus tok/s-Werten (ältester → neuester Schritt).
const BARS = "▁▂▃▄▅▆▇█"
const sparkline = (hist: number[]): string => {
  if (hist.length < 2) return ""
  const min = Math.min(...hist)
  const max = Math.max(...hist)
  const span = max - min
  return hist
    .map((v) => BARS[Math.max(0, Math.min(7, Math.round(span > 0 ? ((v - min) / span) * 7 : 3.5)))])
    .join("")
}

// Doppel-Registrierung verhindern: OpenCode lädt die TUI-Datei zweimal
// (einmal über die Config-Liste, einmal über die Verzeichnis-Entdeckung),
// was die Fußzeile doppelt zeichnet. Slots also nur einmal je Prozess.
const GLOBAL_KEY = "__overAllTokenSpeedCliSlotsInstalled"
type SlotStore = { unregisters: Array<() => void> }

export default Plugin.define({
  id: "M-BSquared.overall-token-speed.cli",
  async setup(context) {
    const contextOpts = (context.options ?? {}) as TuiOptions
    const fileOpts = await readOptions()
    const OPT: TuiOptions = { ...fileOpts, ...contextOpts }

    // Rolling-Fenster: je Modell die letzten N Steps (Standard 5).
    const STEPS = typeof OPT.steps === "number" && OPT.steps >= 1 ? Math.floor(OPT.steps) : 5
    // Zeitfenster je Step: "generation" (ab erstem Token, Standard) oder
    // "total" (inkl. Latenz bis zum ersten Token).
    const WINDOW: "generation" | "total" = OPT.window === "total" ? "total" : "generation"
    // Dezimalstellen der tok/s-Werte (Standard 1).
    const DIGITS = typeof OPT.digits === "number" && OPT.digits >= 0 && OPT.digits <= 3 ? Math.floor(OPT.digits) : 1
    // Max. Modell-Einträge in der Fußzeile (Standard 2, Rest als +N).
    const MODELS_LIMIT = typeof OPT.models === "number" && OPT.models >= 1 ? Math.floor(OPT.models) : 2
    // Sparkline hinter dem Wert (Standard an); "sparkline": false schaltet sie aus.
    const SPARKLINE = OPT.sparkline !== false
    // Wie viele der letzten Steps die Fußzeilen-Sparkline zeigt.
    const SPARK_STEPS = 8
    // Mindestfilter gegen Messrauschen bei Mini-Steps.
    const MIN_MS = typeof OPT.minMs === "number" && OPT.minMs >= 0 ? OPT.minMs : 200
    const MIN_TOKENS = typeof OPT.minTokens === "number" && OPT.minTokens >= 0 ? OPT.minTokens : 5
    // Speed-Töne wie im Desktop: unter slowBelow = rot, unter midBelow = amber.
    const SLOW_BELOW = typeof OPT.slowBelow === "number" && OPT.slowBelow >= 0 ? OPT.slowBelow : 15
    const MID_BELOW = typeof OPT.midBelow === "number" && OPT.midBelow >= 0 ? OPT.midBelow : 40
    const toneOf = (avg: number): "fast" | "mid" | "slow" | undefined => {
      if (!(avg > 0)) return undefined
      if (avg < SLOW_BELOW) return "slow"
      if (avg < MID_BELOW) return "mid"
      return "fast"
    }
    const TONE_FG: Record<string, string> = {
      slow: "#FF928A",
      mid: "#FFC478",
    }
    const DEBUG = OPT.debug === true
    const say = (message: string) => {
      if (DEBUG) console.log(`[overall-token-speed] ${message}`)
    }

    const tracker = makeTracker({
      window: WINDOW,
      steps: STEPS,
      minMs: MIN_MS,
      minTokens: MIN_TOKENS,
      sessionTtlMs: Math.max(30, 30) * 60_000,
    })

    const [state, updateState] = context.storage.store("overall-token-speed", {
      initial: {
        has: false,
        total: 0,
        running: 0,
        streaming: false,
        hidden: 0,
        spark: "",
        models: [] as Array<{ modelID: string; avg: number }>,
      },
    })

    const push = () => {
      const v = tracker.compute(MODELS_LIMIT)
      updateState((draft) => {
        draft.has = v.has
        draft.total = v.total
        draft.running = v.running
        draft.streaming = v.streaming
        draft.hidden = v.hidden
        draft.spark = SPARKLINE ? sparkline(v.totalHist.slice(-SPARK_STEPS).map((p) => p.tps)) : ""
        draft.models = v.models.map((m) => ({ modelID: m.modelID, avg: m.avg }))
      })
    }

    // Event-Stream des Servers: alle Sessions/Aufgaben, auch Subagents.
    // Delta-Events sind hochfrequent, schreiben aber nur still in die Tracker-Maps.
    const offs = [
      context.data.on("session.execution.started", (event) => {
        tracker.execStarted(String((event as AnyEvent).data?.sessionID ?? ""))
        push()
      }),
      context.data.on("session.execution.succeeded", (event) => {
        tracker.execEnded(String((event as AnyEvent).data?.sessionID ?? ""))
        push()
      }),
      context.data.on("session.execution.failed", (event) => {
        tracker.execEnded(String((event as AnyEvent).data?.sessionID ?? ""))
        push()
      }),
      context.data.on("session.execution.interrupted", (event) => {
        tracker.execEnded(String((event as AnyEvent).data?.sessionID ?? ""))
        push()
      }),
      context.data.on("session.step.started", (event) => {
        tracker.stepStarted(event as AnyEvent)
        push()
      }),
      context.data.on("session.text.delta", (event) => {
        tracker.delta(event as AnyEvent)
      }),
      context.data.on("session.reasoning.delta", (event) => {
        tracker.delta(event as AnyEvent)
      }),
      context.data.on("session.tool.input.delta", (event) => {
        tracker.delta(event as AnyEvent)
      }),
      context.data.on("session.step.ended", (event) => {
        tracker.stepEnded(event as AnyEvent)
        push()
        if (DEBUG) {
          const v = tracker.compute(MODELS_LIMIT)
          say(`step beendet — Ø gesamt ${v.total.toFixed(1)} tok/s, laufend=${v.running}`)
        }
      }),
      context.data.on("session.step.failed", (event) => {
        tracker.stepEnded(event as AnyEvent)
        push()
      }),
    ]

    say(`TUI geladen (steps=${STEPS}, window=${WINDOW}, digits=${DIGITS}, models=${MODELS_LIMIT}, sparkline=${SPARKLINE})`)

    // Kompakter Modellname für die Fußzeile: erste zwei Bindestrich-Segmente
    // ("glm-5.3-nvfp4" → "glm-5.3"). Bei Kollisionen der volle Name.
    const shortName = (modelID: string, all: Array<{ modelID: string }>): string => {
      const short = modelID.split("-").slice(0, 2).join("-")
      const same = all.filter((m) => m.modelID.split("-").slice(0, 2).join("-") === short).length
      return same > 1 ? modelID : short
    }

    const render = () => {
      const s = state as unknown as {
        has: boolean
        total: number
        running: number
        spark: string
        hidden: number
        models: Array<{ modelID: string; avg: number }>
      }
      if (!s.has) return null
      const parts: string[] = []
      const spark = s.spark ? ` ${s.spark}` : ""
      if (s.models.length > 1) {
        // Gesamt-Ø zuerst (mit Einheit + Sparkline), dann je Modell Kurzname + Wert.
        parts.push(`⚡ Ø ${s.total.toFixed(DIGITS)} tok/s${spark}`)
        for (const m of s.models) parts.push(`${shortName(m.modelID, s.models)} ${m.avg.toFixed(DIGITS)}`)
        if (s.hidden > 0) parts.push(`+${s.hidden}`)
      } else if (s.models.length === 1) {
        const m = s.models[0]
        parts.push(`⚡ ${shortName(m.modelID, s.models)} ${m.avg.toFixed(DIGITS)} tok/s${spark}`)
      } else {
        parts.push(`⚡ ${s.total.toFixed(DIGITS)} tok/s`)
      }
      // Läuft etwas: Speed-Ton (rot/amber/Grundfarbe); im Leerlauf dimmed.
      if (s.running > 0 || s.streaming) {
        const tone = toneOf(s.total)
        const fg = tone && TONE_FG[tone] ? TONE_FG[tone] : context.theme.text.base
        return <text fg={fg}>{parts.join(" · ")}</text>
      }
      return (
        <text fg={context.theme.text.muted}>{parts.join(" · ")}</text>
      )
    }

    const previous = (globalThis as unknown as Record<string, SlotStore | undefined>)[GLOBAL_KEY]
    if (previous) {
      // Doppel-Instanz: diese zweite lädt nur still (kein doppelter Footer).
      return () => {
        for (const off of offs) off()
      }
    }

    const slots = [
      context.ui.slot({ prepend: "prompt.footer.status", render }),
      context.ui.slot({ prepend: "home.footer.status", render }),
    ]
    const store: SlotStore = {
      unregisters: slots.map((unregister) => () => unregister()),
    }
    ;(globalThis as unknown as Record<string, SlotStore | undefined>)[GLOBAL_KEY] = store

    return () => {
      for (const off of offs) off()
      ;(globalThis as unknown as Record<string, SlotStore | undefined>)[GLOBAL_KEY] = undefined
      for (const off of store.unregisters) off()
    }
  },
})

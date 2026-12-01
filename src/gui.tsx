import { Schema } from "effect"
import { Plugin, ComposerPill, ComposerPillView, Ipc, Style, createKeyed } from "@opencode/plugin/gui"
import { For, Show, createSignal, onCleanup } from "solid-js"
import { Families } from "../rpc"
import gaugeIcon from "./icons/gauge.svg?raw"
import pulseIcon from "./icons/pulse.svg?raw"
import chartIcon from "./icons/chart.svg?raw"
import backIcon from "./icons/back.svg?raw"
import downIcon from "./icons/down.svg?raw"
import upIcon from "./icons/up.svg?raw"

// ─────────────────────────────────────────────────────────────────────────────
// OverAllTokenSpeed — Ø Tokens/Sekunde aller laufenden Modelle/Aufgaben als
// ComposerPill: in der Reihe ÜBER dem Composer (neben Background-Work- und
// Skill-Pills, z. B. dem "Skills"-Button). Wie bei OverAllCosts Pill-Modus
// klickt man die Pill und bekommt DAS VOLLE CARD-POPUP (hier als eigener
// `menu`-Popover-Inhalt — der Host besitzt Rahmen/Positionierung/Schließen):
//   · Kopf: Gauge + "Token Speed" + "N aktiv"
//   · DER GRAPH immer sichtbar: tok/s über Zeit (30 min, Linie je Modell,
//     Legende über die Modell-Zeilen)
//   · Je Modell eine Zeile: Farb-Punkt zur Graph-Linie, LED wenn streamt,
//     Name, ×N Sessions, Ø tok/s — Klick → Session-Tabelle (mit Zurück)
//   · Session-Tabelle: jede Session mit Titel, eigenem tok/s, Status
//
// Messung (pro Model-Call = "Step"):
//   tok/s = (output- + reasoning-Tokens) / Generierungsdauer
//   Dauer bei Streaming-Modellen aus den LIVE-Delta-Events (text/reasoning/
//   tool-input), denn die durable Events (step.started/first-token) werden vom
//   Server teils mit Sekunden- bis Minuten-Verzögerung geflusht — ihre
//   Zeitstempel sind für die Generierungsdauer unbrauchbar. Ohne Deltas
//   (Non-Streaming-Modell) Fallback: step.ended.created - data.started.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Geschwindigkeits-Tracker (identisch zur TUI-Logik) ──────────────────────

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
  // Session-Tabelle, damit Subagent-Sessions sichtbar sind.
  agent: string
  // Verbrauch der Session (in/out/reasoning) — akkumuliert aus JEDEM
  // Step-Ende-Event, auch aus Steps, die der tok/s-Rauschenfilter aussortiert.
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
  running: boolean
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
const SESSION_TTL_MS = 30 * 60_000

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
    pushStep(sessionID, meta.modelKey, d.tokens, tokens, ms, meta.agent)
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
  // token-gewichtet, laufende Tasks/Streams.
  const streamIds = (): Set<string> => {
    const streamingSids = new Set<string>()
    for (const k of stepMeta.keys()) streamingSids.add(k.slice(0, k.lastIndexOf(":")))
    return streamingSids
  }

  // Session-Sicht für die Pill/das Popover: eigener Rolling-Ø, Streaming-Flag,
  // akkumulierter Token-Verbrauch und Messverlauf DIESER Session.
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
  // und je Mitglied eine Zeile. Mitglieder, die der eigene Event-Tracker nie
  // gesehen hat (Reload-Verlust), werden per COLD-Daten des SERVER-RPC
  // mitgezählt — Tokens exakt (Server-DB), die Spanne liefert einen
  // Ende-zu-Ende-Ø. Die GUI reicht childIDs + cold-Daten nach.
  const familySummary = (
    sessionID: string,
    childIDs: string[],
    cold: Record<
      string,
      {
        tokens: { in: number; out: number; reasoning: number }
        created: number
        updated: number
        busy?: number
      }
    > = {},
  ): {
    sessionID: string
    avg: number // -1 = es gab noch keinen Messwert
    hasData: boolean
    hasRuntime: boolean
    tokensAll: number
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
      cold: boolean
      tokens: { in: number; out: number; reasoning: number }
      running: boolean
      streaming: boolean
    }>
  } => {
    const ids = [sessionID, ...childIDs.filter((c) => c && c !== sessionID)]
    const members: Array<{ id: string; s: SessionEntry | undefined }> = []
    for (const id of ids) {
      const s = sessions.get(id)
      const hasCold = !!(cold[id] && (cold[id].tokens.in || cold[id].tokens.out || cold[id].tokens.reasoning))
      if (s || hasCold) members.push({ id, s })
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
      cold: boolean
      tokens: { in: number; out: number; reasoning: number }
      running: boolean
      streaming: boolean
    }> = []
    for (const m of members) {
      const runtime = m.s
      const coldData = cold[m.id]
      if (runtime) {
        const st = runtime.steps.reduce((a, x) => a + x.tokens, 0)
        const sm = runtime.steps.reduce((a, x) => a + x.ms, 0)
        sumTokens += st
        sumMs += sm
        tokensIn += runtime.tokensIn
        tokensOut += runtime.tokensOut
        tokensReasoning += runtime.tokensReasoning
        points.push(...runtime.hist)
        rows.push({
          sessionID: m.id,
          agent: runtime.agent,
          avg: runtime.steps.length === 0 ? -1 : sm > 0 ? (st / sm) * 1000 : 0,
          cold: false,
          tokens: { in: runtime.tokensIn, out: runtime.tokensOut, reasoning: runtime.tokensReasoning },
          running: executions.has(m.id),
          streaming: streamingIds.has(m.id),
        })
      } else if (coldData) {
        // Cold-Mitglied: der Tracker hat diese Session nie live gesehen (Reload-
        // Verlust) — Tokens kommen exakt aus der Server-DB, der Ø ist eine
        // End-zu-Ende-Schätzung über die Session-Spanne.
        tokensIn += coldData.tokens.in
        tokensOut += coldData.tokens.out
        tokensReasoning += coldData.tokens.reasoning
        const spanMin = Math.max(0.05, (Date.now() - (coldData.created || Date.now())) / 60_000)
        const generated = coldData.tokens.out + coldData.tokens.reasoning
        rows.push({
          sessionID: m.id,
          agent: "",
          avg: generated > 0 ? generated / (spanMin * 60) : 0,
          cold: true,
          tokens: { in: coldData.tokens.in, out: coldData.tokens.out, reasoning: coldData.tokens.reasoning },
          running: false,
          streaming: false,
        })
      }
    }
    rows.sort(
      (a, b) =>
        Number(b.streaming) - Number(a.streaming) || Number(b.running) - Number(a.running),
    )
    points.sort((a, b) => a.at - b.at)
    // Familien-Durchschnitt, wenn die Runtime keine kompletten Steps hat
    // (kalt geladenes Fenster): generierte Tokens / Spanne seit der ältesten
    // Session der Familie — End-zu-Ende-Schätzung, dafür nie „nichts“.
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
      // Runtime-Messwerte vorhanden (echte tok/s) oder nur Cold-Daten?
      hasRuntime: sumMs > 0,
      // Akkumulierte Familien-Tokens (runtime Σ + cold-Mitglieder) für
      // den Cold-Fall-Anzeig: "X Tokens" statt eine irreführende tok/s-Zahl.
      tokensAll: tokensIn + tokensOut + tokensReasoning,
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
        running: false,
        lastAt: m.lastAt,
        hist: m.hist,
        sessions: sessRows.slice(0, SESSION_ROWS_MAX),
      })
    }
      for (const key of executions.values()) {
      if (!key) continue
      const rowsForKey = rows.filter((r) => r.key === key)
      for (const row of rowsForKey) row.tasks += 1
    }
    for (const key of executions.values()) {
      if (!key) continue
      for (const row of rows) {
        if (row.key === key) row.running = true
      }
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

  // Historie dauerhaft archivieren: dump() sammelt die Ringe + Verläufe für
  // die Persistenz (localStorage), restore() füllt sie nach einem Reload
  // wieder ein — so bleibt der Verlauf über Neustarts und Reloads erhalten.
  const dump = () => ({
    models: [...models.entries()].map(([key, m]) => ({
      key,
      providerID: m.providerID,
      modelID: m.modelID,
      steps: m.steps.slice(),
      hist: m.hist.slice(),
      lastAt: m.lastAt,
    })),
    sessions: [...sessions.entries()].map(([sid, s]) => ({
      sessionID: s.sessionID,
      modelKey: s.modelKey,
      steps: s.steps.slice(),
      hist: s.hist.slice(),
      agent: s.agent,
      tokensIn: s.tokensIn,
      tokensOut: s.tokensOut,
      tokensReasoning: s.tokensReasoning,
      lastAt: s.lastAt,
    })),
  })
  const isStep = (v: any): v is SpeedStep => !!v && typeof v.tokens === "number" && typeof v.ms === "number"
  const isPoint = (v: any): v is HistPoint => !!v && typeof v.at === "number" && typeof v.tps === "number"
  const restore = (
    data: {
      models?: Array<Record<string, any>>
      sessions?: Array<Record<string, any>>
    } | undefined,
  ) => {
    if (!data) return
    try {
      if (Array.isArray(data.models)) {
        for (const m of data.models) {
          if (!m?.key || !m.modelID) continue
          const key = String(m.key)
          if (models.has(key)) continue
          models.set(key, {
            providerID: String(m.providerID ?? "?"),
            modelID: String(m.modelID ?? "?"),
            steps: (Array.isArray(m.steps) ? m.steps : []).filter(isStep).slice(-opts.steps),
            hist: (Array.isArray(m.hist) ? m.hist : []).filter(isPoint).slice(-HIST_MAX),
            lastAt: Number(m.lastAt ?? 0),
          })
        }
      }
      if (Array.isArray(data.sessions)) {
        for (const s of data.sessions) {
          if (!s?.sessionID || sessions.has(s.sessionID)) continue
          sessions.set(String(s.sessionID), {
            sessionID: String(s.sessionID),
            modelKey: String(s.modelKey ?? "?"),
            steps: (Array.isArray(s.steps) ? s.steps : []).filter(isStep).slice(-opts.steps),
            hist: (Array.isArray(s.hist) ? s.hist : []).filter(isPoint).slice(-HIST_MAX),
            agent: String(s.agent ?? ""),
            tokensIn: Number(s.tokensIn ?? 0),
            tokensOut: Number(s.tokensOut ?? 0),
            tokensReasoning: Number(s.tokensReasoning ?? 0),
            lastAt: Number(s.lastAt ?? 0),
          })
        }
      }
    } catch {
      /* kaputte Persistenz — ignorieren */
    }
  }

  return { execStarted, execEnded, stepStarted, delta, stepEnded, compute, sessionView, familySummary, dump, restore }
}

// ─── Graph: tok/s über Zeit (letzte 30 Minuten, eine Farbe je Modell) ─────────

const GRAPH_W = 420
const GRAPH_H = 150
const GRAPH_PAD = { l: 12, r: 12, t: 18, b: 18 }
const PALETTE = ["#7ee7a3", "#6cb8ff", "#f0a35e", "#c792ea", "#ff7b9c", "#9fb3c8"]

// Kompakte Token-Zahl für die Verbrauchszeile (B/M/k).
const fmtTok = (n: number): string => {
  if (!Number.isFinite(n)) return "0"
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(n < 10_000 ? 1 : 0)}k`
  return String(Math.round(n))
}

// Diagnose-Kanal (Option "debug": true): Das Fenster misst Popover-/Graph-Geometrie
// und schickt Log-Zeilen an den Main-Prozess; dort landen sie in einer Datei —
// Vorbild: OverAllCost-Devlog.
const Devlog = Ipc.define({
  id: "M-BSquared.overall-token-speed.devlog",
  methods: { log: { input: Schema.String } },
})

// ─── Styles: Popover-Inhalt (Rahmen/Lage/Schließen besitzt der Host) ──────────

const css = `
.overalltokenspeed-popov {
  min-width: 0;
}
.overalltokenspeed-panel-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 10px;
  line-height: 14px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(240, 240, 244, 0.55);
  padding: 2px 0 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}
.overalltokenspeed-panel-head svg {
  flex: none;
  opacity: 0.9;
}
.overalltokenspeed-pop-running {
  margin-left: auto;
  text-transform: none;
  letter-spacing: 0.01em;
  color: rgba(240, 240, 244, 0.75);
  font-weight: 600;
}
.overalltokenspeed-popov {
  /* Der Host-Rahmen ist via Tailwind "w-80 p-1" FEST 320px breit (4px-Insets).
   width:100% füllt den Inhaltsbereich exakt (312px) — jede feste Breite würde
   überstehen (messbestätigt im Devlog). */
  width: 100%;
  min-width: 0;
}
.overalltokenspeed-popov svg.overalltokenspeed-chart {
  display: block;
  width: 100%;
  height: auto;
  padding-top: 8px;
}
.overalltokenspeed-graph-empty {
  opacity: 0.6;
  font-size: 11px;
  padding: 12px 0 8px;
}
/* Scope-Toggle unter dem Graphen (Overall-Ø ein-/ausblenden). */
.overalltokenspeed-scope-toggle {
  appearance: none;
  background: transparent;
  border: none;
  color: rgba(240, 240, 244, 0.6);
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  line-height: 14px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  font-family: inherit;
  padding: 5px 4px;
  border-radius: 7px;
  width: 100%;
  text-align: left;
}
.overalltokenspeed-scope-toggle svg {
  flex: none;
  opacity: 0.8;
}
.overalltokenspeed-scope-toggle:hover {
  background: rgba(255, 255, 255, 0.06);
  color: rgb(240, 240, 244);
}
/* Verbrauchszeile (Session-Scope): in/out/reasoning + Σ. */
.overalltokenspeed-token-row {
  display: flex;
  align-items: baseline;
  gap: 14px;
  padding: 5px 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}
.overalltokenspeed-session-cell {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.overalltokenspeed-agent {
  flex: none;
  font-size: 8.5px;
  line-height: 12px;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(126, 231, 163, 0.12);
  border: 1px solid rgba(126, 231, 163, 0.28);
  color: rgba(184, 240, 203, 0.9);
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.overalltokenspeed-token-lbl {
  opacity: 0.5;
  margin-right: 4px;
  font-size: 10px;
}
.overalltokenspeed-token--sum {
  margin-left: auto;
  font-weight: 600;
}
/* Session-Kennzeichnung am Graph-Kopf. */
.overalltokenspeed-graph-model {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  text-transform: none;
  letter-spacing: 0.01em;
  color: rgba(240, 240, 244, 0.75);
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Modell-Zeilen im Popover: Farbpunkt zur Graph-Linie + LED + Ø. */
.overalltokenspeed-pop-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 4px;
  cursor: default;
  border-radius: 7px;
}
.overalltokenspeed-pop-row + .overalltokenspeed-pop-row {
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.overalltokenspeed-pop-row--click {
  cursor: pointer;
}
.overalltokenspeed-pop-row--click:hover {
  background: rgba(255, 255, 255, 0.06);
}
.overalltokenspeed-chip {
  width: 9px;
  height: 9px;
  border-radius: 3px;
  flex: none;
  box-shadow: 0 0 3px 0.5px rgba(255, 255, 255, 0.15);
}
.overalltokenspeed-pop-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.overalltokenspeed-tasks {
  font-size: 10px;
  line-height: 12px;
  opacity: 0.6;
  font-variant-numeric: tabular-nums;
}
.overalltokenspeed-pop-val {
  margin-left: auto;
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  white-space: nowrap;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0;
}
.overalltokenspeed-val-avg {
  font-weight: 700;
}
.overalltokenspeed-val-peak {
  opacity: 0.6;
  font-weight: 500;
  font-size: 9.5px;
  line-height: 12px;
}
.overalltokenspeed-unit {
  opacity: 0.55;
  font-weight: 400;
  margin-left: 4px;
  font-size: 10px;
}
.overalltokenspeed-pop-more {
  opacity: 0.6;
  font-size: 10px;
  padding: 5px 4px 1px;
}
/* Zurück-Zeile der Session-Tabelle. */
.overalltokenspeed-back {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 4px 6px;
  cursor: pointer;
  text-transform: none;
  letter-spacing: 0.01em;
  color: rgba(240, 240, 244, 0.75);
  font-size: 12px;
  border-radius: 7px;
}
.overalltokenspeed-back:hover {
  background: rgba(255, 255, 255, 0.06);
  color: rgb(240, 240, 244);
}
.overalltokenspeed-back svg {
  flex: none;
  opacity: 0.8;
}
/* Session-Tabelle. */
.overalltokenspeed-table-head {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 78px 96px;
  gap: 10px;
  align-items: center;
  font-size: 10px;
  line-height: 14px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: rgba(240, 240, 244, 0.5);
  padding: 4px 0 6px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}
.overalltokenspeed-table-head .overalltokenspeed-col-val,
.overalltokenspeed-table-head .overalltokenspeed-col-status {
  text-align: right;
}
.overalltokenspeed-table-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 78px 96px;
  gap: 10px;
  align-items: center;
  padding: 6px 0;
}
.overalltokenspeed-table-row + .overalltokenspeed-table-row {
  border-top: 1px solid rgba(255, 255, 255, 0.07);
}
.overalltokenspeed-session-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  opacity: 0.92;
}
.overalltokenspeed-table-row .overalltokenspeed-col-val {
  text-align: right;
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}
.overalltokenspeed-col-status {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  font-size: 11px;
  opacity: 0.85;
}
.overalltokenspeed-col-status .overalltokenspeed-state {
  opacity: 0.65;
}
/* "Läuft"-LED: leuchtet (Glow) und atmet weich — kein transform-Scale. */
.overalltokenspeed-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: rgb(126, 231, 163);
  flex: none;
}
/* "Läuft"-LED: leuchtet (Glow) und atmet weich — kein transform-Scale. */
.overalltokenspeed-dot--live {
  background: rgb(148, 240, 184);
  animation: overalltokenspeed-pulse 1.8s ease-in-out infinite;
  will-change: box-shadow, opacity;
}
.overalltokenspeed-dot--dim {
  background: rgba(240, 240, 244, 0.35);
}
.overalltokenspeed-dot--dim--live {
  background: rgba(240, 240, 244, 0.35);
  animation: overalltokenspeed-pulse 1.8s ease-in-out infinite;
}
/* Speed-Töne: rot = langsam, amber = mittel, grün = schnell (Defaults per
   Options fast anpassbar). LED + Wert und der Pill-Ton folgen demselben Ton. */
.overalltokenspeed-dot--live--slow {
  background: rgb(255, 146, 138);
  animation-name: overalltokenspeed-pulse-slow;
}
.overalltokenspeed-dot--live--mid {
  background: rgb(255, 196, 120);
  animation-name: overalltokenspeed-pulse-mid;
}
.overalltokenspeed-dot--slow {
  background: rgba(255, 146, 138, 0.5);
}
.overalltokenspeed-dot--mid {
  background: rgba(255, 196, 120, 0.5);
}
@keyframes overalltokenspeed-pulse-slow {
  0%, 100% {
    opacity: 1;
    box-shadow:
      0 0 5px 1px rgba(255, 105, 97, 0.95),
      0 0 14px 3px rgba(255, 105, 97, 0.4);
  }
  50% {
    opacity: 0.6;
    box-shadow:
      0 0 3px 0.5px rgba(255, 105, 97, 0.45),
      0 0 8px 1.5px rgba(255, 105, 97, 0.18);
  }
}
@keyframes overalltokenspeed-pulse-mid {
  0%, 100% {
    opacity: 1;
    box-shadow:
      0 0 5px 1px rgba(255, 178, 82, 0.95),
      0 0 14px 3px rgba(255, 178, 82, 0.4);
  }
  50% {
    opacity: 0.6;
    box-shadow:
      0 0 3px 0.5px rgba(255, 178, 82, 0.45),
      0 0 8px 1.5px rgba(255, 178, 82, 0.18);
  }
}
.overalltokenspeed-val--slow {
  color: rgb(255, 146, 138);
}
.overalltokenspeed-val--mid {
  color: rgb(255, 196, 120);
}
@keyframes overalltokenspeed-pulse {
  0%, 100% {
    opacity: 1;
    box-shadow:
      0 0 5px 1px rgba(126, 231, 163, 0.95),
      0 0 14px 3px rgba(126, 231, 163, 0.4);
  }
  50% {
    opacity: 0.6;
    box-shadow:
      0 0 3px 0.5px rgba(126, 231, 163, 0.45),
      0 0 8px 1.5px rgba(126, 231, 163, 0.18);
  }
}
`

export default Plugin.define({
  icons: { gauge: gaugeIcon, pulse: pulseIcon, chart: chartIcon, back: backIcon, down: downIcon, up: upIcon },
  i18n: {
    en: {
      "speed.title": "Token Speed",
      "speed.more": "more models",
      "speed.summary.title": "Tokens per second — rolling average per model, all running tasks",
      "speed.pill.session.title": "tok/s of the current session",
      "speed.graph.title": "tok/s over time",
      "speed.graph.now": "now",
      "speed.graph.empty": "no measurements yet",
      "speed.back": "All models",
      "speed.scope.session": "Session",
      "speed.scope.show": "Show overall Ø",
      "speed.scope.hide": "Hide overall Ø",
      "speed.session": "Session",
      "speed.status": "Status",
      "speed.sessions": "sessions",
      "speed.state.streaming": "streaming",
      "speed.state.running": "running",
      "speed.state.idle": "idle",
      "speed.state.pending": "…",
      "speed.peak": "max",
      "speed.tokens.sum": "sum",
    },
    de: {
      "speed.title": "Token-Speed",
      "speed.more": "weitere Modelle",
      "speed.summary.title": "Tokens pro Sekunde — Rolling-Ø je Modell, alle laufenden Aufgaben",
      "speed.pill.session.title": "tok/s der aktuellen Session",
      "speed.graph.title": "tok/s über Zeit",
      "speed.graph.now": "jetzt",
      "speed.graph.empty": "noch keine Messwerte",
      "speed.back": "Alle Modelle",
      "speed.scope.session": "Session",
      "speed.scope.show": "Ø Overall zeigen",
      "speed.scope.hide": "Ø Overall ausblenden",
      "speed.session": "Session",
      "speed.status": "Status",
      "speed.sessions": "Sessions",
      "speed.state.streaming": "streamt",
      "speed.state.running": "läuft",
      "speed.state.idle": "inaktiv",
      "speed.state.pending": "…",
      "speed.peak": "max",
      "speed.tokens.sum": "Summe",
    },
    fr: {
      "speed.title": "Vitesse tokens",
      "speed.more": "autres modèles",
      "speed.summary.title": "Tokens par seconde — moyenne glissante par modèle, toutes les tâches en cours",
      "speed.pill.session.title": "tok/s de la session actuelle",
      "speed.graph.title": "tok/s dans le temps",
      "speed.graph.now": "maintenant",
      "speed.graph.empty": "aucune mesure pour l'instant",
      "speed.back": "Tous les modèles",
      "speed.scope.session": "Session",
      "speed.scope.show": "Afficher la moyenne globale",
      "speed.scope.hide": "Masquer la moyenne globale",
      "speed.session": "Session",
      "speed.status": "Statut",
      "speed.sessions": "sessions",
      "speed.state.streaming": "en streaming",
      "speed.state.running": "en cours",
      "speed.state.idle": "inactif",
      "speed.state.pending": "…",
      "speed.peak": "max",
      "speed.tokens.sum": "somme",
    },
    es: {
      "speed.title": "Velocidad tokens",
      "speed.more": "más modelos",
      "speed.summary.title": "Tokens por segundo — media móvil por modelo, todas las tareas en ejecución",
      "speed.pill.session.title": "tok/s de la sesión actual",
      "speed.graph.title": "tok/s a lo largo del tiempo",
      "speed.graph.now": "ahora",
      "speed.graph.empty": "aún sin mediciones",
      "speed.back": "Todos los modelos",
      "speed.scope.session": "Sesión",
      "speed.scope.show": "Mostrar media global",
      "speed.scope.hide": "Ocultar media global",
      "speed.session": "Sesión",
      "speed.status": "Estado",
      "speed.sessions": "sesiones",
      "speed.state.streaming": "en streaming",
      "speed.state.running": "en ejecución",
      "speed.state.idle": "inactivo",
      "speed.state.pending": "…",
      "speed.peak": "max",
      "speed.tokens.sum": "suma",
    },
  },
  setup(ctx) {
    // Alle Optionen an einem Ort (opencode.json → plugins[].options):
    const OPT = (ctx.options ?? {}) as {
      steps?: number
      window?: string
      digits?: number
      models?: number
      scope?: string
      subagents?: boolean
      language?: string
      graphMinutes?: number
      slowBelow?: number
      midBelow?: number
      minMs?: number
      minTokens?: number
      debug?: boolean
    }
    // Rolling-Fenster: je Modell die letzten N Steps (Standard 5).
    const STEPS = typeof OPT.steps === "number" && OPT.steps >= 1 ? Math.floor(OPT.steps) : 5
    // Zeitfenster je Step: "generation" (ab erstem Token, Standard) oder "total".
    const WINDOW: "generation" | "total" = OPT.window === "total" ? "total" : "generation"
    // Scope der Anzeige: "session" (Standard) zeigt tok/s der gerouteten Session
    // (Overall-Ø erst auf Klick unter dem Graphen); "overall" wie bisher alles.
    const SCOPE: "session" | "overall" = OPT.scope === "overall" ? "overall" : "session"
    // Subagent-Messung in der Gruppe der gerouteten Session (Familien-Scope) —
    // per "subagents": false abschaltbar.
    const SUBAGENTS = OPT.subagents !== false
    // Graph-Fenster in Minuten: wählbar, bestimmt zugleich wie weit die
    // Persistenz zurückreicht und wie lange Sessions in der Ansicht bleiben.
    const GRAPH_MINUTES =
      typeof OPT.graphMinutes === "number" && OPT.graphMinutes >= 1 ? Math.min(720, Math.floor(OPT.graphMinutes)) : 30
    // Dezimalstellen der tok/s-Werte (Standard 1).
    const DIGITS = typeof OPT.digits === "number" && OPT.digits >= 0 && OPT.digits <= 3 ? Math.floor(OPT.digits) : 1
    // Max. Modell-Zeilen in der Pill (Standard 6, Rest als "+ n weitere").
    const MODELS_LIMIT = typeof OPT.models === "number" && OPT.models >= 1 ? Math.floor(OPT.models) : 6
    // Mindestfilter gegen Messrauschen bei Mini-Steps.
    const MIN_MS = typeof OPT.minMs === "number" && OPT.minMs >= 0 ? OPT.minMs : 200
    const MIN_TOKENS = typeof OPT.minTokens === "number" && OPT.minTokens >= 0 ? OPT.minTokens : 5

    const fmt = (n: number) => n.toFixed(DIGITS)

    // UI-Sprache: "auto" folgt der App-Sprache (SDK-i18n), sonst en/de/fr/es
    // aus dem eigenen Wörterbuch — per Config "language" umschaltbar.
    const LANG = (["en", "de", "fr", "es"].includes(String(OPT.language ?? "auto"))
      ? String(OPT.language ?? "auto")
      : "auto") as "auto" | "en" | "de" | "fr" | "es"
    // UI-Wörterbuch für die Config-Sprachwahl (language: en|de|fr|es).
    // "auto" bleibt beim SDK-Fallback (App-Sprache).
    const MSG: Record<string, Record<string, string>> = {
      en: {
        "speed.title": "Token Speed",
        "speed.more": "more models",
        "speed.summary.title": "Tokens per second — rolling average per model, all running tasks",
        "speed.pill.session.title": "tok/s of the current session",
        "speed.graph.title": "tok/s over time",
        "speed.graph.now": "now",
        "speed.graph.empty": "no measurements yet",
        "speed.back": "All models",
        "speed.scope.session": "Session",
        "speed.scope.show": "Show overall Ø",
        "speed.scope.hide": "Hide overall Ø",
        "speed.session": "Session",
        "speed.status": "Status",
        "speed.sessions": "sessions",
        "speed.state.streaming": "streaming",
        "speed.state.running": "running",
        "speed.state.idle": "idle",
        "speed.state.pending": "…",
        "speed.peak": "max",
        "speed.tokens.sum": "sum",
      },
      de: {
        "speed.title": "Token-Speed",
        "speed.more": "weitere Modelle",
        "speed.summary.title": "Tokens pro Sekunde — Rolling-Ø je Modell, alle laufenden Aufgaben",
        "speed.pill.session.title": "tok/s der aktuellen Session",
        "speed.graph.title": "tok/s über Zeit",
        "speed.graph.now": "jetzt",
        "speed.graph.empty": "noch keine Messwerte",
        "speed.back": "Alle Modelle",
        "speed.scope.session": "Session",
        "speed.scope.show": "Ø Overall zeigen",
        "speed.scope.hide": "Ø Overall ausblenden",
        "speed.session": "Session",
        "speed.status": "Status",
        "speed.sessions": "Sessions",
        "speed.state.streaming": "streamt",
        "speed.state.running": "läuft",
        "speed.state.idle": "inaktiv",
        "speed.state.pending": "…",
        "speed.peak": "max",
        "speed.tokens.sum": "Summe",
      },
      fr: {
        "speed.title": "Vitesse tokens",
        "speed.more": "autres modèles",
        "speed.summary.title": "Tokens par seconde — moyenne glissante par modèle, toutes les tâches en cours",
        "speed.pill.session.title": "tok/s de la session actuelle",
        "speed.graph.title": "tok/s dans le temps",
        "speed.graph.now": "maintenant",
        "speed.graph.empty": "aucune mesure pour l'instant",
        "speed.back": "Tous les modèles",
        "speed.scope.session": "Session",
        "speed.scope.show": "Afficher la moyenne globale",
        "speed.scope.hide": "Masquer la moyenne globale",
        "speed.session": "Session",
        "speed.status": "Statut",
        "speed.sessions": "sessions",
        "speed.state.streaming": "en streaming",
        "speed.state.running": "en cours",
        "speed.state.idle": "inactif",
        "speed.state.pending": "…",
        "speed.peak": "max",
        "speed.tokens.sum": "somme",
      },
      es: {
        "speed.title": "Velocidad tokens",
        "speed.more": "más modelos",
        "speed.summary.title": "Tokens por segundo — media móvil por modelo, todas las tareas en ejecución",
        "speed.pill.session.title": "tok/s de la sesión actual",
        "speed.graph.title": "tok/s a lo largo del tiempo",
        "speed.graph.now": "ahora",
        "speed.graph.empty": "aún sin mediciones",
        "speed.back": "Todos los modelos",
        "speed.scope.session": "Sesión",
        "speed.scope.show": "Mostrar media global",
        "speed.scope.hide": "Ocultar media global",
        "speed.session": "Sesión",
        "speed.status": "Estado",
        "speed.sessions": "sesiones",
        "speed.state.streaming": "en streaming",
        "speed.state.running": "en ejecución",
        "speed.state.idle": "inactivo",
        "speed.state.pending": "…",
        "speed.peak": "max",
        "speed.tokens.sum": "suma",
      },
    }
    const t = (key: string): string => {
      if (LANG !== "auto") {
        const v = MSG[LANG]?.[key]
        if (v !== undefined) return v
      }
      try {
        return ctx.t(key)
      } catch {
        const fallback = MSG.en?.[key]
        return fallback ?? key
      }
    }

    // Speed-Töne: unter slowBelow = rot ("danger"), unter midBelow = amber
    // ("warning"), sonst grün. Thresholds konfigurierbar, weil "schnell"
    // je Modell unterschiedlich ist.
    const SLOW_BELOW = typeof OPT.slowBelow === "number" && OPT.slowBelow >= 0 ? OPT.slowBelow : 15
    const MID_BELOW = typeof OPT.midBelow === "number" && OPT.midBelow >= 0 ? OPT.midBelow : 40
    const toneOf = (avg: number): "fast" | "mid" | "slow" => {
      if (avg > 0 && avg < SLOW_BELOW) return "slow"
      if (avg > 0 && avg < MID_BELOW) return "mid"
      return "fast"
    }

    // Diagnose (Option "debug"): RPC kann beim Hot-Reload rejecten ("plugin went
    // away") — niemals unhandled lassen.
    const DEBUG = OPT.debug === true
    const say = (message: string) => {
      if (!DEBUG) return
      try {
        const call = ctx.main(Devlog).log(message)
        if (call && typeof (call as { catch?: unknown }).catch === "function") {
          ;(call as Promise<unknown>).catch(() => undefined)
        }
      } catch {
        /* Devlog nicht verfügbar */
      }
    }
    // Diagnose-Throttle: identische Zeilen innerhalb von 30 s nur einmal —
    // sonst flutet jede Pill-Renderrunde die Logdatei.
    let lastDiag = ""
    let lastDiagAt = 0
    const sayDiag = (line: string) => {
      if (!DEBUG) return
      const now = Date.now()
      if (line === lastDiag && now - lastDiagAt < 30_000) return
      lastDiag = line
      lastDiagAt = now
      say(line)
    }

    const tracker = makeTracker({
      window: WINDOW,
      steps: STEPS,
      minMs: MIN_MS,
      minTokens: MIN_TOKENS,
      sessionTtlMs: Math.max(30, GRAPH_MINUTES) * 60_000,
    })

    // Persistenz: Verlauf aus dem localStorage des Desktop-Fensters wieder
    // einlesen (survivet Reloads und App-Neustarts) und laufend archivieren.
    const STORE_KEY = "M-BSquared.overall-token-speed.history.v1"
    try {
      tracker.restore(JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "null")?.data)
    } catch {
      /* keine/kaputte Persistenz — kalt starten */
    }
    let saveTimer: number | undefined
    const flushSave = () => {
      if (saveTimer) {
        window.clearTimeout(saveTimer)
        saveTimer = undefined
      }
      try {
        // Auto-Prune: nur was im Graph-Fenster (oder frisch am Laufen) bleibt in
        // der Persistenz — verhindert ungebremstes localStorage-Wachstum.
        const cutoff = Date.now() - (GRAPH_MINUTES + 5) * 60_000
        const dump = tracker.dump()
        const pruned = {
          models: dump.models
            .map((m) => ({ ...m, hist: m.hist.filter((p) => p.at >= cutoff) }))
            .filter((m) => m.hist.length > 0 || Date.now() - m.lastAt < 5 * 60_000),
          sessions: dump.sessions
            .filter((s) => Date.now() - s.lastAt <= (GRAPH_MINUTES + 5) * 60_000)
            .sort((a, b) => b.lastAt - a.lastAt)
            .slice(0, 60),
        }
        window.localStorage.setItem(STORE_KEY, JSON.stringify({ at: Date.now(), data: pruned }))
      } catch {
        /* localStorage voll/unavailable — weiter ohne Persistenz */
      }
    }
    const scheduleSave = () => {
      if (saveTimer) return
      saveTimer = window.setTimeout(flushSave, 1500)
    }
    onCleanup(() => {
      flushSave()
    })
    const [view, setView] = createSignal<View>(tracker.compute(MODELS_LIMIT))
    const push = () => {
      setView(tracker.compute(MODELS_LIMIT))
      // Verlauf archivieren (debounced) — nach jedem abgeschlossenen Call.
      scheduleSave()
    }

    // Event-Stream an ALLEN Servern (Desktop + je Projekt) binden — die geroutete
    // Session kann auf einem beliebigen Projekt-Server leben; vorher hörte nur
    // "sidecar" zu und Sessions anderer Projekte blieben unsichtbar (die Pill
    // zeigte dann nichts). createKeyed bindet neu, sobald die Serverliste sich
    // ändert. Delta-Events sind hochfrequent, schreiben aber nur still in die
    // Tracker-Maps.
    createKeyed(
      () => ctx.servers.list().join("|"),
      () => {
        const ids = ctx.servers.list()
        const cleanups = ids
          .map((id) => {
            const server = ctx.servers.get(id)
            return server ? { id, server } : undefined
          })
          .filter((entry) => !!entry)
          .map((entry) => {
            const { id: serverId, server } = entry as { id: string; server: any }
            const data = (server as { data?: any }).data
            if (!data) return undefined
            const offs = [
              data.on("session.execution.started", (event: any) => {
                tracker.execStarted(String(event?.data?.sessionID ?? ""))
                push()
              }),
              data.on("session.execution.succeeded", (event: any) => {
                tracker.execEnded(String(event?.data?.sessionID ?? ""))
                push()
              }),
              data.on("session.execution.failed", (event: any) => {
                tracker.execEnded(String(event?.data?.sessionID ?? ""))
                push()
              }),
              data.on("session.execution.interrupted", (event: any) => {
                tracker.execEnded(String(event?.data?.sessionID ?? ""))
                push()
              }),
              data.on("session.step.started", (event: any) => {
                tracker.stepStarted(event)
                push()
                say(`ev[server=${String(serverId)}]: step.started session=…${String(event?.data?.sessionID ?? "").slice(-8)} msg=…${String(event?.data?.assistantMessageID ?? "").slice(-8)}`)
              }),
              data.on("session.text.delta", (event: any) => {
                tracker.delta(event)
              }),
              data.on("session.reasoning.delta", (event: any) => {
                tracker.delta(event)
              }),
              data.on("session.tool.input.delta", (event: any) => {
                tracker.delta(event)
              }),
              data.on("session.step.ended", (event: any) => {
                tracker.stepEnded(event)
                push()
                if (DEBUG) {
                  say(`ev[server=${String(serverId)}]: step.ended session=…${String(event?.data?.sessionID ?? "").slice(-8)}`)
                }
              }),
              data.on("session.step.failed", (event: any) => {
                tracker.stepEnded(event)
                push()
              }),
            ]
            return () => {
              for (const off of offs) off()
            }
          })
        onCleanup(() => {
          for (const c of cleanups) c?.()
        })
      },
    )

    ctx.add(Style, css)

    // Familien paarweise alle 3 s nachziehen (subagent kann jederzeit
    // auftauchen); throttled RPC + Fallback.
    const famInterval = window.setInterval(() => fetchFamilies(), 3000)
    onCleanup(() => {
      window.clearInterval(famInterval)
    })

    // Session-Titel und Subagent-Kennzeichnung aus den gecachten Server-Daten
    // (wie OverAllCosts agentStats: data.session.list()); Fallback: kurze ID.
    // parentID ⇒ Subagent — nur diese bekommen das Agent-Badge (Haupt-Sessions
    // laufen ebenfalls unter "build"/Default-Agenten und bleiben unmarkiert).
    const [sessionTitles, setSessionTitles] = createSignal<Record<string, string>>({})
    const [sessionSubs, setSessionSubs] = createSignal<Record<string, boolean>>({})
    const [sessionParent, setSessionParent] = createSignal<Record<string, string>>({})
    const [sessionCold, setSessionCold] = createSignal<
      Record<
        string,
        { tokens: { in: number; out: number; reasoning: number }; created: number; updated: number; busy?: number }
      >
    >({})
    const refreshTitles = () => {
      try {
        const data = ctx.servers.get("sidecar")?.data as
          | { session?: { list?: () => Array<{ id?: string; title?: string; parentID?: string }> } }
          | undefined
        const list = typeof data?.session?.list === "function" ? (data.session.list() ?? []) : []
        const titles: Record<string, string> = {}
        const subs: Record<string, boolean> = {}
        const parents: Record<string, string> = {}
        for (const s of list) {
          if (!s?.id) continue
          if (typeof s.title === "string" && s.title) titles[s.id] = s.title
          if (s.parentID) {
            subs[s.id] = true
            parents[s.id] = s.parentID
          }
        }
        if (Object.keys(titles).length > 0) setSessionTitles(titles)
        setSessionSubs(subs)
        setSessionParent(parents)
      } catch {
        /* Titel bleiben leer — Fallback zeigt kurze IDs */
      }
    }
    // Kinder einer Session (Subagents) aus den parentID-Daten: genau die IDs,
    // deren Familie in familySummary mitgemessen wird.
    const kidsOf = (sessionID: string): string[] => {
      if (!SUBAGENTS) return []
      const parents = sessionParent()
      const out: string[] = []
      for (const [id, parent] of Object.entries(parents)) {
        if (parent === sessionID) out.push(id)
      }
      return out
    }
    // Cold-Daten-Slice (Server-DB-Tokens/Zeiten) für eine Familie — Mitgliedern
    // ohne Runtime-Verlauf geben exakt deren Verbrauch.
    const coldOf = (sessionID: string): Record<string, {
      tokens: { in: number; out: number; reasoning: number }
      created: number
      updated: number
      busy?: number
    }> => {
      const all = sessionCold()
      const kids = kidsOf(sessionID)
      const slice: Record<string, {
        tokens: { in: number; out: number; reasoning: number }
        created: number
        updated: number
        busy?: number
      }> = {}
      for (const id of [sessionID, ...kids]) {
        const c = all[id]
        if (c) slice[id] = c
      }
      return slice
    }

    // Familien-Auflösung per Server-RPC (der Server kennt parentID/Agent
    // zuverlässig) mit data.list()-Fallback; throttled, damit die Pill-Renders
    // nicht spammen. Fuer "subagents": false bleibt der Familien-Zweig aus.
    let famLast = 0
    const fetchFamilies = (force = false) => {
      const now = Date.now()
      if (!force && now - famLast < 2500) return
      famLast = now
      void (async () => {
        let have = false
        try {
          const res = await ctx.client.rpc(Families).families({})
          const list =
            (res as {
              sessions?: Array<{
                id?: string
                parentID?: string
                tokens?: { in?: number; out?: number; reasoning?: number }
                created?: number
                updated?: number
                busy?: number
              }>
            })?.sessions ?? []
          if (list.length > 0) {
            const parents: Record<string, string> = {}
            const cold: Record<
              string,
              { tokens: { in: number; out: number; reasoning: number }; created: number; updated: number; busy?: number }
            > = {}
            for (const s of list) {
              if (!s?.id) continue
              if (s.parentID) parents[s.id] = s.parentID
              cold[s.id] = {
                tokens: {
                  in: Number(s.tokens?.in ?? 0),
                  out: Number(s.tokens?.out ?? 0),
                  reasoning: Number(s.tokens?.reasoning ?? 0),
                },
                created: Number(s.created ?? 0),
                updated: Number(s.updated ?? 0),
                busy: s.busy ? Number(s.busy) : undefined,
              }
            }
            if (Object.keys(parents).length > 0) {
              setSessionParent((prev) => ({ ...prev, ...parents }))
              setSessionCold((prev) => ({ ...prev, ...cold }))
              have = true
            }
          }
        } catch {
          /* RPC nicht erreichbar — der data.list()-Fallback läuft weiter unten */
        }
        if (!have) {
          // Fallback: über die gecachten Session-Daten des Fensters.
          try {
            const data = ctx.servers.get("sidecar")?.data as
              | { session?: { list?: () => Array<{ id?: string; parentID?: string }> } }
              | undefined
            const list = typeof data?.session?.list === "function" ? (data.session.list() ?? []) : []
            const parents: Record<string, string> = {}
            for (const s of list) {
              if (!s?.id || !s.parentID) continue
              parents[s.id] = s.parentID
            }
            if (Object.keys(parents).length > 0) setSessionParent((prev) => ({ ...prev, ...parents }))
          } catch {
            /* auch hier still */
          }
        }
      })()
    }
    const sessionLabel = (sessionID: string): string => {
      const title = sessionTitles()[sessionID]
      if (title) return title
      return `…${sessionID.slice(-8)}`
    }

    // Vollständiger Modellname nur bei Mehrdeutigkeit über Provider hinweg.
    const displayName = (row: ModelRow, rows: ModelRow[]): string => {
      const dup = rows.filter((r) => r.modelID === row.modelID).length > 1
      return dup ? `${row.providerID}/${row.modelID}` : row.modelID
    }

    // ─── ComposerPill: Pill + visuelles Card-Popup (menu) ────────────────────
    // Wie bei OverAllCosts Pill-Modus: die Pill ist kompakt, der Klick öffnet
    // das volle Popup — bei uns mit IMMER sichtbarem Graph plus Modell-Zeilen
    // und Navigation zur Session-Tabelle. Der Host besitzt Rahmen, Lage und
    // Schließen; der Inhalt ist unserer.
    ctx.add(ComposerPill, (): ComposerPill => ({
      id: "speed",
      order: 60,
      show: (input): ComposerPillView | undefined => {
        const v = view()
        if (!v.has) return undefined
        // Für die Familien-Logik (childIDs über parentID-Daten) jederzeit frisch:
        // list() ist ein In-Memory-Cache-Zugriff, kein Netz-Call.
        refreshTitles()
        fetchFamilies()
        const sessionID = String(input?.session?.id ?? "")
        // Speed-Ton → Host-Ton: danger/warning/success färben das Pill-Icon.
        const hostToneOf = (avg: number, hasData: boolean): "success" | "warning" | "danger" | undefined =>
          !hasData ? undefined : toneOf(avg) === "slow" ? "danger" : toneOf(avg) === "mid" ? "warning" : "success"
        if (SCOPE === "session") {
          // Scope Session = FAMILIEN-Scope: geroutete Session + ihre Subagents.
          // Genau dann, wenn der Haupt-Agent auf einen Subagent warten, fließen
          // deren tok/s in die Anzeige ein — vorher zeigte die Pill „…“.
          const fam = tracker.familySummary(sessionID, kidsOf(sessionID), coldOf(sessionID))
          sayDiag(
            `pill: session=…${sessionID.slice(-8)} kids=${kidsOf(sessionID).length} members=${fam.members.length} hasData=${fam.hasData} avg=${fam.avg.toFixed(1)} streaming=${fam.streaming} running=${fam.running} parentsKnown=${Object.keys(sessionParent()).length}`,
          )
          // Puls über die GESAMTE Execution: streaming ODER task läuft — nicht
          // nur dieMillisekunden des Modell-Streams.
          const pulse = fam.streaming || fam.running
          // Cold-Familie (keine Runtime-Messwerte): die Anzeige zeigt den
          // VERBRAUCH (Token-Σ) statt eine irreführende tok/s-Sponsen-Zahl;
          // sobald echte Steps inticket (streaming), zeigt die Pill tok/s.
          const label =
            fam.hasRuntime
              ? `${fmt(fam.avg)} tok/s`
              : fam.tokensAll > 0
                ? `${fmtTok(fam.tokensAll)} Tokens`
                : "… tok/s"
          sayDiag(
            `pill: session=…${sessionID.slice(-8)} kids=${kidsOf(sessionID).length} members=${fam.members.length} runtime=${fam.hasRuntime} avg=${fam.avg.toFixed(1)} Σtokens=${fam.tokensAll} streaming=${fam.streaming} running=${fam.running} parentsKnown=${Object.keys(sessionParent()).length}`,
          )
          return {
            icon: pulse ? ctx.icons.pulse : ctx.icons.gauge,
            tone: fam.hasRuntime ? hostToneOf(fam.avg, true) : undefined,
            label,
            title: t("speed.pill.session.title"),
          }
        }
        // Scope Overall (wie bisher): Gesamt-Ø aller Modelle/Aufgaben.
        return {
          icon: v.streaming || v.running ? ctx.icons.pulse : ctx.icons.gauge,
          tone: hostToneOf(v.total, v.has),
          label: `${fmt(v.total)} tok/s`,
          title: t("speed.summary.title"),
        }
      },
      menu: (input) => {
        const sessionID = String(input?.session?.id ?? "")
        // Frischer Navigations-Zustand pro Öffnung (der Host rendert bei jedem
        // Öffnen neu und disposed beim Schließen).
        refreshTitles()
        fetchFamilies()
        const [overallOpen, setOverallOpen] = createSignal(SCOPE === "overall")
        const [modelView, setModelView] = createSignal<string | undefined>(undefined)
        if (DEBUG) {
          // Geometrie erst nach dem Einfügen in den Host-Rahmen messen: Breiten
          // von Inhaltsblock und Parent-Kette plus SVG-Sollmaß.
          window.setTimeout(() => {
            const block = document.querySelector(".overalltokenspeed-popov") as HTMLElement | null
            if (!block) return
            const chain: string[] = []
            let el: HTMLElement | null = block
            for (let i = 0; i < 4 && el; i += 1, el = el.parentElement) {
              const r = el.getBoundingClientRect()
              const cls = String(el.className || el.tagName).slice(0, 44)
              chain.push(`${el.tagName} cls="${cls}" ${Math.round(r.width)}x${Math.round(r.height)} @x=${Math.round(r.x)}`)
            }
            const svg = document.querySelector(
              ".overalltokenspeed-popov svg.overalltokenspeed-chart",
            ) as SVGSVGElement | null
            say(
              `popover-geometrie: ${chain.join(" | ")} | svg=${
                svg
                  ? `${Math.round(svg.getBoundingClientRect().width)}x${Math.round(
                      svg.getBoundingClientRect().height,
                    )}`
                  : "?"
              }`,
            )
          }, 250)
        }
        return (
          <div class="overalltokenspeed-popov">
            <div class="overalltokenspeed-panel-head">
              <ctx.ui.Icon name={ctx.icons.gauge} size="small" />
              <span>{t("speed.title")}</span>
              <Show when={view().running > 0}>
                <span class="overalltokenspeed-pop-running">
                  {view().running} {t("speed.running")}
                </span>
              </Show>
            </div>
            <Show
              when={modelView()}
              keyed
              fallback={
                <>
                  {SCOPE === "session" ? (
                    <GraphSession sessionID={sessionID} />
                  ) : (
                    <GraphOverall />
                  )}
                  <Show when={SCOPE === "session"}>
                    <TokenRow sessionID={sessionID} />
                  </Show>
                  <Show when={SCOPE === "session"}>
                    <FamilyRows sessionID={sessionID} />
                  </Show>
                  {/* Toggle unter dem Graphen: Overall-Ø ein-/ausblenden */}
                  <button
                    type="button"
                    class="overalltokenspeed-scope-toggle"
                    onClick={() => setOverallOpen((o) => !o)}
                    title={overallOpen() ? t("speed.scope.hide") : t("speed.scope.show")}
                  >
                    <ctx.ui.Icon name={overallOpen() ? ctx.icons.up : ctx.icons.down} size="small" />
                    <span>{overallOpen() ? t("speed.scope.hide") : t("speed.scope.show")}</span>
                  </button>
                  <Show when={overallOpen()}>
                    <ModelList
                      onOpen={(key: string) => {
                        refreshTitles()
                        setModelView(key)
                      }}
                    />
                  </Show>
                </>
              }
            >
              {(key: string) => (
                <SessionBody
                  modelKey={key}
                  onBack={() => {
                    setModelView(undefined)
                    setOverallOpen(true)
                  }}
                />
              )}
            </Show>
          </div>
        )
      },
    }))

    // Farbcode eines Modells = PALETTE nach Position in der Modell-Liste —
    // identisch für Graph-Linien und Farb-Chips, damit sie immer zusammenpassen.
    const colorOfModelKey = (rows: ModelRow[], key?: string): string => {
      const idx = key ? rows.findIndex((r) => r.key === key) : -1
      if (idx < 0) return PALETTE[0]
      return PALETTE[idx % PALETTE.length]
    }

    // Gemeinsamer SVG-Chart-Körper (Skala 0..max×1.15 über die 30-min-Achse).
    const ChartBody = (props: { series: Array<{ color: string; points: HistPoint[] }>; empty: string }) => {
      const now = Date.now()
      const t0 = now - GRAPH_MINUTES * 60_000
      const series = props.series
      const maxTps = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.tps)))
      const yMax = maxTps * 1.15
      const gx = (at: number) => GRAPH_PAD.l + ((at - t0) / (now - t0)) * (GRAPH_W - GRAPH_PAD.l - GRAPH_PAD.r)
      const gy = (tps: number) =>
        GRAPH_H - GRAPH_PAD.b - (Math.max(0, tps) / yMax) * (GRAPH_H - GRAPH_PAD.t - GRAPH_PAD.b)
      const hasGraph = series.reduce((a, s) => a + s.points.length, 0) >= 2
      return (
        <Show when={hasGraph} fallback={<div class="overalltokenspeed-graph-empty">{props.empty}</div>}>
          <svg
            class="overalltokenspeed-chart"
            width={GRAPH_W}
            height={GRAPH_H}
            viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
          >
            {/* Raster: 25/50/75 % der y-Skala + Nulllinie */}
            <For each={[0.25, 0.5, 0.75]}>
              {(frac) => (
                <line
                  x1={GRAPH_PAD.l}
                  x2={GRAPH_W - GRAPH_PAD.r}
                  y1={gy(yMax * frac)}
                  y2={gy(yMax * frac)}
                  stroke="rgba(255, 255, 255, 0.06)"
                  stroke-width="1"
                />
              )}
            </For>
            <line
              x1={GRAPH_PAD.l}
              x2={GRAPH_W - GRAPH_PAD.r}
              y1={gy(0)}
              y2={gy(0)}
              stroke="rgba(255, 255, 255, 0.12)"
              stroke-width="1"
            />
            {/* Skalen-Labels */}
            <text
              x={GRAPH_PAD.l}
              y={GRAPH_PAD.t - 5}
              fill="rgba(240, 240, 244, 0.5)"
              font-size="12"
              font-family="inherit"
            >
              {Math.round(maxTps)} tok/s
            </text>
            <text
              x={GRAPH_PAD.l}
              y={GRAPH_H - 4}
              fill="rgba(240, 240, 244, 0.45)"
              font-size="12"
              font-family="inherit"
            >
              −{GRAPH_MINUTES} min
            </text>
            <text
              x={GRAPH_W - GRAPH_PAD.r}
              y={GRAPH_H - 4}
              text-anchor="end"
              fill="rgba(240, 240, 244, 0.45)"
              font-size="12"
              font-family="inherit"
            >
              {t("speed.graph.now")}
            </text>
            {/* Je Serie: Linie durch die Step-Messpunkte + Punkte */}
            <For each={series}>
              {(s) => (
                <>
                  <Show when={s.points.length >= 2}>
                    <polyline
                      points={s.points.map((p) => `${gx(p.at)},${gy(p.tps)}`).join(" ")}
                      fill="none"
                      stroke={s.color}
                      stroke-width="1.6"
                      stroke-linejoin="round"
                      stroke-linecap="round"
                    />
                  </Show>
                  <For each={s.points}>
                    {(p) => <circle cx={gx(p.at)} cy={gy(p.tps)} r="2.2" fill={s.color} />}
                  </For>
                </>
              )}
            </For>
          </svg>
        </Show>
      )
    }

    // Overall-Graph: eine Linie JE Modell (Index = Farbcode, auch wenn ein
    // Modell keine Punkte im Fenster hat — die Chips bleiben so konsistent).
    const GraphOverall = () => {
      const v = view()
      const t0 = Date.now() - GRAPH_MINUTES * 60_000
      return (
        <>
          <div class="overalltokenspeed-panel-head" style={{ "border-bottom": "none", padding: "6px 0 2px" }}>
            <ctx.ui.Icon name={ctx.icons.chart} size="small" />
            <span>{t("speed.graph.title")}</span>
          </div>
          <ChartBody
            empty={t("speed.graph.empty")}
            series={v.models.map((row, i) => ({
              color: PALETTE[i % PALETTE.length],
              points: row.hist.filter((p) => p.at >= t0),
            }))}
          />
        </>
      )
    }

    // Session-Graph: die Steps der GESAMTEN Familie (Session + Subagents), mit
    // der Zeit gemischt; Farbe = Farbcode des Modells der gerouteten Session.
    const GraphSession = (props: { sessionID: string }) => {
      const v = view()
      const fam = props.sessionID ? tracker.familySummary(props.sessionID, kidsOf(props.sessionID), coldOf(props.sessionID)) : undefined
      const sv = props.sessionID ? tracker.sessionView(props.sessionID) : undefined
      const t0 = Date.now() - GRAPH_MINUTES * 60_000
      const points = (fam?.hist ?? []).filter((p) => p.at >= t0)
      const color = colorOfModelKey(v.models, sv?.modelKey)
      return (
        <>
          <div class="overalltokenspeed-panel-head" style={{ "border-bottom": "none", padding: "6px 0 2px" }}>
            <ctx.ui.Icon name={ctx.icons.chart} size="small" />
            <span>{t("speed.graph.title")}</span>
            <Show when={sv}>
              <span class="overalltokenspeed-graph-model">
                <span class="overalltokenspeed-chip" style={{ background: color }} />
                {t("speed.scope.session")}
              </span>
            </Show>
          </div>
          <ChartBody empty={t("speed.graph.empty")} series={[{ color, points }]} />
        </>
      )
    }

    // Verbrauchszeile (nur Session-Scope): akkumulierte Tokens der GESAMTEN
    // Familie — Session + Subagents — aus sämtlichen Step-Ende-Events.
    const TokenRow = (props: { sessionID: string }) => {
      const fam = props.sessionID ? tracker.familySummary(props.sessionID, kidsOf(props.sessionID), coldOf(props.sessionID)) : undefined
      if (!fam || !fam.members.length) return null
      return (
        <div class="overalltokenspeed-token-row">
          <span class="overalltokenspeed-token">
            <span class="overalltokenspeed-token-lbl">in</span>
            {fmtTok(fam.tokensIn)}
          </span>
          <span class="overalltokenspeed-token">
            <span class="overalltokenspeed-token-lbl">out</span>
            {fmtTok(fam.tokensOut)}
          </span>
          <span class="overalltokenspeed-token">
            <span class="overalltokenspeed-token-lbl">reasoning</span>
            {fmtTok(fam.tokensReasoning)}
          </span>
          <span class="overalltokenspeed-token overalltokenspeed-token--sum">
            <span class="overalltokenspeed-token-lbl">{t("speed.tokens.sum")}</span>
            {fmtTok(fam.tokensIn + fam.tokensOut + fam.tokensReasoning)}
          </span>
        </div>
      )
    }

    // Familien-Zeilen (Session-Scope): je Subagent eine Zeile mit Agent-Badge
    // und seinem eigenen tok/s — sichtbar auch, wenn der Haupt-Agent nur auf
    // EINEN Subagent wartet (vorher zeigte die Anzeige dann nichts).
    const FamilyRows = (props: { sessionID: string }) => {
      const fam = props.sessionID ? tracker.familySummary(props.sessionID, kidsOf(props.sessionID), coldOf(props.sessionID)) : undefined
      if (!fam) return null
      const subs = fam.members.filter((m) => m.sessionID !== props.sessionID)
      return (
        <Show when={subs.length > 0}>
          <For each={subs}>
            {(m) => {
              const tone = toneOf(m.avg)
              const live = m.streaming || m.running
              const toneClasses = tone === "fast" ? "" : ` overalltokenspeed-dot--live--${tone}`
              const valClass = tone === "fast" ? "" : ` overalltokenspeed-val--${tone}`
              const member = fam.members.find((x) => x.sessionID === m.sessionID)
              const peak = (tracker.sessionView(m.sessionID)?.hist ?? []).reduce((a, p) => (p.tps > a ? p.tps : a), 0)
              return (
                <div class="overalltokenspeed-pop-row" title={m.sessionID}>
                  <Show when={live}>
                    <span class={"overalltokenspeed-dot overalltokenspeed-dot--live" + toneClasses} />
                  </Show>
                  <span class="overalltokenspeed-agent">{m.agent || "subagent"}</span>
                  <span class="overalltokenspeed-pop-name">{sessionLabel(m.sessionID)}</span>
                  <span class={"overalltokenspeed-pop-val" + valClass}>
                    <span class="overalltokenspeed-val-avg">
                      {m.avg < 0 ? "…" : fmt(m.avg)}
                      <span class="overalltokenspeed-unit">tok/s</span>
                    </span>
                    <Show when={peak > 0}>
                      <span class="overalltokenspeed-val-peak">
                        {t("speed.peak")} {fmt(peak)}
                      </span>
                    </Show>
                  </span>
                </div>
              )
            }}
          </For>
        </Show>
      )
    }

    // Overall-Liste: je Modell eine Zeile (Klick → Session-Tabelle).
    const ModelList = (props: { onOpen: (key: string) => void }) => {
      const v = view()
      return (
        <>
          <For each={v.models}>
            {(row) => {
              const tone = toneOf(row.avg)
              const live = row.streaming || row.running
              const toneClasses = tone === "fast" ? "" : ` overalltokenspeed-dot--live--${tone}`
              const valClass = tone === "fast" ? "" : ` overalltokenspeed-val--${tone}`
              const peak = row.hist.reduce((a, p) => (p.tps > a ? p.tps : a), 0)
              return (
                <div
                  class="overalltokenspeed-pop-row overalltokenspeed-pop-row--click"
                  onClick={() => props.onOpen(row.key)}
                  title={`${row.providerID}/${row.modelID} — ${row.sessions.length} ${t("speed.sessions")}`}
                >
                  <span
                    class="overalltokenspeed-chip"
                    style={{ background: colorOfModelKey(v.models, row.key) }}
                  />
                  <Show when={live}>
                    <span class={"overalltokenspeed-dot overalltokenspeed-dot--live" + toneClasses} />
                  </Show>
                  <span class="overalltokenspeed-pop-name">{displayName(row, v.models)}</span>
                  <Show when={row.tasks > 1}>
                    <span class="overalltokenspeed-tasks">×{row.tasks}</span>
                  </Show>
                  <span class={"overalltokenspeed-pop-val" + valClass}>
                    <span class="overalltokenspeed-val-avg">
                      {fmt(row.avg)}
                      <span class="overalltokenspeed-unit">tok/s</span>
                    </span>
                    <Show when={peak > 0}>
                      <span class="overalltokenspeed-val-peak">
                        {t("speed.peak")} {fmt(peak)}
                      </span>
                    </Show>
                  </span>
                </div>
              )
            }}
          </For>
          <Show when={v.hidden > 0}>
            <div class="overalltokenspeed-pop-more">+ {v.hidden} {t("speed.more")}</div>
          </Show>
        </>
      )
    }

    // Session-Tabelle eines Modells (mit Zurück zur Übersicht).
    const SessionBody = (props: { modelKey: string; onBack: () => void }) => {
      const row = () => view().models.find((r) => r.key === props.modelKey)
      return (
        <Show when={row()}>
          {(r) => (
            <>
              <div
                class="overalltokenspeed-back"
                onClick={() => props.onBack()}
                title={`${r().providerID}/${r().modelID}`}
              >
                <ctx.ui.Icon name={ctx.icons.back} size="small" />
                <span>{t("speed.back")}</span>
              </div>
              <div class="overalltokenspeed-table-head">
                <span>{t("speed.session")}</span>
                <span class="overalltokenspeed-col-val">tok/s</span>
                <span class="overalltokenspeed-col-status">{t("speed.status")}</span>
              </div>
              <For each={r().sessions}>
                {(s) => {
                  const tone = s.avg > 0 ? toneOf(s.avg) : "fast"
                  const bound = s.streaming || s.running
                  const toneClasses = s.streaming && tone !== "fast" ? ` overalltokenspeed-dot--live--${tone}` : ""
                  const valClass = s.avg > 0 && tone !== "fast" ? ` overalltokenspeed-val--${tone}` : ""
                  return (
                  <div class="overalltokenspeed-table-row">
                    <span class="overalltokenspeed-session-cell">
                      <span class="overalltokenspeed-session-name" title={s.sessionID}>
                        {sessionLabel(s.sessionID)}
                      </span>
                      {sessionSubs()[s.sessionID]
                        ? <span class="overalltokenspeed-agent">{s.agent || "subagent"}</span>
                        : undefined}
                    </span>
                    <span class={"overalltokenspeed-col-val" + valClass}>
                      {s.avg < 0 ? t("speed.state.pending") : fmt(s.avg)}
                    </span>
                    <span class="overalltokenspeed-col-status">
                      {(() => {
                        if (s.streaming)
                          return (
                            <>
                              <span
                                class={"overalltokenspeed-dot overalltokenspeed-dot--live" + toneClasses}
                              />
                              <span class="overalltokenspeed-state">{t("speed.state.streaming")}</span>
                            </>
                          )
                        if (s.running)
                          return (
                            <>
                              <span class="overalltokenspeed-dot overalltokenspeed-dot--dim overalltokenspeed-dot--dim--live" />
                              <span class="overalltokenspeed-state">{t("speed.state.running")}</span>
                            </>
                          )
                        return (
                          <>
                            <span class="overalltokenspeed-dot overalltokenspeed-dot--dim" />
                            <span class="overalltokenspeed-state">{t("speed.state.idle")}</span>
                          </>
                        )
                      })()}
                    </span>
                  </div>
                  )
                }}
              </For>
              <Show when={r().sessions.length === 0}>
                <div class="overalltokenspeed-graph-empty">{t("speed.graph.empty")}</div>
              </Show>
            </>
          )}
        </Show>
      )
    }
  },
  main(ctx) {
    // Devlog nur mit Option "debug": true — die Diagnose schreibt sonst laufend
    // Log-Zeilen, die eine Veröffentlichung sauber hält.
    if (((ctx.options ?? {}) as { debug?: boolean }).debug !== true) return
    ctx.provide(Devlog, {
      log: (message: string) => {
        try {
          void import("node:fs").then((fs) => {
            // Rotation: über 1 MB → Datei verwerfen und neu anfangen.
            const path = "/tmp/opencode/overalltokenspeed-window.log"
            try {
              const st = fs.statSync(path)
              if (st.size > 1_000_000) fs.unlinkSync(path)
            } catch {}
            fs.appendFileSync(path, `${message}\n`)
          })
        } catch {
          /* ignoriert */
        }
      },
    })
  },
})

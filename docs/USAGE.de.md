# OverAllTokenSpeed — deutsche Anleitung

**Ø Tokens pro Sekunde aller laufenden Modelle und Aufgaben — als Composer-Pill in [OpenCode](https://opencode.ai) Desktop und in der Terminal-TUI-Fußzeile — mit Verlaufs-Graph, Token-Verbrauch und Session-Tabellen.**

Die englische Haupt-README findest du im Repo-Wurzelverzeichnis (`README.md`).

 Plugin ID: `M-BSquared.overall-token-speed` · Baut auf der Struktur von [OverAllCost](https://github.com/M-BSquared/OverAllCost) auf · Misst live aus OpenCodes eigenem Event-Stream — keine API-Keys, kein externes Accounting.

| Oberfläche | Was du bekommst |
| --- | --- |
| **OpenCode Desktop** | **ComposerPill** in der Reihe ÜBER dem Composer (neben den Host-Pills wie „Skills"): **Standard-Scope `"session"`** — die Pill zeigt **tok/s der aktuell gerouteten Session** (Rolling-Ø ihrer Steps, `… tok/s` bis gemessen; das Gauge-Icon pulsiert mit Glühen, wenn *diese* Session streamt). Klick auf die Pill öffnet das Card-Popup: Graph der **Steps dieser Session** (30 min), darunter die **Verbrauchszeile** (`in · out · reasoning · Σ`), und der **Toggle „Ø Overall zeigen"** — erst der Klick blendet die Overall-Liste ein: je Modell Farbchip (passend zur Graph-Linie), LED, `×N` Sessions, Ø tok/s; Klick → **Session-Tabelle** (Titel, eigener tok/s, Status-LED) mit „← Alle Modelle". `"scope": "overall"` stellt das frühere Gesamtverhalten wieder her. |
| **Idle-Komposer-Pill** | die Pill in ihrer alltäglichen Umgebung — eine Zeile über dem Composer, dimmed im Leerlauf (siehe `docs/preview-pill-idle.png`) |
| **Terminal TUI** | Fußzeilen-Zeile vorne (links) im Status-Bereich: `⚡ alpha 61.8 tok/s ▂▄▆█` — bei mehreren Modellen `⚡ Ø 52.4 tok/s ▂▄▄▆ · alpha 61.8 · beta 44.2`. Die Sparkline zeigt die letzten 8 Steps. |

Läuft gerade nichts, bleibt der zuletzt gemessene Ø **dimmed** stehen (wie ein Speedometer nach dem Fahren).

![Composer-Pill + Card-Popup](preview-desktop.png)

## Wie gemessen wird

- **Pro Model-Call („Step")**: `tok/s = (output- + reasoning-Tokens) / Generierungsdauer`.
- **Generierungsdauer bei Streaming-Modellen** aus den **Live-Delta-Events** (`session.text.delta`, `session.reasoning.delta`, `session.tool.input.delta`): erste → letzte Delta-Ankunft (+110 ms Chunk-Takt). Warum nicht die `step`-Events selbst? Der Server flusht die **durable** Events (`step.started`, `first-token`) teils mit Sekunden- bis Minutenverzögerung — ihre Zeitstempel sind für die Dauer unbrauchbar. Die Delta-Events sind nicht-durable und treffen pünktlich.
- **Non-Streaming-Modelle** (keine Deltas): Fallback über `step.ended.created − data.started` — beide sind präzise Server-Felder. Für sie ist tok/s eine Ende-zu-Ende-Quote.
- **Optimistische Zuordnung**: Kommt `step.ended` vor dem verzögert geflushten `step.started`, wird der Step sofort dem zuletzt bekannten Modell der Session zugerechnet (Modellwechsel mitten in einer Ausführung kommt praktisch nicht vor) — die Anzeige würfelt nicht lange.
- **Pro Modell**: Rolling-Ø über die letzten **5 Steps** (`steps`-Option), token-gewichtet; aggregiert **alle Sessions** mit diesem Modell.
- **Pro Session (= Familie)**: eigener Rolling-Ø plus **akkumulierter Token-Verbrauch** (`in`/`out`/`reasoning`) — aus sämtlichen Step-Ende-Events, auch aus den Rauschen-gefilterten Mini-Steps. Im Session-Scope umfasst die Anzeige die **ganze Familie**: geroutete Session + ihre Subagents. Wartet der Haupt-Agent nur auf einen Subagent, zeigt die Pill dessen tok/s (mit pulsierendem Icon) statt nichts; das Popover listet je Subagent eine eigene Zeile (Agent-Badge, eigener tok/s, LED) und die Verbrauchszeile summiert über die Familie.
- **Peak tok/s + Speed-Färbung**: Modellzeilen zeigen neben dem Rolling-Ø auch den besten Burst („max"); unter `slowBelow` färbt sich der Wert **rot**, unter `midBelow` **amber** — Desktop und TUI-Fußzeile. Die LED pulsiert über die gesamte Execution (auch Tool-Phasen), nicht nur beim Streaming.
- **Alle laufenden Aufgaben**: der Event-Stream deckt alle Sessions des Servers ab — Haupt-Sessions **und** Subagents, auch parallel in verschiedenen Fenstern/Tabs.
- Mini-Steps unter 200 ms bzw. 5 Tokens fließen nicht in die Geschwindigkeitswerte ein (`minMs`/`minTokens`), mitzählen aber beim Verbrauch.

**Zeitfenster**: `"window": "generation"` (Standard) misst ab dem ersten generierten Token — die reine Generierungsgeschwindigkeit. `"window": "total"` schließt die Latenz bis zum ersten Token ein.

## Installation

```sh
git clone <dieses-repo> ~/.config/opencode/plugins/overalltokenspeed
```

Kein Build-Schritt nötig — `dist/gui-experimental.cjs` liegt vor.

### Registrieren

Desktop + Server in `~/.config/opencode/opencode.json`:

```jsonc
{
  "plugins": [
    {
      "package": "/home/<du>/.config/opencode/plugins/overalltokenspeed",
      "options": { "steps": 5, "window": "generation", "digits": 1, "models": 6, "scope": "session" }
    }
  ]
}
```

TUI in `~/.config/opencode/cli.json`:

```jsonc
{
  "plugins": [
    {
      "package": "/home/<du>/.config/opencode/plugins/overalltokenspeed",
      "options": { "digits": 1, "models": 2, "sparkline": true }
    }
  ]
}
```

Die TUI liest ihre Optionen selbst aus beiden Dateien (`cli.json` gewinnt) — wie OverAllCost, da v2.4.x an TUI-Plugins keine `context.options` übergibt.

### Verifizieren

```sh
opencode plugin list   # → M-BSquared.overall-token-speed (local)
```

**Wichtig nach der Neu-Registrierung**: laufende TUI-/Desktop-Fenster einmal neu starten — Options-Änderungen greifen live, ein *neu hinzugefügtes* Plugin-Paket übernimmt ein Client erst beim (Neu-)Start.

## Optionen

| Option | Werte | Default | Bedeutung |
| --- | --- | --- | --- |
| `scope` | `session` \| `overall` | `session` | Pill/Popover: Daten der **gerouteten Session** (Overall-Ø hinter dem Toggle unterm Graphen) oder wie bisher overall |
| `subagents` | `true` \| `false` | `true` | Subagents der gerouteten Session in die Anzeige einbinden (Pill + Verbrauchszeile + Familienzeilen). `false` = klassisch nur die Session |
| `graphMinutes` | integer 1–720 | `30` | Graph-Fenster in Minuten — bestimmt zugleich, wie weit die Persistenz sichtbar ist und wie lange Sessions gelistet bleiben |
| `slowBelow` | number | `15` | tok/s darunter = rote LED/Wert/Pill-Icon („danger") |
| `midBelow` | number | `40` | tok/s darunter = amber („warning"), darüber = grün |
| `language` | `auto` \| `en` \| `de` \| `fr` \| `es` | `auto` | Beschriftungen der Pill/des Popovers. `auto` folgt der App-Sprache (en/de; andere App-Sprachen fallen auf Englisch zurück), die expliziten Werte schalten das ganze Popover auf diese Sprache — inkl. „Summe/somme/suma" statt Σ |
| `steps` | integer ≥ 1 | `5` | Rolling-Fenster je Modell |
| `window` | `generation` \| `total` | `generation` | Ab erstem Token (nur Generierung) oder inkl. Latenz |
| `digits` | 0–3 | `1` | Dezimalstellen |
| `models` | integer ≥ 1 | Desktop `6` / TUI `2` | Max. Modell-Zeilen |
| `sparkline` | `true` \| `false` | `true` | TUI: Sparkline der letzten 8 Steps |
| `minMs` | number | `200` | Mindest-Dauer eines Steps (Rauschenfilter) |
| `minTokens` | number | `5` | Mindest-Tokens eines Steps (Rauschenfilter) |
| `debug` | `true` \| `false` | `false` | GUI: Geometrie-Log (`/tmp/opencode/overalltokenspeed-window.log`); TUI: Mess-Log in die OpenCode-Logdatei |

## Entwicklung

```sh
npm install
npm run build:gui          # → dist/gui-experimental.cjs
npx tsc --noEmit -p tsconfig.json       # Typcheck (Server- + GUI-Quellen)
npx esbuild tui.tsx --loader:.tsx=tsx --format=esm --outfile=/dev/null   # Syntaxcheck TUI
```

OpenCode Desktop beobachtet das Plugin-Verzeichnis und lädt das Bundle nach jedem Rebuild neu; `npm run build:gui -- --watch` für Live-Entwicklung.

`tui.tsx` wird von OpenCode selbst transpiliert; sein OpenTUI-JSX tippt nur zur Laufzeit — der lokale `tsc` deckt deshalb Server- und GUI-Quellen ab.

## Bekannte Grenzen

- Läuft eine Aufgabe schon, bevor das Plugin geladen wurde, fehlt deren `execution.started` — Ø-Werte stimmen trotzdem (ab dem nächsten Model-Call); der `aktiv`-Zähler erfasst die Aufgabe erst ab ihrer nächsten Ausführung.
- Exakte Tokenzahlen je Step gibt es erst am Step-Ende (Provider-Realität) — der Ø aktualisiert sich mit jedem beendeten Call.
- Non-Streaming-Modelle messen den ganzen Call inkl. Latenz.
- Graph-Fenster: letzte 30 min; Historie je Modell/Session max. 240 Punkte.

## Datenschutz

Die Screenshots zeigen den Setup des Autors — reine Greeting-Sessions, keine Projektnamen, kein Chat-Inhalt. Das Plugin liest keinen Inhalt aus dem Chat; es wertet ausschließlich Metadaten (Zeiten, Tokenzahlen, Modellkennungen, Session-IDs) deiner **lokalen** Instanz aus.

## Lizenz

MIT © Maximilian Böck

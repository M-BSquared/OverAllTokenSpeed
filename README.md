# OverAllTokenSpeed

![OverAllTokenSpeed — hero](docs/banner.png)

**Average tokens/s of every running model & task — right in your [OpenCode](https://opencode.ai) Desktop composer and terminal TUI footer, with a live graph, per-session token usage and a per-session breakdown.**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE) [![OpenCode plugin](https://img.shields.io/badge/OpenCode-plugin-7C3AED.svg)](https://opencode.ai/docs/plugins) [![GitHub](https://img.shields.io/badge/repo-M--BSquared%2FOverAllTokenSpeed-181717.svg?logo=github)](https://github.com/M-BSquared/OverAllTokenSpeed)

Plugin ID: `M-BSquared.overall-token-speed` · Works with any provider/model · Measured live from OpenCode's own event stream — no API keys, no external accounting.

| Surface | What you get |
| --- | --- |
| **OpenCode Desktop** | **Composer pill** above the composer (next to the app's own pills like *Skills*): tok/s of the **routed session** by default (`scope: "session"`), with a pulsing gauge icon while *this* session streams. Click → **card popover**: the session graph is always visible (last 30 min), below it the token usage row (`in · out · reasoning · Σ`) and a **"Show overall Ø"** toggle that reveals the model breakdown — one row per model (graph-color chip, LED, ×N sessions, rolling Ø tok/s). Click a model row for the **per-session table** (title, own tok/s, live status LED) with an *All models* back button. |
| **Terminal TUI** | A footer strip on the left of the status row: `⚡ alpha 61.8 tok/s ▂▄▆█` — with several models: `⚡ Ø 52.4 tok/s ▂▄▄▆ · alpha 61.8 · beta 44.2`. The Unicode sparkline shows the last 8 steps. |

Nothing running? The last measured average stays visible, **dimmed** — like a speedometer after the ride.

## Preview

Preview in `docs/` — four real captures from the running Desktop app, one TUI still. The math is the
same on all of those: the rolling average per model is measured from the real sessions (`in`/`out`/`reasoning`),
while the AI sessions are **greeting only** — with real model ids (`glm-5.3-nvfp4` green, `glm-5.3-flash-nvfp4`
blue) — sessions named for the family table, all the `subagent` badges stamped.

![Composer pill above the composer — its idle home](docs/preview-pill-idle.png)

![Composer pill + card popover — Session view with expanded model list (live graph, sum/token row, peak, family rows)](docs/preview-desktop.png)

![Per-session table (session + its subagents with live statuses)](docs/preview-sessions.png)

<!-- ![TUI footer (sparkline)](docs/preview-tui.png) -->

![TUI footer while the agent streams — live measurements](docs/preview-tui-streaming.png)

*Your instance shows your own data, locally.*

**German guide:** [`docs/USAGE.de.md`](docs/USAGE.de.md)

## Features

- **Session scope first** — the pill shows the routed session's **family**: the session plus all of its subagents. While the main agent merely waits on one subagent, that subagent's tok/s is what the pill shows (with the pulsing icon) — nothing goes dark. The token row sums `in/out/reasoning` over the whole family, and the popover lists each subagent as its own row (agent badge, own tok/s, live LED). The overall Ø per model is one click away (below the graph), exactly where you expect it.
- **Exact per-call measurement** — tok/s = (output + reasoning tokens) ÷ generation time, per model call. Streaming models are timed from the first to the last live streaming delta; non-streaming models fall back to server timing fields.
- **Rolling average** — per model over the last 5 calls (token-weighted), so single spikes don't dominate.
- **Per-session totals** — consumed tokens (`in/out/reasoning`) accumulate for every session, including calls the speed filter discards.
- **Peak tok/s** — model rows show the rolling Ø **and** the best burst of the session (`max`), so you know what the model is *capable* of in this run.
- **Persisted history** — the tok/s graph, rolling averages and session stats survive reloads and app restarts (archived in the desktop window; the TUI uses OpenCode's durable plugin store). `graphMinutes` widens the look-back up to 12 h.
- **Speed coloring** — below `slowBelow` models turn **red** (LED, value, pill icon tone `danger`), below `midBelow` **amber** (`warning`), above **green** — so slow subagents stand out at a glance. The TUI footer colors its line the same way, and the LED **pulses through the whole execution** (including tool phases and subagent waits), not just while the model literally streams.
- **Every running task counts** — main sessions and subagents, across all windows, tabs **and connected projects/servers** (the tracker listens to every server the app has). The per-session table tags subagent rows with their agent badge (`general`, …), identified via the parent session.
- **Noise filtered** — steps under 200 ms or 5 tokens don't enter the averages.
- **Zero-claim privacy** — no API keys and no external accounting: everything is measured locally from OpenCode's own event stream; the UI shows only ids, titles and numbers of your own instance.

## How it's measured

- One model call = one **step**. `tok/s = (output + reasoning tokens) / generation time`.
- For streaming models the live delta events (`text`, `reasoning`, `tool-input`) anchor the timing — durable events (`step.started`, `first-token`) may be flushed seconds late on the server, so their timestamps are not used for spans.
- Non-streaming models (no deltas) measure the whole call via `step.ended.created − data.started` — honest end-to-end.
- If a `step.ended` arrives before its delayed `step.started`, the step is attributed optimistically to the session's last known model (mid-execution model switches don't happen in practice) — the display updates without flush lag.
- **Graph window**: last 30 minutes; per-model history is capped at 240 points.

## Installation

```sh
git clone https://github.com/M-BSquared/OverAllTokenSpeed.git ~/.config/opencode/plugins/overalltokenspeed
```

No build step needed — `dist/gui-experimental.cjs` ships prebuilt; the server (`index.ts`), TUI (`tui.tsx`) and GUI sources (`src/`) are transpiled by the clients themselves.

### Register it

Desktop + server in `~/.config/opencode/opencode.json`:

```jsonc
{
  "plugins": [
    {
      "package": "/home/<you>/.config/opencode/plugins/overalltokenspeed",
      "options": { "steps": 5, "window": "generation", "digits": 1, "models": 6, "scope": "session" }
    }
  ]
}
```

Terminal TUI in `~/.config/opencode/cli.json`:

```jsonc
{
  "plugins": [
    {
      "package": "/home/<you>/.config/opencode/plugins/overalltokenspeed",
      "options": { "digits": 1, "models": 2, "sparkline": true }
    }
  ]
}
```

The TUI additionally reads its own options from both files (like OverAllCost, since v2.4.x passes no options to TUI plugins); `cli.json` wins.

### Verify

```sh
opencode plugin list   # → M-BSquared.overall-token-speed (local)
```

After registering a **new** plugin package, restart the TUI/desktop window once — option changes reload live, new packages need a client start.

## Make it yours

Option changes reload live — change, save, done. `opencode.json` allows JSONC comments.

| Option | Values | Default | Meaning |
| --- | --- | --- | --- |
| `scope` | `session` \| `overall` | `session` | Pill/popover show the routed session (overall Ø behind a click-toggle) or the classic overall aggregates |
| `subagents` | `true` \| `false` | `true` | Include the routed session's **subagents** in the session scope (pill + token row + family rows). `false` = classic routed-session-only |
| `graphMinutes` | integer 1–720 | `30` | Graph window in minutes — also decides how far the persisted history is visible and how long sessions stay listed |
| `slowBelow` | number | `15` | tok/s below this = red LED/value/pill icon ("danger") |
| `midBelow` | number | `40` | tok/s below this = amber LED/value/pill icon ("warning"), above = green |
| `language` | `auto` \| `en` \| `de` \| `fr` \| `es` | `auto` | UI labels of the pill/popover. `auto` follows the app's language (en/de; other app languages fall back to English), the explicit values switch the whole popover to that language |
| `steps` | integer ≥ 1 | `5` | Rolling window: how many of the last model calls per model feed the average |
| `window` | `generation` \| `total` | `generation` | Time span per call: from first token (pure generation) or the whole call including latency |
| `digits` | 0–3 | `1` | Decimals of tok/s values |
| `models` | integer ≥ 1 | Desktop `6` / TUI `2` | Max model rows; the popover appends `+ n more models`, the footer `+n` |
| `sparkline` | `true` \| `false` | `true` | TUI: Unicode sparkline of the last 8 steps next to the value |
| `minMs` | number | `200` | Minimum step duration in ms (noise filter) |
| `minTokens` | number | `5` | Minimum step tokens (noise filter) |
| `debug` | `true` \| `false` | `false` | GUI: geometry diagnostics (`/tmp/opencode/overalltokenspeed-window.log`); TUI: measurement log into the OpenCode log |

## Development

```sh
npm install                 # dev dependencies (vite, vite-plugin-solid, solid-js)
npm run build:gui           # emits dist/gui-experimental.cjs
npx tsc --noEmit -p tsconfig.json    # typechecks server + GUI sources
npx esbuild tui.tsx --loader:.tsx=tsx --format=esm --outfile=/dev/null   # syntax check
```

OpenCode Desktop watches the plugin directory and hot-reloads the bundle on every build. Developing: `npm run build:gui -- --watch`.

`tui.tsx` is transpiled by OpenCode itself (like OverAllCost); its OpenTUI JSX (`<text fg=…>`) is typed at runtime only, so the local `tsc` check covers server and GUI sources.

## Known limits

- A task that was already running when the plugin loaded misses its `execution.started` — averages are still correct from the next model call; the *running* counter picks the task up with its next execution.
- Exact token counts exist at step end (provider reality) — the displayed average updates with every completed model call, typically every few seconds during agent workloads.
- Non-streaming models measure the whole call including queue/latency — their tok/s is an end-to-end rate.
- The popover graph shows the last 30 minutes; per-model history is capped at 240 points.

## See also

- **[M-BSquared/OverAllCost](https://github.com/M-BSquared/OverAllCost)** — the cost-per-token & spend-per-session plugin this one is structured after. Both strips live side by side in the TUI footer.

## License

[MIT](LICENSE) © Maximilian Böck

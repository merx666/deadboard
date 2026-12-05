# OpenBreadboard — brand basics

**Name:** OpenBreadboard (`OPENBREADBOARD` in all-caps lockups; `OpenBreadboard` in UI and running text; `openbreadboard` in package/slugs).
**Tagline:** *Open PCB design, simulation & repair.*  **Descriptor:** Interactive PCB Studio & Board-Level Repair Trainer.

Audience: a professional core (hardware engineers, repair technicians, training centres) with a playful
challenge edge (CTF-style repair puzzles). Credibility first, personality second.

## Logo

| Asset | File |
|---|---|
| Mark (board outline, trace that spikes to life, ending in a via) | [`brand/openbreadboard-mark.svg`](brand/openbreadboard-mark.svg), in-app: `markSvg()` in `src/ui/logo.ts` |
| Lockup (mark + wordmark + cursor + tagline, on dark) | [`brand/openbreadboard-lockup.svg`](brand/openbreadboard-lockup.svg) |
| Favicon / app icon | `public/favicon.svg` |

- The wordmark is JetBrains Mono Bold, followed by an amber-orange block cursor
  (blinks in the app; static in print and when reduced motion is on).
- Signal orange (`#ff6b00`) is the primary brand accent; the board outline uses the text colour.
- Minimum mark size: 16 px. Keep clear space of half the mark's width around it.
- Don't recolour the trace, add glows or gradients, or put the mark on a busy background.

## Colour (tokens in `src/ui/styles.css`)

| Token | Value | Use |
|---|---|---|
| `--bg` / `--surface` / `-2` / `-3` | `#070709` `#121318` `#1a1c24` `#232632` | OLED dark surfaces, back to front |
| `--border` / `--border-strong` | `#262936` `#3a3f52` | 1 px hairlines |
| `--text` / `--text-2` / `--muted` | `#f0f2f5` `#a6adbb` `#6c7280` | primary / secondary / tertiary text |
| `--accent` (`--brand-signal`) | `#ff6b00` | the one brand accent: active states, primary actions, focus |
| `--accent-ink` | `#ffffff` | text on an accent fill |
| `--warn` / `--danger` / `--ok` | `#ffaa00` `#ff334b` `#00e676` | status |

Instrument colours keep their bench meaning and are **not** brand colours: probe red, scope
trace yellow `#f5d547`, supply volts green `#7ee787`, supply amps amber `#ffa657`, thermal ramp.

## Type

- **JetBrains Mono** (variable): wordmark, readings, values, net names, code.
- **Inter** (variable): interface text, labels, explanations.
- Both are bundled (`@fontsource-variable/*`), with no font requests to third parties.

## Voice

Precise like a technician, terse like a terminal, with the occasional dry joke.

- Lead with the fact and its unit; name the part and the net (`R7788`, `PP3V3_S5`, `317 mA`).
- Say what to do next, not only what went wrong.
- Never fake certainty: estimates and synthesized data are labelled as such.
- Humour stays short and goes in successes and empty states, never in error details.

| Instead of | Write |
|---|---|
| All test bench objectives passed! | All checks green. The board is alive. |
| Objectives pass electrically, but circuit topology differs… | Checks pass, but the circuit is not the reference design — a fault is still hiding in there. |
| Flag unlocked | Flag captured |
| Created blank sandbox board. Lock a flag in CTF Studio! | Blank board ready. Lock a flag in the Author tab, then break it. |

## Kept for compatibility

The scenario file format id `pcbfix/1`, the `.pcbfix.json` extension, the `pcbfix_*` browser
storage keys, legacy `deadboard-mod/1` manifests, and existing `PCB{…}` / `DEAD{…}` flags keep working.

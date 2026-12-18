# Design language

Energytropy's surface is a terminal and a README. The visual language follows the same
idea as the tool: calm graphite, monospace clarity, one signal color for “free/local is
available”, one for “attention”.

## Palette

| Token | Hex | Use |
| --- | --- | --- |
| Background | `#0B0D10` | Banner background, dark surfaces. |
| Surface | `#0F141A` | Cards, logo tile. |
| Border | `#1F2630` | 1px rules, grid lines. |
| Text | `#EDF3F8` | Primary text on dark. |
| Muted | `#8D9AAA` | Secondary text, metadata. |
| Signal green | `#4AF2A1` | Free/local capacity, `[ok]`, primary accent. |
| Lime | `#B7FF5C` | Gradient midpoint only. |
| Entropy red | `#FF4D5E` | Paid, failure, breaking change, `[fail]`. |
| Warning amber | terminal `yellow` | `[warn]`, missing env vars. |
| Cyan | terminal `cyan` | Reserved for links in future output. |

In terminal output, color is limited to the `[ok]` / `[warn]` / `[fail]` labels and the
summary line. Tables stay monochrome so they remain readable when piped or copied.

## Typography

- Terminal: the user's monospace font. Tables are aligned by visible width, with ANSI
  escapes stripped before padding.
- README: system sans-serif for prose; inline code and tables in monospace.
- Banner: uppercase monospace wordmark, 2px tracking.

## Assets

- `assets/banner.svg` — 1200×300, background, dotted-free 24px grid, signal rule.
- `assets/logo.svg` — 256×256, three “text lines” plus a diagonal entropy cut.

Both are hand-written SVG, no external fonts, no raster dependencies.

## Motion

None. No animations, no loading spinners beyond a stderr line in `bench`. The tool is a
CLI; speed is the aesthetic.

## CLI voice

- Lowercase command names, hyphenated flags (`--min-context`).
- Errors: one line, plain language, then the fix:
  `No model matches task=coding, context=2000000, tools=true, privacy=any. Lower --context, change --privacy, or add a provider to config/providers.yaml.`
- Status labels are bracketed and fixed width: `[ok]`, `[warn]`, `[fail]`.
- No emoji in CLI output. README uses minimal punctuation, no hype.

## Accessibility

- Never rely on color alone: status labels carry text.
- `NO_COLOR` and non-TTY stdout disable ANSI color.
- Tables wrap only content; no fixed-width truncation except in `bench --dry-run` prompts.
- Text contrast: `#EDF3F8` on `#0B0D10` is > 15:1; muted `#8D9AAA` on `#0B0D10` is ~7:1.

## Applying the theme elsewhere

If you build a site or deck for Energytropy, reuse the tokens above: dark background,
1px borders, radius 2–6px, green for free-tier content, red only for paid/risk/breaking
changes, monospace for anything technical. Avoid gradients except the thin banner rule.

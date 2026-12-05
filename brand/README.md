# DUV Collections — brand assets (2026)

Identity: **Bag & Spark** — a shopping bag whose body is a bold "D", with a lime
sparkle on the corner. A store first, something shiny inside second.

## Which file to use

| Situation | File |
|---|---|
| Site header, light background | `logo/duv-logo.svg` |
| Dark background (footer, packaging, social) | `logo/duv-logo-reversed.svg` |
| Narrow or square space | `logo/duv-logo-stacked.svg` |
| One-colour print on light (labels, stamps) | `logo/duv-logo-mono-ink.svg` |
| One-colour on dark | `logo/duv-logo-mono-white.svg` |
| Symbol alone (avatars, packing tape) | `icon/duv-mark.svg` |
| App / home-screen icon | `icon/duv-app-icon.svg`, `icon/apple-touch-icon-180.png` |
| Browser tab | `icon/favicon.ico` |

PNGs exist for places that can't take vector (marketplace profiles, email).
Every SVG here is outlined — no font is needed to display it.

## Rules

- **Clear space** — half the height of the mark on every side.
- **Minimum size** — 28px tall for the lockup, 16px for the mark.
- **Don't** recolour the gradient, rotate the mark, or put the colour version on
  a busy photo. Use the one-colour versions instead.
- Regenerate everything from `src/components/Mark.tsx` rather than editing files
  by hand, so the site and the files never drift apart.

## Colour

| Name | Hex | Use |
|---|---|---|
| Ink | `#0F0D1F` | Dark sections, body text. Never pure black. |
| Paper | `#F7F5F1` | Light page ground |
| Mist | `#EFECF6` | Alternate light ground |
| Iris | `#6246FF` | Brand primary, links |
| Flame | `#FF4F6E` | Big accents. Buttons use Flame Deep `#E0244C` (white text 4.6:1) |
| Lime | `#D4FF4A` | Highlights on Ink, or behind Ink text. Never as text on light. |
| Sky | `#38D2FF` | Secondary accent on Ink |
| Gold | `#FFC34D` | Jewelry accents |

Small text in flame on a light ground uses `#C81A41`; secondary text on Ink uses
`#ADA8C7`. Full list in `tokens/tokens.css` and `src/app/globals.css`.

## Type

Headlines: **Bricolage Grotesque** 700–800, tight tracking (-0.03 to -0.045em).
Body: **Inter** 400–700. Both are self-hosted from `src/fonts`.

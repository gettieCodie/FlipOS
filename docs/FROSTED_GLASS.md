# Frosted Glass

For the current standard, see [Cloud Glass](./DESIGN_SYSTEM.md). This page records the earlier design iteration.

The [Tailwind 4 theme](../src/app/styles.css) defines the active palette:
`#F2F4F8` canvas, `#FFFFFF` surfaces, `#1C1C1E` foreground, and
`#007AFF` brand blue. Use darker `#005DBF` for text and filled actions;
white on the brighter brand blue falls below 4.5:1. Semantic status colors
remain separate. Ordinary cards and data surfaces stay opaque.

- `.glass-panel` styles the mobile More panel with 20px blur and 62% white.
- [Assistant styles](../src/features/assistant/assistant.css) use 24px blur
  and 72% white for `.glass-composer`, plus a rounded gradient send button.
  The gradient's light stop is darkened for white-icon contrast.
- Without backdrop-filter support or with reduced transparency enabled, the
  composer and More panel use solid white. Reduced motion suppresses send
  transitions and spinner animation.

This is a visual change only. Navigation, chat submission, draft confirmation,
and the ledger are unchanged.

## Cloud Blue bento layout

The user-provided assistant and overview mockups guide the current layout.
On desktop the sidebar and workspace identity are separate white tiles. The
assistant has a single white conversation canvas; starter chips and send
share the composer toolbar. Small screens stack tiles and keep bottom
navigation. The dashboard combines four KPI tiles, a wide monthly revenue
chart, an assistant call-to-action, and smaller detail tiles including a
profit-coverage ring. Records and Settings use paired task tiles; Inventory
uses live stock-summary tiles above the unit list.

Reference figures are not seeded or hardcoded. Revenue bars, coverage, and
inventory summaries use the existing ledger-derived data.


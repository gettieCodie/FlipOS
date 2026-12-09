# Warm Mocha design system

This page records the previous theme. See [Frosted Glass](./FROSTED_GLASS.md) for the active palette and glass treatments.

Warm Mocha is FlipOS's light workspace theme. Keep canvas and content surfaces
warm white, reserve tinted surfaces for selection and context, and use mocha for
primary actions, focus, branding, and charts. Semantic colors are not brand colors.

## Tokens

[Tailwind 4.3.5's CSS theme](../src/app/styles.css) is the source of truth. Use
the CSS variables in custom rules or their Tailwind utilities; do not copy hex
values into components. HTML and the web manifest mirror the canvas token because
they cannot reference stylesheet variables.

| Token suffix (after `--color-`) | Value | Usage |
| --- | --- | --- |
| canvas / sidebar | `#F7F5F2` | App canvas and desktop sidebar |
| workspace | `#FAF9F7` | Main workspace |
| surface | `#FFFFFF` | Cards, composer, and controls |
| secondary-surface | `#EFEAE4` | Hover fills, message bubbles, and chart tracks |
| primary / primary-hover | `#6B4F3B` / `#563E2E` | Primary actions and focus |
| espresso / accent | `#3D2B23` / `#A68A72` | Financial figures and decorative accents |
| selected | `#E9E0D7` | Current navigation and selected records |
| border / control | `#E5DCD2` / `#8B7969` | Decorative separators and identifiable control borders |
| ink / secondary-ink | `#2C2521` / `#6F6258` | Default and secondary text |
| muted | `#6D6055` | Small supporting text, darkened from the brief's `#84766B` |
| success / warning | `#36734B` / `#A66B24` | Success and warning indicators |
| error / info | `#B44343` / `#52758C` | Errors, losses, and informational status |

The production app bundles the Latin Inter variable font locally and precaches
it with the offline shell. Use 28-34px for the assistant welcome, 24-28px for page
titles, 14-17px for section headings, 14px for body text, and 12px for supporting
labels. Use tabular numerals for amounts and financial metrics.

## Components and screens

- [Application shell](../src/app/App.tsx): collapsible 220-230px desktop sidebar,
  slim workspace header, and mobile bottom navigation with a More panel.
- [Assistant](../src/features/assistant/Assistant.tsx) and
  [assistant styles](../src/features/assistant/assistant.css): centered welcome and
  CSS orb, Purchase/Sale/Expense starters, Analyze via existing local analytics,
  growing composer (Enter sends; Shift+Enter inserts a line), scrollable chat,
  editable draft cards, and processing/retry states. The composer remains outside
  the message scroller. On mobile, the shell uses the visual viewport when the
  software keyboard reduces the available height.
- [Overview](../src/features/dashboard/Overview.tsx): white KPI cards, labeled
  horizontal bars and numeric values, responsive chart panels, and distinct
  gain/loss presentation. All calculations and data sources are unchanged.
- Records, Inventory, and Settings use the shared field, button, panel, list,
  empty-state, and feedback styles. No new business operations or provider
  behavior were introduced.

## Accessibility and verification

Representative WCAG contrast ratios: primary on white **7.48:1**; muted on
selected navigation **4.66:1**; control outlines against selected navigation
**3.20:1**; success, error, and information on white **5.66:1**, **5.49:1**, and
**4.90:1**. Warning is used as an icon/dot, not small text; the connection state
also says Online or Offline. Bars pair labels with numeric values; profit and
loss retain their numeric sign. Focus is visible, navigation touch targets are
at least 44px tall, and the send spinner honors reduced motion.

See [project progress](../PROGRESS.md) for test results and verification gaps.

# FlipOS design system: Cloud Glass

Cloud Glass is the permanent FlipOS visual direction. The supplied Desktop AI
Assistant and Desktop Bento Dashboard references define composition, proportions,
and visual hierarchy. Their sample figures and conversations are not production
data or placeholder content.

## Tokens and typography

The [Tailwind 4 theme](../src/app/styles.css) defines Cloud White (`#FFFFFF`),
cool-gray canvas (`#F2F4F8`), assistant stage (`#F5F8FC`), Electric Blue
(`#007AFF`), high-contrast action blue (`#005DBF`), and ink (`#1C1C1E`).
Indigo and blue-violet lighting are reserved for the assistant orb, send
control, and dashboard feature tile. Semantic success, warning, error, and
information colors retain their own meanings.

Use locally bundled Inter, strong but compact headings, and tabular financial
figures. Keep the exact amounts and profit qualifications visible. White on
action blue has 6.33:1 contrast; white on the lightest feature-tile stop has
4.81:1 contrast. Use Electric Blue for visual accents, not small white-on-blue
button labels.

## Components

- **Shell:** Inset rounded navigation, local workspace identity, selected
  navigation pill, and desktop workspace search over pages and conversation
  titles. On phones and tablets, use the floating glass tab bar and More sheet.
- **Assistant:** One pale, rounded stage with an iridescent CSS orb and diffuse
  blue-violet glow. The frosted composer has a separated toolbar, action chips,
  and a luminous send control. Keep keyboard submission, local/online choice,
  manual entry, processing feedback, and confirmation visible as appropriate.
- **Dashboard:** Solid white, compact financial tiles. The main bento pairs
  a wide revenue chart with a blue-indigo assistant tile, followed by
  top models, quality, and actionable data gaps. Bars, coverage, and counts
  use the existing ledger or staging database; no figures are seeded in the app.
- **Records, Inventory, Analytics, Review Center, and Settings:** Reuse the
  shell, opaque data tiles, labeled inputs, notices, and clear empty/loading
  states. Review Center uses the existing historical staging workflow; it
  does not post staged rows to the ledger. Customers and Reminders remain
  planned, not simulated.
- **Overlays:** Prefer lightweight glass on navigation and transient framing;
  use an opaque panel for figures, editable forms, and consequential
  confirmations. Existing workflow-specific confirmation controls remain intact.

## Accessibility and behavior

Use solid white when blur is unavailable or reduced transparency is
requested. Honor reduced motion and retain visible keyboard focus. Keep
mobile touch targets at least 44px for navigation and reserve safe-area
space beneath the dock. Preserve readable labels and exact values
independent of color. The assistant composer remains keyboard-aware; native
software-keyboard behavior still needs physical-device verification.

See [project progress](../PROGRESS.md) for current rendering and test results.

## Business Records

Use a ledger-first layout: compact summary tiles, a full-width searchable
transaction ledger, and a secondary assistant callout. Give currency a
right-aligned tabular treatment. On mobile, group each transaction into a
compact row instead of requiring horizontal scrolling. The CSV export uses
the active type, date, and search filters; summary tiles remain all-time.

Manual entry and details use a native modal drawer on desktop and a
safe-area-aware bottom sheet on mobile. Keep data and form surfaces opaque.
Manual entry validates before review, then uses the existing repository to
validate and post only after explicit confirmation. Details show recorded
provenance and linked costs without filling in unknown information.

See [Motion system](./MOTION_SYSTEM.md) for interaction timing, spring presets,
and reduced-motion behavior.

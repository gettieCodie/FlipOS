# FlipOS progress

## Bootstrap and first vertical slice — complete

- Initialized Git and a React/TypeScript/Vite application with a dependency lockfile. Promoted the original Windows text-suffixed master specification to its canonical Markdown filename without changing its contents.
- Added repository engineering rules, a private-data-aware ignore list, a phased plan, a README, and seven project-local Codex role definitions. Verified the format against the [official subagents guide](https://learn.chatgpt.com/docs/agent-configuration/subagents): `[agents].max_concurrent_threads_per_session = 2`, role discovery in `.codex/agents/`, and the required `name`, `description`, and `developer_instructions` fields. The active host supported delegated research and QA, but named role discovery was not smoke-tested in a fresh local Codex session.
- Implemented manual purchase, completed sale and operating-expense entry. Each purchase identifies one physical unit. IndexedDB schema v1 preserves the records; the sold state is derived from its unique linked sale rather than maintained separately.
- Added a responsive dashboard and inventory and records views. Reporting periods filter posted transactions, while available inventory reflects current stock. All totals are derived from integer-centavo records; known-cost profit is not net profit.
- Delegated independent documentation research and read-only QA. Addressed QA's Vite typing, dashboard markup, purchase history, and unknown-cost labeling findings. No simultaneous edits to shared files.

### Verification

- All eight TOML files parsed with Python's `tomllib`.
- `npm run lint` and `npm run typecheck`: passed.
- `npm test`: 10 passing unit/integration tests. Coverage includes centavo parsing, Manila date rollover, invalid inputs, reopen persistence, concurrent double-sale prevention, reporting periods, unknown costs and losses.
- `npm run build`: passed. Vite emitted non-blocking warnings about Lucide's `use client` directives in the client-only bundle.
- `npm run test:e2e`: desktop and emulated mobile Chromium passed against the production preview. Synthetic purchase ₱18,000.10 + ₱100.20 acquisition cost; sale ₱25,000.45 less ₱200.05 direct selling cost and ₱50.01 operating expense gave ₱6,650.09 profit after known costs after reload. The sold unit was no longer eligible for another sale.

### Foundation checkpoint

No private customer records were accessed and no service was provisioned. This is a browser-local foundation, not an installable or production-ready MVP. It has no encrypted recovery, offline shell, sync, conversational AI, payment tracking, returns or audited corrections. Next: implement encrypted backup/restore and verify offline app-shell behavior before introducing real data.


## Assistant-first correction and continued implementation

### Implemented

- Made chat the default entry point. Added the responsive workspace shell, browser connection status, recent conversations, deep links to source conversations and posted records, and secondary manual entry. Deferred modules are labeled rather than presented as working routes.
- Added persisted messages and drafts, retry and pending states, explicit online opt-in, editable clarification fields, exact inventory selection, and reject/confirm controls. All remaining drafts in a message can be confirmed as an atomic batch. Repeated confirmations cannot post duplicate rows. Schema v2 leaves the original stores and records intact.
- Added linked direct selling expenses, optional sales platform, and reported payment status without assuming separate cash movements. The Overview includes reporting periods, revenue trends, model/brand/platform rollups, completeness, aging, recent activities, and deterministic insights.
- Added local Excel preview and persistent review staging for the documented sheet profile, preserving unknowns, source rows, and unresolved candidate links. Re-imports skip exact duplicates; conflicts remain in review and are not posted.
- Added an authenticated, rate-limited Cloudflare Worker adapter and synthetic tests, a production offline app shell, and an authenticated encrypted ledger archive with explicit preview and non-destructive restore into empty workspaces only.
- Delegated frontend and data files to specialist agents with non-overlapping ownership; delegated independent read-only QA. No private records were read, billing was not changed, and nothing was deployed. The referenced screenshots were not present among the shared attachments; the shell uses the written specification.

### Verification

- Lint and TypeScript checks passed. Production build passed with non-blocking Lucide client directive warnings.
- The automated unit/integration suite passed all 24 tests: v1 migration, exact centavos, atomic and concurrent posting, incomplete costs, synthetic XLSX decoding and duplicate staging, signed Worker auth and rejected invalid outputs, and encrypted backup/tamper/restore.
- All 10 Playwright tests passed across desktop and emulated mobile Chromium: conversational posting, mocked inference retry/rejection, offline reload and pending message recovery, manual entry, and encrypted download/preview/restore in a clean context.
- Desktop and emulated mobile Chromium passed the mandatory synthetic flow: confirmed an 18,000 PHP purchase and 25,000 PHP sale, linked 200 PHP shipping, and verified 25,000 PHP revenue, 7,000 PHP gross profit, and 6,800 PHP contribution. Reload preserved chat, ledger, dashboard and sold status. Independent QA verified the same workflow, and frontend smoke tested 360, 820, and 1280 px.

### Remaining and external configuration

- Live online AI is not verified: an authorized Workers Free deployment and an owner-only Access application on a configured HTTPS hostname are required, along with Access team/audience configuration and a successful synthetic inference request. The default local path remains visibly rule-based.
- The private workbook was neither opened nor mapped. Use an authorized sanitized sample to verify the profile, then implement reviewed posting, audited correction flows, and metrics that include reconciled history.
- The encrypted archive covers the ledger and chats but not the separate historical review queue. Physical-device installation, worker update behavior, wider browser coverage, payment tracking, customers, demand matching, and reminders remain open.

## Warm Mocha frontend redesign

- Centralized the Tailwind 4.3.5 theme and bundled Inter locally. Redesigned the
  responsive shell and assistant, refreshed live dashboard KPIs and chart panels,
  and applied shared controls and feedback styling across Records, Inventory, and
  Settings. The ledger, schema, financial rules, AI providers, and routes were
  not changed. See [Warm Mocha](docs/WARM_MOCHA.md) for tokens and component notes.
- Lint and type checking passed; 24 unit/integration tests and 10 Chromium
  Playwright end-to-end tests passed. The production build passed with the
  existing non-blocking Lucide module-directive warnings.
- Additional production-preview Playwright checks passed at 360, 390, 430,
  768, 1440, and 1920 CSS px. Verified the five live routes without horizontal
  overflow, local font loading, sidebar/More behavior, chat starter actions,
  Shift+Enter and auto-growth, Enter submission, synthetic purchase and sale
  confirmation, local analysis, and custom dashboard date controls.
- Checked representative WCAG AA contrast pairs, keyboard focus, and visible
  status labels. This was not a full WCAG audit. Captured and inspected desktop
  and mobile screenshots under the ignored playwright-report output; all
  browser sessions used isolated synthetic data.
- Reference-image comparison was not possible because the attachment was not
  available in this session. Mobile Chromium was emulated; real-device software
  keyboard behavior and mobile Safari remain unverified. No deployment or
  production data was accessed.

## Frosted Glass visual follow-up

- Applied the cool palette, translucent assistant composer and mobile More
  panel, and gradient pill send button. Kept data cards opaque and left
  business logic and workflows unchanged. See [Frosted Glass](docs/FROSTED_GLASS.md).
- Lint, type checking, 24 unit/integration tests, 10 Chromium end-to-end tests,
  and the production build passed. After a final CSS specificity adjustment,
  rebuilt and rechecked the send pill, blur, reduced-transparency fallback,
  and reduced motion at 390 and 1440 CSS px in Chromium.

## Cloud Blue bento layout from supplied references

- Reworked all five screens into the Cloud Blue bento system, including the
  inset desktop sidebar, workspace identity tile, full assistant canvas,
  composer toolbar, dashboard feature and detail tiles, records and settings
  task grids, and live inventory summary tiles.
- Used existing ledger data for the revenue columns, coverage ring, and
  inventory figures; no reference figures, new routes, or schema changes.
- Lint, type checking, production build, 24 unit/integration tests, and 10
  desktop/mobile Chromium end-to-end tests passed. Exercised all five routes
  with synthetic data at 360, 390, 430, 768, 1440, and 1920 CSS px; checked chat
  starters, keyboard submission, navigation, dashboard filters, and horizontal
  overflow. Reviewed desktop and mobile captures against the supplied images.
- White text on the lightest assistant-tile gradient stop measures 4.81:1.
  Physical-device keyboard behavior and mobile Safari remain unverified.

## High-fidelity Cloud Glass

- Refined the interface against both supplied references. Iterated on the
  desktop welcome height and sizing, sidebar nesting, composer toolbar,
  dashboard header density, revenue chart guides, tile spans, and mobile dock.
- Added local workspace search over page labels and conversation titles.
  Analytics and Review Center now open existing reports and historical
  staging in the Cloud Glass shell. Customers and Reminders remain planned;
  no simulated workflows or reference financial figures were introduced.
- Set [Cloud Glass](docs/DESIGN_SYSTEM.md) as the permanent design system.
- Lint, type checking, production build, 24 unit/integration tests, and 10
  Chromium end-to-end tests passed. Captured and checked the running production
  preview at 1440x900, 1920x1080, 768x1024, 390x844, and 430x932. Checked route
  widths, search, keyboard submission, local draft confirmation, period
  filtering, and the reduced-transparency tab-bar fallback.
- Captured side-by-side comparison images in the ignored Playwright output.
  Screenshots used isolated synthetic records; no real ledger records were
  accessed. Real iOS hardware and its software keyboard remain unverified.

### Composer footer polish

- Aligned AI mode, privacy disclosure, and manual entry as one compact footer
  on desktop, with a readable second line on narrow screens. Verified keyboard
  toggle, online disclosure, and manual navigation in Chromium at 390 and
  1440 CSS px. Lint, build (including types), 24 unit/integration tests, and
  10 browser tests passed.

## Ledger-first Business Records

- Replaced the permanently visible entry form with a native desktop drawer
  and mobile bottom sheet. Manual purchase, sale, and expense entry now uses
  segmented controls, validates before review, and writes only after explicit
  confirmation through the same ledger methods.
- Added all-time summary tiles, a searchable ledger, date and type filtering,
  filtered CSV export, mobile grouped rows, and details with recorded costs,
  source conversation and available confirmation provenance. No existing
  edit/correction/void service is exposed; no unvalidated mutation was added.
- Used the two supplied images; the named HTML file was not available. Captured
  and inspected ledger and drawer screenshots at 1440x900, 1920x1080, 390x844,
  and 430x932 using isolated synthetic records. Corrected narrow KPI alignment.
- Lint, types, production build, 24 unit/integration tests, and 12 Chromium
  browser tests passed. Browser coverage includes review and cancellation,
  filtering and CSV output, detail deep-link reload, source navigation, manual
  posting, ledger persistence, and existing assistant/offline workflows.

### Reporting controls, Review Center, and Settings polish

- Aligned reporting selects and action buttons on Overview and Analytics.
  Custom dates wrap separately. Import records now opens Review Center.
- Separated workbook upload from the staged queue, and backup creation from
  restore. Settings retains a shortcut to historical import. No ledger,
  staging, or encryption rules changed.
- Lint, build (including types), 24 unit/integration tests and 12 browser tests
  passed. Checked layout, filter controls, workbook rejection, and navigation
  at 1440 and 390 CSS px; captured synthetic browser screenshots.

## Cloud Glass motion system

- Added Motion for React and centralized entrance, spring, layout, and timing
  presets. The mounted shell stays in place during route changes. Added shared
  selection indicators, sidebar width motion, tab and button feedback, a
  single moving desktop composer, new-turn and draft feedback, bounded ledger
  row motion, exact KPI crossfades, and transformed chart bars.
- Kept native modal focus and scroll behavior for animated drawers and bottom
  sheets. Edited manual entries ask before discarding or switching type.
  Saved notifications remain tied to successful ledger writes. No financial,
  storage, or inference rules changed.
- Motion follows system reduced-motion preference; continuous decorative
  animations pause in hidden tabs. Kept the Motion bundle separate from the
  app entry and confirmed offline reload in Playwright.
- Lint, type checking, production build, 24 unit/integration tests, and 12
  Chromium browser tests passed. Additional production-preview runs passed at
  1440x900 and 390x844, including reduced motion, repeat drawer open/close and
  focus restoration, first-send focus, a shortened mobile viewport, a long
  conversation, and search/filtering against 401 synthetic transactions.
  Verified an incoming turn in a second tab did not pull a reader away from
  older messages. Captured desktop/mobile WebM recordings.
- Chromium DevTools metrics showed 21, 18, and 14 measured layout events in
  the desktop, mobile, and reduced-motion runs respectively. Observed
  long tasks up to 195 ms desktop and 257 ms emulated mobile in the recorded
  stress run; this is not a frame-rate or device benchmark. The real software
  keyboard and physical-device performance remain unverified. Build emitted
  non-blocking dependency module-directive warnings.

## Reviewed historical posting backend

- Added a local service that posts one explicitly approved staged transaction. Sales require selection of the exact unit; expenses require selection of operating or linked selling cost. Candidate links, missing required values, and conflicting source IDs are not posted. Unknown optional costs stay unknown.
- Ledger schema v3 adds unique historical source keys without changing existing rows. The source workbook, sheet, and row remain attached to each posted record and survive encrypted backup and restore. Retrying a posted row returns the original record instead of writing a duplicate.
- Verified with synthetic data only: 26 unit/integration tests, 12 desktop/mobile Chromium tests, lint, type checking through the build, and production build passed (non-blocking dependency module directive warnings).
- Review Center has not been wired to this service. Next: approval controls with explicit sale matching and posted status, then a workflow for resolving conflicting source rows. No existing staged or workbook data was accessed or posted.

## Review Center approval

- Added transaction-type filtering, explicit row verification, selection of an exact unsold inventory unit for sales, and operating or linked selling expense classification.
- Posted rows retain their review-queue entry and link to Business Records, where source workbook, sheet, and row are visible. Candidate links and incomplete or conflicting rows cannot post.
- Verified with synthetic data: 26 unit/integration tests, 14 desktop/mobile Chromium tests, lint, type checking and production build passed. No existing user rows were accessed or posted.
- Conflict resolution and private workbook mapping verification remain separate follow-ups.

## Historical import and reconciliation lifecycle

- Root cause: staging preserved workbook rows but had no bulk commit, editable overlays, outcome-aware historical sales, or way to update an existing sale with an explicit inventory match. The earlier single-row approval required a linked unit and treated imported purchases as available.
- Main changes: the Import Center and Reconciliation Center share the staged data but expose separate actions. Workbook batches retain staging counts and dates for new uploads; older rows and their source coordinates are unchanged. Local worksheet counts come from the stored staging rows, not reference targets. Source previews distinguish retained original fields from legacy normalized fields.
- Added atomic bulk approval with revenue/acquisition preview, individually editable review fields, skip/discard/restore, source revision exclusion, and exact duplicate protection. Bulk excludes possible matches to manual/conversation transactions; those require individual review. Database schema v4 persists corrections, exclusions, failed attempts, and match decisions. Staging schema v2 adds batch history without resetting the original table.
- Completed unlinked historical sales contribute revenue but no gross profit. Failed, pending and swap sales stay visible without ordinary revenue. Unverified historical purchase units are excluded from available stock. Inventory references verify existing units rather than creating duplicates. Reconciliation confirms or rejects suggested matches without re-posting or deleting a purchase or sale; the unique unit index still prevents double assignment.
- Business Records retains source and outcome, and standard ledger analytics update from posted data. The Review Center batch totals distinguish source rows, posted transactions, and recorded profitability coverage.
- Historical regression targets supplied by the user remain comparison targets: 102 purchases, 135 sales, 123 successful, 97 inventory rows, PHP 3,322,204 revenue, PHP 2,007,564 purchase prices, PHP 297,494 profit after known costs, 52 sales with calculable profit, 71 without, and 135 issues. The reported 405 staged rows and their exact worksheet breakdown were not independently read or verified; the Workbook batches panel shows counts from the user's local database. No real records were accessed, posted, or modified. A sanitized workbook is needed to independently validate mapping and reconcile target differences. Older staging may lack source values needed for bulk approval.
- Limitations: inventory worksheet rows remain references, not standalone stock; verify a posted purchase to mark availability. Unclassified expenses and unknown sale outcomes need individual review. Staging is still stored separately from the encrypted ledger archive. Advanced AI reconciliation and automatic source matching are not enabled.

- Implementation entry points: `src/services/import-export/HistoricalImport.tsx`, `ReviewApproval.tsx`, `ReconcileMatch.tsx`, `VerifyStock.tsx`, `history.ts`, `workbook.ts`, and `post-reviewed.ts`; accounting and migrations live in `src/services/analytics/`, `src/services/backup/archive.ts`, and `src/database/ledger.ts`.
- Verified 29 unit/integration tests, lint, TypeScript, and the production build. Synthetic coverage includes atomic rollback, legacy review and ledger upgrades, non-ordinary and unlinked sales, match idempotency, correction persistence, availability rules, and backup recovery.
- Playwright reported 16 passing tests on desktop and mobile Chromium against the final production build. Inspected the rendered Import/Reconciliation layout in both viewports. Browser tests verified bulk approval, explicit matching, saved status after reload, and normal ledger flows.

## Customers and reminders

- Enabled Customers and Reminders in the desktop sidebar and mobile More menu. Added locally editable customer profiles and product requests with optional budget, condition, and follow-up date.
- Active requests suggest possible available stock by product/model and preferred brand. The app does not infer asking price from acquisition cost or assume a condition match. Follow-up drafts are editable for manual copying; nothing is sent.
- Added dated tasks with Manila due labels, completion and reopening, plus a single follow-up action sourced directly from the request. Ledger schema v5 adds the local stores, and encrypted backup and restore retain them.
- Remaining: link purchases to customers, add price-aware matching when sale listings have asking prices, and build scheduled automations. No external service or private dataset was used.
- Verification: 30 unit/integration tests and 18 browser tests passed using synthetic data. After the customer deep-link refinement, lint and production build passed again, along with the 4 targeted customer/reminder and backup tests on desktop and mobile Chromium.

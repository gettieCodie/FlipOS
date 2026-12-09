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

## Customer purchase history

- Reviewed project guidance, the existing implementation and tests, and the clean tracked working tree before continuing the next local task.
- Completed sales can be explicitly linked, reassigned, or unlinked in the Business Records drawer; customer purchase history opens the original sale. Links are local, never inferred, and never alter amounts, outcomes, or stock links.
- An atomic, compare-before-write update validates the customer and completed sale, and rejects stale edits. An optional sale field preserves IndexedDB compatibility; old backups remain readable and new archives validate and restore customer links.
- Verification: lint, TypeScript, production build, 30 unit/integration tests, and the targeted customer workflow in desktop and mobile Chromium passed. Synthetic coverage verified missing customers, stale updates, unchanged sale fields, unlinking, backup/restore, and a purchase-history link after reload.
- Next task: capture an explicit asking price on available inventory and use it to assess request budgets without using acquisition cost as a price. Scheduled automations, live inference configuration, and sanitized workbook regression verification remain open.

## Inventory asking prices and budget matching

- Available verified units now have an optional asking price, editable or clearable from Inventory. The ledger validates a positive integer-centavo value, rejects sold/unverified units and stale updates atomically, and leaves acquisition costs, recorded sale prices, and analytics unchanged.
- Customer demand matching compares recorded asking prices to inclusive budget bounds. Unknown prices remain possible but explicitly show that the budget has not been verified. Whole-term model matching avoids false matches such as X-T1 against X-T100. Condition still requires manual verification.
- Existing records and archives remain compatible; no IndexedDB migration was required. New archives retain asking prices on each unit.
- Verified: lint, type checking, production build, 30 unit/integration tests, and 4 targeted desktop/mobile Chromium tests covering inventory price entry, matching, customer workflow, and backup. Synthetic tests also verify price boundaries, invalid prices, stale edits, and archive recovery.
- Next: add local, in-app reminder automation, starting with inventory aging. Condition-aware matching, background notifications, live inference verification, and private workbook regression remain open.

## In-app inventory aging reminders

- Reminders now lists verified available units that reached a configurable 30-, 60-, or 90-day milestone (defaults). Each unit appears once at its highest reached threshold. The app derives alerts from current stock and Manila calendar dates; it does not create duplicate tasks or alter inventory, record prices, or change dashboard reporting buckets.
- Thresholds are validated and stored as browser-local preferences, with no IndexedDB migration. The in-app view refreshes while open or when returning to it. Threshold preferences are not in encrypted backups and there are no background notifications.
- Verification: 31 unit/integration tests, lint, type checking, and the production build passed. The aging test covers inclusive boundaries, highest milestone, and invalid thresholds. All four targeted desktop/mobile Chromium tests passed, including persisted custom thresholds after reload. The reminder browser test now waits for the persisted list update before reloading.
- Next task: add an in-app daily business check-in with a Manila-date completion marker. Weekly briefings, backup reminders, live inference verification, and sanitized workbook regression remain open.

## In-app daily business check-in

- Added a Reminders panel summarizing purchases, completed sales, recorded revenue, and expenses logged on the current Manila business date. It uses the existing ledger summary and links to chat for missing activity. Checking in does not post transactions.
- IndexedDB v6 adds one completion marker per business date. Repeated or concurrent completion is idempotent, and stale clicks cannot mark a different day complete. Encrypted backups include markers; older databases and backups remain compatible.
- Reminders now shares a single refreshed Manila date with check-ins, inventory aging, and due labels. No background scheduler or notification was added.
- Next task: an in-app weekly business briefing. Backup reminders, physical-device checks, live inference, and sanitized workbook regression remain open.
- Verified with synthetic data: lint, type checking, production build, 31 unit/integration tests and 8 targeted desktop/mobile Chromium tests passed. Tests covered concurrent completion, encrypted archive recovery, persistence after reload, and Manila midnight rollover while the page stays open.

## In-app weekly business briefing

- Added a Reminders briefing with this Manila week to date and last completed Monday-Sunday week. It reuses ledger calculations for sales, revenue, purchase spending, known costs, profit after known costs, and cost coverage. Verified stock and review issues are explicitly current workspace totals rather than historical snapshots.
- Reused the Overview week calculation and extracted shared Review Center status calculation. Fixed the defect where sold historical units still appeared to need current-stock verification.
- No database schema, financial rules, or background scheduling changed. Verified with synthetic data: 33 unit/integration tests, 10 targeted desktop/mobile Chromium tests, lint, types, and production build passed. Coverage includes year-boundary weeks, sold historical stock, period switching, and Review Center navigation.
- Next task: in-app backup recency reminders. Scheduled delivery, physical-device checks, live inference, and sanitized workbook reconciliation remain open.

## In-app backup recency reminder

- Reminders now displays missing, recent, or due backup status, with a Settings link. Backups become due after seven Manila calendar days. Existing valid browser-local dates are reused; invalid or future dates do not suppress the reminder.
- Fixed the backup screen to use the same Manila date for the filename and recency marker. Failure to remember the local marker no longer masquerades as failed encryption/download preparation. No storage schema or archive format changed, and the marker confirms preparation, not file retention.
- Verified: 34 unit/integration tests, 8 targeted desktop/mobile Chromium tests, lint, type checking via the production build, and the build passed. Tests covered missing and invalid dates, six-versus-seven-day boundaries, download status changes, and restoring the same synthetic archive.
- Next task: ongoing record-completeness prompts for posted activity. Historical staging backup, physical-device verification, live inference, and sanitized workbook checks remain open. There are no background notifications.

## Posted-record completeness prompts

- Reminders derives one prompt per incomplete posted purchase or completed sale and links to its original Business Records drawer. It flags unknown acquisition and selling costs, missing verified links, and unconfirmed payment/platform details. Explicit zero costs are valid; non-completed sales do not generate completed-sale prompts.
- Prompts are recalculated from the current ledger, with no duplicate stored tasks, schema migration, transaction edits, or changes to financial rules. Historical staging issues remain separate in Review Center.
- Verified: 35 unit/integration tests, 6 targeted desktop/mobile Chromium tests, lint, types, and production build passed. Synthetic checks covered grouping, unknown versus zero, sale outcome handling, and opening the original record from the prompt.
- Next task: audited corrections for posted records so verified missing details can be filled without overwriting their history. No background notifications or live inference changes were added.

## Audited corrections for posted details

- Purchase and completed-sale drawers now allow corrections to additional acquisition costs, direct selling costs, payment status, and sales platform. The user supplies a reason. Blank costs remain unknown. Base amounts, dates, sale outcome, and inventory links are unchanged.
- IndexedDB schema v7 adds a correction audit store. Current detail values and their before-and-after audit entry update atomically; stale writes are rejected and no-op saves create no history. Record history and encrypted backups retain the edits and their reasons. Old backups remain valid.
- The posted-record prompt clears when its last missing detail is filled. The existing profit calculations use corrected costs without changing revenue recognition or adding payment records.
- Verified: 36 unit/integration tests, 8 targeted desktop/mobile Chromium tests, lint, type checking and production build passed. Synthetic coverage includes validation, stale and no-op saves, recalculation, audit restoration, and correcting an unknown cost to zero from Reminders.
- Next task: audited voids and reversals for committed transactions. Corrections to base amounts, dates, outcomes, and inventory links are outside this detail-correction workflow. No private data was used.

## Audited voids for erroneous posted transactions

- Business Records can void posted purchases, sales, and expenses with an explicit reason. Original dates, amounts, and unit links remain visible; the void reason and timestamp survive reload and encrypted backup/restore. Reports exclude the erroneous entry for its original period. This is not a cash refund or a physical-return workflow.
- Ledger schema v8 indexes active sale assignments separately from preserved unit history. Voids are idempotent, release verified inventory for resale, and reject dependency conflicts such as a purchase with an active sale or a sale with active linked expenses. Legacy links migrate to the unique active index and old archives rebuild it on restore.
- Updated stock selection, reconciliation, demand-facing availability, dashboards, and completeness prompts to exclude voided records where applicable. Historical source references are retained. Fixed an existing desktop drawer sizing defect exposed by the longer void form: the confirmation now remains scrollable within the viewport.
- Verified 38 synthetic unit/integration tests, including old-index migration, concurrent void and resale, linked-expense protection, report recalculation, and archive recovery.
- Next task: model actual returns and refunds separately from voids, with an explicit cash/payment treatment and verified handling of returned stock. Existing linked expenses are not silently voided or moved.
- Lint, type checking, production build, and all 22 desktop/mobile Chromium browser tests passed after fixing the drawer viewport bug. The browser workflow checks that the void reason survives reload and the released unit is available to sell.

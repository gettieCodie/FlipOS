# FLIPOS — MASTER SOFTWARE DEVELOPMENT SPECIFICATION

## 1. YOUR ROLE

Act as a senior full-stack software engineer, AI application engineer, software architect, UI/UX designer, data engineer, QA engineer, and DevOps engineer.

Your responsibility is to design, implement, test, and prepare for deployment a functional, production-oriented application called **FlipOS**.

Do not build a superficial prototype, a static dashboard, a landing page, or a generic CRUD application.

Build a reliable software product that can be used in the daily operations of an actual small business and demonstrated as a professional software engineering portfolio project.

Make pragmatic engineering decisions. Avoid unnecessary dependencies, premature optimization, excessive abstraction, microservices, and enterprise-level complexity that is inappropriate for a single-developer side project.

## 2. PRODUCT OVERVIEW

**Product name:** FlipOS

**Tagline:** Your business, one conversation at a time.

**Product category:** AI-powered business productivity, recordkeeping, and intelligence application.

**Pilot business:** Galleria Kamera, a Philippine-based camera buy-and-sell business.

**Target users:** Independent resellers, small business owners, secondhand electronics sellers, camera resellers, thrift businesses, and other buy-and-sell businesses.

**Primary platform:** Mobile-first Progressive Web App (PWA), accessible through smartphones, tablets, and desktop browsers.

**Target recurring operating cost:** PHP 0, subject to free-tier limits.

### Product vision

FlipOS is a personal AI business secretary that allows business owners to describe their daily activities through natural conversation.

The system interprets these conversations, prepares structured business records, identifies missing information, requests confirmation, saves verified transactions, updates inventory, and generates actionable business analytics.

The user should not need to manually navigate several forms just to record ordinary business activities.

The primary user experience is:

**Open FlipOS → Describe business activities → AI interprets the message → Review proposed records → Confirm → Dashboard automatically updates.**

The application must remain useful even when the AI provider or internet connection is unavailable.

## 3. REAL BUSINESS CONTEXT

The pilot business currently operates through social media and direct customer transactions.

It does not require an online store, public product catalog, customer checkout, or e-commerce website.

Its existing problems include:

- Forgotten purchases, sales, and expenses.
- Inconsistent manual business recordkeeping.
- Disconnected Excel spreadsheets.
- Repeated and inconsistent product identifiers.
- Missing acquisition costs.
- Unmatched purchases and sales.
- Inaccurate inventory visibility.
- Difficulty calculating realized profit.
- Difficulty tracking available business capital.
- Forgotten customer inquiries.
- Lack of reliable sourcing and business performance analytics.

The system must address these problems rather than simply displaying attractive charts.

### Historical dataset

The following historical figures were reported during the previous consolidation and dashboard preparation:

- 102 purchase records.
- 135 sale records.
- 123 successful sale records.
- 97 inventory entries.
- PHP 3,322,204 in recorded ordinary sales revenue.
- PHP 2,007,564 in recorded purchase prices.
- PHP 297,494 in profit after known costs for matched sales.
- 52 successful sales with calculable profit after known costs.
- 71 successful sales without calculable profit.
- 135 historical review issues.

These figures are historical import reconciliation targets, not values to hardcode into the application.

The known profit figure is partial and must never be presented as total business net profit.

## 4. NON-NEGOTIABLE PRODUCT REQUIREMENTS

1. The application must work on mobile devices.
2. The AI assistant must be the primary user interface.
3. Business records must persist after refreshing or closing the application.
4. All dashboard metrics must be calculated from stored records.
5. Core recordkeeping must work without internet access after initial application installation.
6. AI-generated financial transactions must require explicit user confirmation.
7. The application must support English and Taglish business conversations.
8. Missing information must remain unknown rather than being fabricated.
9. Duplicate transactions must be detected and prevented where possible.
10. All financial calculations must use deterministic business logic.
11. The application must provide backup and restoration functionality.
12. The application must not require paid subscriptions for its intended single-user MVP.
13. Real customer and financial information must never be bundled into public application assets or committed to Git.
14. Every visible button and interactive feature in the production MVP must perform its intended function.
15. Do not claim a feature works unless it has been implemented and tested.

## 5. TECHNOLOGY STACK

Use the following stack unless a documented technical incompatibility requires an alternative.

### Frontend

- React
- TypeScript with strict mode
- Vite
- Tailwind CSS
- shadcn/ui
- Lucide React
- React Router
- Zustand for lightweight UI state
- React Hook Form
- Zod for runtime validation
- Recharts for data visualization

### Database and persistence

- IndexedDB
- Dexie.js
- Versioned database migrations
- Repository-based data access

IndexedDB is the authoritative local database for the MVP.

Do not use localStorage as the primary business database.

### AI

- Cloudflare Workers AI
- Configurable AI provider adapter
- Schema-constrained structured output where supported
- Server-side inference endpoint
- Zod validation of all AI responses
- Deterministic manual-entry fallback

Select an available, appropriately licensed, free-tier-compatible model capable of structured extraction.

Verify current model availability and API requirements using official documentation.

Keep the model configurable. Do not tightly couple business logic to a specific model identifier.

### Progressive Web App

- Vite PWA plugin
- Workbox where appropriate
- Web application manifest
- Service worker
- Offline application shell
- Installable application icons

### Testing and quality

- Vitest
- React Testing Library
- Playwright
- ESLint
- Prettier
- GitHub Actions

### Deployment

- Cloudflare Workers with static assets and a protected AI API endpoint
- Wrangler
- Free hosting subdomain
- HTTPS

Do not enable paid services, purchase domains, upgrade plans, or create billable infrastructure without explicit user approval.

Use currently supported dependency versions, commit the dependency lockfile, and document required runtime versions.

## 6. APPLICATION ARCHITECTURE

Use a modular monolith and a local-first architecture.

Separate the following responsibilities:

- Presentation and UI components.
- Feature-specific application logic.
- Domain models and business rules.
- Database repositories.
- AI provider integrations.
- Analytics calculations.
- Import and export services.
- Validation and reconciliation.
- Automation and reminder services.

### Data flow

1. The user enters a message.
2. The original message is saved locally.
3. The application determines whether AI processing is available.
4. Relevant, minimal business context is retrieved locally.
5. The AI returns structured proposed actions.
6. The application validates these actions.
7. Existing inventory and transactions are matched.
8. Ambiguous details are clarified.
9. A transaction preview is displayed.
10. The user confirms, edits, or rejects proposed records.
11. Approved records are saved atomically.
12. Analytics and inventory views update.
13. Audit and automation events are recorded.

AI-generated output must never directly execute arbitrary database operations.

All writes must pass through application-controlled, validated domain services.

### Offline behavior

When offline:

- Load the cached application interface.
- Read existing business records.
- Display dashboards and analytics.
- Allow manual transaction entry.
- Save conversational messages as pending drafts.
- Allow previously prepared drafts to be reviewed and confirmed.
- Preserve all committed records.

When internet access returns:

- Allow the user to process pending AI messages.
- Do not automatically confirm or duplicate pending transactions.
- Maintain clear processing and error states.

Do not falsely indicate that AI inference is running locally when the application is actually using a cloud provider.

## 7. APPLICATION NAVIGATION

Create the following primary pages:

### Desktop sidebar

- AI Assistant
- Overview
- Business Records
- Inventory
- Analytics
- Customers
- Review Center
- Reminders
- Settings

### Mobile bottom navigation

- Chat
- Overview
- Records
- Inventory
- More

Secondary modules must be accessible through the More menu.

Use responsive layouts and mobile-friendly touch targets.

The AI Assistant must be the default landing page.

## 8. MODULE A — AI BUSINESS ASSISTANT

This is the flagship feature of FlipOS.

Create a polished conversational interface inspired by modern AI chat applications.

### Required functionality

- Persistent conversations.
- New conversation creation.
- Conversation history.
- Rename and archive conversations.
- Search previous messages.
- Multiline text input.
- English and Taglish understanding.
- Suggested conversation starters.
- AI processing indicators.
- Pending-message indicators.
- Error handling and retry.
- Structured transaction preview cards.
- Individual transaction editing.
- Individual and batch confirmation.
- Draft rejection.
- Links to confirmed business records.
- Context retrieval from existing business records.

Deleting or archiving a conversation must never silently delete confirmed business transactions.

### Example user message

“Bumili ako today ng Fujifilm XT100 for 18k. Nabenta ko yung Sony A6000 for 25k, tapos nagastos ako ng 200 sa shipping. May naghahanap din ng XA5 under 20k.”

The assistant must identify:

1. Purchase: Fujifilm X-T100, PHP 18,000.
2. Sale: Sony A6000, PHP 25,000.
3. Selling expense: Shipping, PHP 200.
4. Customer request: Fujifilm X-A5, budget below PHP 20,000.

The assistant must determine which details are missing, including:

- Exact inventory unit sold.
- Payment status.
- Payment method when relevant.
- Transaction date if ambiguous.
- Whether shipping is associated with a particular item.
- Whether a customer request requires further identification.

Ask only questions that materially affect the transaction.

Do not unnecessarily interrogate the user.

### Supported conversational intents

- Record purchase.
- Record sale.
- Record expense.
- Record customer payment.
- Record supplier payment.
- Record partial payment.
- Record owner contribution.
- Record owner withdrawal.
- Record internal account transfer.
- Update inventory status.
- Record customer inquiry.
- Create reminder.
- Correct existing transaction.
- Ask about business performance.
- Ask about inventory.
- Ask about profitability.
- Ask about sales trends.
- Request a business summary.

Complex transactions such as swaps, returns, and refunds must either follow validated business workflows or be routed to manual review.

Never approximate their financial treatment.

### Natural language requirements

Recognize ordinary business expressions such as:

- “18k” = 18,000.
- “2.5k” = 2,500.
- “Nabenta ko” = sale activity.
- “Bumili ako” = purchase activity.
- “Nagastos ako” = expense activity.
- “Fully paid” = completed payment.
- “Downpayment” = partial payment.
- “Kahapon” = yesterday relative to the configured local date.
- “Last week” = a potentially ambiguous historical period that may require clarification.

Use Asia/Manila as the default business timezone.

### AI response contract

Define a discriminated union schema for proposed actions.

Each response must contain, as appropriate:

- Intent or response type.
- Human-readable assistant message.
- Proposed actions.
- Extracted fields.
- Missing required fields.
- Clarification questions.
- Candidate record matches.
- Warnings.
- Source message identifiers.

Each proposed action must have a unique draft identifier.

Use strict runtime schemas.

If the AI returns malformed JSON, unsupported actions, invalid amounts, or nonexistent record identifiers, reject the unsafe output and provide a recoverable error.

Do not silently fabricate a successful extraction.

## 9. MODULE B — BUSINESS RECORDS

Build a unified searchable recordkeeping interface.

### Record categories

- Purchases.
- Sales.
- Expenses.
- Payments.
- Owner contributions.
- Owner withdrawals.
- Account transfers.
- Customer inquiries.
- Business notes.

### Required functionality

- Search records.
- Filter by transaction type.
- Filter by date range.
- Filter by product, customer, supplier, or payment method.
- Sort by date and amount.
- View transaction details.
- Create records manually.
- Edit records through validated workflows.
- Void or correct committed records with an audit trail.
- Export filtered records.
- Display the originating conversation.
- Distinguish imported, manually created, and AI-assisted records.
- Distinguish confirmed, incomplete, draft, voided, and reviewed records.

Provide meaningful empty states, loading states, error states, and success feedback.

Never include fake transactions in the actual business workspace.

## 10. MODULE C — INVENTORY MANAGEMENT

The application must support unit-level inventory tracking.

Different physical cameras of the same model must have different inventory identifiers.

For example:

- GK-INV-0001: Fujifilm X-T100 purchased for PHP 18,000.
- GK-INV-0002: Fujifilm X-T100 purchased for PHP 20,000.

They must not be treated as interchangeable when calculating realized profit.

### Inventory fields

- Unique ID.
- Product brand.
- Product model.
- Category.
- Serial number, when available.
- Condition.
- Acquisition date.
- Purchase cost.
- Associated acquisition costs.
- Repair and preparation costs.
- Target selling price.
- Actual selling price.
- Supplier.
- Customer.
- Status.
- Notes.
- Source references.
- Created and updated timestamps.

### Inventory statuses

- Incoming.
- Received.
- Available.
- Reserved.
- Sold.
- Under repair.
- Returned.
- Written off.
- Unverified historical inventory.

Define valid inventory state transitions.

Reject impossible transitions, including selling an already sold item without first processing a valid reversal or return.

### Inventory detail page

Display:

- Item information.
- Complete acquisition cost.
- Associated expenses.
- Current status.
- Estimated selling margin.
- Realized profit, if sold and calculable.
- Days held in inventory.
- Purchase and sale information.
- Activity timeline.
- Related records.

Do not count unverified historical inventory as current available stock.

## 11. MODULE D — BUSINESS DASHBOARD

Build a production-quality analytics dashboard with real database-driven calculations.

### Global filters

- Today.
- This week.
- This month.
- This year.
- All time.
- Custom date range.

Transaction-based metrics must respect the selected reporting period.

Point-in-time metrics such as inventory value and cash balance must clearly display their effective date.

### Financial KPIs

- Recorded sales revenue.
- Purchase spending.
- Cost of goods sold.
- Gross profit.
- Profit after known costs.
- Net profit, only when applicable data is complete.
- Operating expenses.
- Recorded cash inflows.
- Recorded cash outflows.
- Average selling price.
- Gross profit margin.
- Profit calculation coverage.

### Operational KPIs

- Items purchased.
- Items sold.
- Verified available inventory.
- Inventory acquisition value.
- Reserved inventory.
- Average days to sell.
- Aging inventory.
- Pending customer inquiries.
- Records requiring reconciliation.

### Required charts

- Monthly revenue trend.
- Revenue versus cost of goods sold.
- Known profitability trend.
- Sales by brand.
- Best-selling product models.
- Revenue by sales channel.
- Expense category breakdown.
- Inventory aging.
- Record completeness.
- Sales transaction status.

Charts must have:

- Readable labels.
- Appropriate currency formatting.
- Responsive containers.
- Accessible summaries.
- Empty-data handling.
- Accurate denominators.
- Clearly labeled reporting periods.

Never use randomly generated analytics in the real workspace.

### Data quality indicators

Display the number and proportion of transactions with:

- Missing acquisition costs.
- Missing selling prices.
- Missing dates.
- Missing sales channels.
- Unverified inventory links.
- Missing payment details.

When financial information is incomplete, explicitly label derived metrics as partial.

## 12. MODULE E — BUSINESS INTELLIGENCE

Implement deterministic analytics functions that can also be accessed through the AI assistant.

### Required analytical functions

- Revenue by period.
- Sales volume by brand.
- Sales volume by model.
- Average acquisition cost.
- Average selling price.
- Average realized profit for matched sales.
- Profit margin by product.
- Inventory aging.
- Average days between acquisition and sale.
- Revenue by sales platform.
- Historical supplier performance.
- Customer demand patterns.
- Missing-record analysis.

### Natural language analytics

Support questions such as:

- “Magkano kinita ko this month?”
- “Ano best-selling camera ko?”
- “Which camera model has the highest profit?”
- “Magkano nakatali sa inventory?”
- “Anong cameras ang matagal nang hindi nabebenta?”
- “Which platform generates the most sales?”
- “What should I consider sourcing next?”
- “What records have I forgotten to complete?”

The AI must retrieve computed metrics from approved analytics functions.

It must not independently invent or calculate business totals from unstructured conversation history.

When making recommendations, display the supporting evidence, reporting period, relevant sample size, and material limitations.

Do not implement machine-learning forecasting in the initial MVP.

## 13. MODULE F — CUSTOMERS AND DEMAND TRACKING

Implement lightweight customer relationship management.

### Customer information

- Customer identifier.
- Name or nickname.
- Contact method.
- Platform.
- Purchase history.
- Notes.
- Communication preferences.

### Customer requests

- Requested product.
- Preferred brand.
- Preferred model.
- Budget range.
- Condition preference.
- Inquiry date.
- Status.
- Follow-up date.

When a new item becomes available, compare it with active customer requests.

Generate potential buyer suggestions based on product compatibility, budget, and request status.

Use transparent rule-based matching rather than misleading AI-generated purchase probabilities.

Do not automatically message customers.

Provide suggested follow-up drafts that the owner can review and send manually.

## 14. MODULE G — RECONCILIATION CENTER

Build a dedicated review interface for incomplete and uncertain transactions.

### Issue types

- Missing purchase cost.
- Missing selling price.
- Missing date.
- Missing platform.
- Missing payment information.
- Ambiguous inventory match.
- Potential duplicate.
- Invalid inventory transition.
- Unverified imported transaction.
- Unmatched purchase or sale.
- Unsupported complex transaction.

Allow the user to:

- View issue details.
- Inspect source information.
- Compare candidate matches.
- Confirm the correct match.
- Correct missing values.
- Mark an issue as reviewed.
- Reopen previously resolved issues.

Candidate purchase-to-sale matches must never be automatically treated as confirmed links based only on brand and model.

Preserve unresolved records without inventing values.

The assistant should help resolve historical issues through conversational clarification.

## 15. MODULE H — AUTOMATIONS AND REMINDERS

Implement an internal, lightweight event-driven automation service.

Do not use paid Zapier, Make, or n8n subscriptions.

### Core automations

**Purchase confirmed**

- Create or update inventory.
- Record relevant financial activity.
- Recalculate dashboard metrics.
- Check completeness.

**Sale confirmed**

- Validate inventory availability.
- Record the sale.
- Update inventory status.
- Record verified payments.
- Calculate applicable profit.
- Update analytics.

**New available inventory**

- Search active customer requests.
- Create potential buyer suggestions.

**Daily business check-in**

- Summarize recorded daily activities.
- Ask whether other purchases, sales, or expenses occurred.
- Save check-in completion status.

**Inventory aging**

- Identify items held for 30, 60, and 90 days.
- Allow thresholds to be configured.

**Record completeness**

- Flag missing transaction information.
- Prevent duplicate review issues for the same unresolved problem.

**Weekly business briefing**

- Summarize revenue, recorded costs, known profit, inventory, and outstanding issues.

**Backup reminder**

- Remind the user if no recent backup exists.

All automation actions must be idempotent.

Maintain execution status and failure information.

For the MVP, evaluate scheduled tasks when the application opens, resumes, or remains active.

Do not promise reliable background execution while a mobile browser or PWA is closed.

## 16. DATABASE DESIGN

Create a normalized, versioned logical database structure.

Suggested entities:

- `businesses`
- `products`
- `inventoryItems`
- `purchases`
- `purchaseItems`
- `sales`
- `saleItems`
- `expenses`
- `payments`
- `accounts`
- `financialEntries`
- `customers`
- `suppliers`
- `customerRequests`
- `conversations`
- `messages`
- `transactionDrafts`
- `inventoryMovements`
- `reviewIssues`
- `reminders`
- `automationRuns`
- `auditLogs`
- `importBatches`
- `settings`

Consolidate entities only when doing so produces a simpler, equally reliable implementation.

### Database requirements

- Stable UUID identifiers.
- Unique transaction and import references.
- Validated relationships.
- Explicit nullable fields for unknown historical information.
- Versioned migrations.
- Indexed fields for common searches.
- Atomic writes for related records.
- Referential-integrity checks in domain services.
- No accidental cascade deletion of committed financial records.
- Created and updated timestamps.
- Record provenance.
- Audit history.

Maintain a business identifier where useful for future extensibility, but do not implement a full multi-tenant SaaS platform in the MVP.

## 17. FINANCIAL BUSINESS RULES

Financial integrity is more important than visual appearance.

### Currency handling

- Default currency: PHP.
- Store monetary values as integer centavos.
- Convert imported decimal amounts safely.
- Do not rely on floating-point arithmetic for financial totals.
- Format amounts using Philippine currency conventions.

### Accounting rules

**Revenue**

Recognize ordinary sales revenue based on completed sales, independent of whether payment has been fully collected.

**Acquisition cost**

Include the purchase price and appropriate directly attributable costs required to bring the item into saleable condition.

**Cost of goods sold**

Recognize the acquisition cost of inventory when that inventory is sold.

**Gross profit**

Sales revenue minus cost of goods sold.

**Profit contribution**

Gross profit minus applicable direct selling costs.

**Net operating profit**

Gross profit minus applicable selling and operating expenses, without double-counting costs already included in cost of goods sold.

If expenses are incomplete, label results as profit after known costs rather than complete net profit.

**Cash balance**

Opening balance plus confirmed cash inflows minus confirmed cash outflows.

If opening balances are unknown, display recorded net cash movements rather than claiming to know actual available cash.

### Additional rules

- Purchasing inventory does not immediately recognize its entire cost as an operating expense.
- A partial payment is not an additional sale.
- Customer deposits must not be double-counted as revenue.
- Owner withdrawals are not ordinary business expenses.
- Owner contributions are not sales revenue.
- Transfers between business accounts are not income or expenses.
- Unknown amounts must not be silently converted to zero.
- Shared acquisition costs require explicit allocation.
- Failed or voided sales must not count as completed revenue.
- Swap transactions must be tracked separately until their financial treatment is verified.
- Historical sales without verified purchase costs must be excluded from complete profit calculations.
- Refunds and reversals must preserve their original transaction history.

Document these rules and implement corresponding unit tests.

## 18. HISTORICAL EXCEL DATA IMPORT

The application will use the following existing private workbook when provided:

`Galleria_Kamera_Business_Dashboard.xlsx`

Alternative consolidated source:

`Galleria_Kamera_Consolidated_Records.xlsx`

Original source workbooks:

- `nov 2025-nov 2026.xlsx`
- `tgk.xlsm`

Inspect actual workbook sheets, columns, cell types, formulas, cached values, and data formats before implementing mappings.

Do not assume workbook content based solely on filenames.

### Import workflow

1. Select a workbook locally.
2. Parse available worksheets without executing macros.
3. Detect and map supported columns.
4. Display import preview.
5. Validate records.
6. Identify potential duplicates.
7. Separate malformed or incomplete rows.
8. Show import summary.
9. Request confirmation.
10. Commit the import atomically.
11. Preserve source references.
12. Generate reconciliation issues.
13. Verify analytics against imported data.

### Expected worksheets

- Purchases.
- Sales.
- Inventory.
- Candidate Links.
- Review Queue.
- Drafts.
- Legacy Metadata.
- Source Rows.
- Source Links.

Treat dashboard and summary worksheets as references, not additional transactions.

### Import requirements

- Support repeated import attempts without duplicating records.
- Preserve original identifiers where possible.
- Normalize brand and model variations.
- Preserve unknown values.
- Preserve candidate links without confirming them.
- Safely handle Excel date formats.
- Flag ambiguous dates.
- Retain source worksheet and row references.
- Never execute embedded Excel macros.
- Process private data locally.
- Do not upload workbooks to the AI provider.

After importing the actual workbook, compare results against the historical targets in Section 3.

Investigate and document any discrepancies.

If the workbook is not available, create the importer and synthetic test fixtures. Do not claim that real business data has been imported.

## 19. UI/UX DESIGN SYSTEM

The application must look like a polished modern productivity and fintech product.

Avoid generic admin templates, excessive gradients, oversized decorative cards, unnecessary illustrations, and cluttered interfaces.

### Design direction

- Minimalist.
- Professional.
- Calm.
- Premium but understated.
- Data-focused.
- Conversational.
- Mobile-first.

### Cloud Glass

Use the [Cloud Glass design system](./DESIGN_SYSTEM.md) for palette, component
composition, and accessibility. Keep financial surfaces opaque and use
glass selectively in the assistant, mobile navigation, and transient framing.

### Typography

Use Inter or a comparable locally bundled sans-serif font.

Use clear heading hierarchy, consistent spacing, and tabular numerals where appropriate.

### Interface requirements

- Responsive desktop sidebar.
- Mobile bottom navigation.
- Light and dark themes.
- Consistent component styling.
- Accessible form labels.
- Keyboard navigation.
- Visible focus states.
- Large touch targets.
- Helpful empty states.
- Skeleton loaders where appropriate.
- Toast notifications.
- Confirmation dialogs for consequential actions.
- No horizontal overflow on ordinary mobile screens.
- Graceful support for reduced-motion preferences.

The chat interface should be visually simple.

Place the conversation in the center, provide a sticky message composer, and display proposed business transactions as editable cards.

## 20. SECURITY AND PRIVACY

Treat all business records as sensitive.

### Required safeguards

- No secrets in frontend bundles.
- No API tokens committed to Git.
- No real customer records in public demo data.
- No private workbook bundled into the deployed application.
- No raw business messages in production server logs.
- Runtime validation of external inputs.
- Content Security Policy appropriate for the application.
- Safe rendering of user and AI text.
- No arbitrary HTML execution.
- Strict AI action allowlists.
- Prompt-injection resistance through separation of instructions and untrusted data.
- Explicit confirmation for financial changes.
- Request size and token limits.
- AI endpoint authentication.
- Server-side rate limiting.
- Graceful handling of quota exhaustion.
- Dependency security review.

### AI endpoint security

Use a protected Cloudflare Worker endpoint.

Prefer same-origin requests and an owner-only authentication policy, such as Cloudflare Access, if supported by the deployment configuration.

Validate authentication at the server.

Do not rely on hiding API routes or embedding a shared secret in frontend JavaScript.

Fail closed if authentication is unavailable or misconfigured.

If a secure zero-cost online AI configuration cannot be established, disable online inference and preserve manual or pending-message functionality.

Send only the minimum required context to the AI provider.

Redact unnecessary customer contact information.

Require opt-in before enabling online AI processing.

Do not describe cloud-based AI processing as fully private or completely offline.

### Local storage limitations

IndexedDB records are not automatically application-level encrypted.

Do not falsely claim otherwise.

Document reliance on device security and browser isolation.

Warn users about storage clearing, browser eviction, device loss, and private browsing limitations.

Request persistent browser storage where supported.

## 21. BACKUP, RESTORE, AND EXPORT

Because FlipOS contains real financial information, backup and restore are mandatory.

### Required functionality

- Full versioned business database export.
- Password-encrypted backup files using Web Crypto and authenticated encryption.
- Appropriate password-based key derivation with random salts and nonces.
- Restore preview.
- Backup schema validation.
- Compatibility checking.
- Explicit confirmation before replacing existing data.
- Protection against partial or corrupted restores.
- CSV exports for financial records.
- Excel-compatible exports.
- Last successful backup indicator.

Never store backup passwords.

Before destructive restoration or reset, require a clear warning and offer a backup of existing records.

Cross-device synchronization is not part of the initial MVP.

For the MVP, encrypted backup and restore can transfer a workspace between devices.

Explain clearly that phone and laptop data do not automatically synchronize.

Do not implement an unsafe automatic merge.

## 22. MOBILE AND PWA REQUIREMENTS

The application must be installable on supported Android and iOS browsers through their respective home-screen installation workflows.

Implement:

- Valid application manifest.
- Appropriate app icons.
- HTTPS deployment.
- Offline service worker.
- Cached application shell.
- Offline fallback page.
- Online and offline status indicators.
- Pending AI message queue.
- Safe service worker update handling.

Do not cache authenticated AI responses or sensitive API requests in the service worker.

The app must preserve its database after service worker updates.

Support mobile keyboard behavior, safe-area insets, scrolling, touch interaction, and responsive chart sizing.

For initial voice input, allow users to use their phone keyboard's existing dictation features.

Dedicated speech recognition and text-to-speech may be implemented later.

Do not make unsupported claims about offline voice recognition.

## 23. PROJECT STRUCTURE

Use a maintainable structure approximately equivalent to:

```text
flipos/
├── src/
│   ├── app/
│   ├── components/
│   │   ├── ui/
│   │   ├── charts/
│   │   └── layouts/
│   ├── features/
│   │   ├── assistant/
│   │   ├── dashboard/
│   │   ├── records/
│   │   ├── inventory/
│   │   ├── analytics/
│   │   ├── customers/
│   │   ├── reconciliation/
│   │   ├── automations/
│   │   └── settings/
│   ├── domain/
│   │   ├── entities/
│   │   ├── schemas/
│   │   └── rules/
│   ├── database/
│   │   ├── schema.ts
│   │   ├── migrations/
│   │   └── repositories/
│   ├── services/
│   │   ├── ai/
│   │   ├── analytics/
│   │   ├── finance/
│   │   ├── import-export/
│   │   └── backup/
│   ├── hooks/
│   ├── stores/
│   └── utils/
├── worker/
│   ├── index.ts
│   ├── auth/
│   └── ai/
├── public/
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── fixtures/
│   └── e2e/
├── docs/
├── .github/
│   └── workflows/
├── .gitignore
├── .env.example
├── package.json
├── wrangler.jsonc
├── AGENTS.md
├── IMPLEMENTATION_PLAN.md
├── PROGRESS.md
└── README.md
```

Keep the structure proportionate to actual implementation needs.

Do not create unnecessary empty directories or abstractions.

## 24. IMPLEMENTATION PHASES

Complete development through vertical, testable increments.

### Phase 0 — Repository inspection and planning

- Inspect the existing working directory.
- Determine whether the repository is empty or contains an existing project.
- Do not overwrite unrelated projects.
- Inspect available business data files.
- Identify technical constraints.
- Create `AGENTS.md`.
- Create `IMPLEMENTATION_PLAN.md`.
- Create `PROGRESS.md`.
- Document architectural decisions and assumptions.

Then proceed with implementation without requesting unnecessary approval.

### Phase 1 — Functional application foundation

Implement:

- Application scaffolding.
- Responsive navigation.
- Design system.
- Local database.
- Domain schemas.
- Manual purchase entry.
- Manual sale entry.
- Manual expense entry.
- Inventory creation and updates.
- Basic revenue and profit calculations.
- Functional dashboard.
- Database persistence.
- Initial unit tests.

Acceptance criterion: A user can record a purchase and subsequently sell the same item, with accurate financial and inventory updates after refreshing the application.

### Phase 2 — AI assistant

Implement:

- Conversational interface.
- Persistent messages.
- AI provider abstraction.
- Secure inference endpoint.
- Structured action extraction.
- Clarification workflow.
- Transaction preview cards.
- Confirmation and rejection.
- Inventory matching.
- Multiple transactions per message.
- Duplicate prevention.
- Error recovery.

Acceptance criterion: A single Taglish message describing multiple business activities produces editable, validated records that correctly update the application after confirmation.

### Phase 3 — Historical data and analytics

Implement:

- Excel import.
- Import previews.
- Duplicate import protection.
- Data reconciliation.
- Date filtering.
- Brand and model analytics.
- Channel analytics.
- Profitability coverage.
- Inventory aging.
- Natural-language analytical queries.

Acceptance criterion: Analytics are derived from actual imported or manually confirmed records and correctly distinguish complete from incomplete data.

### Phase 4 — Mobile, automation, and recovery

Implement:

- PWA installation.
- Offline application shell.
- Pending conversation processing.
- Daily business check-ins.
- Inventory aging reminders.
- Customer demand tracking.
- Backup and restore.
- Responsive mobile improvements.

Acceptance criterion: The application can be installed on a supported phone, used for offline manual recordkeeping, reopened without data loss, and restored from an encrypted backup.

### Phase 5 — Production hardening

Implement and verify:

- Authentication for online AI.
- Server-side rate limiting.
- Security headers.
- Error boundaries.
- Loading and empty states.
- Accessibility.
- Financial integrity tests.
- Import regression tests.
- Offline recovery tests.
- Mobile browser testing.
- Automated CI pipeline.
- Deployment configuration.
- Private-data protection.
- Documentation.

Do not claim production readiness while critical failures or untested deployment requirements remain.

### Phase 6 — Portfolio preparation

Create:

- Synthetic demo workspace.
- Application screenshots.
- Architecture diagram.
- Database documentation.
- Technical case study.
- Demonstration instructions.
- Resume-ready project description.

Keep the synthetic demo separate from real business records.

Prefer a separate browser origin or deployment for the public demo.

## 25. REQUIRED TEST SCENARIOS

Implement automated tests for at least the following cases:

| Scenario | Expected result |
|---|---|
| Purchase for PHP 18,000 | Purchase and inventory records are created |
| Sell the item for PHP 25,000 | Inventory is sold; gross profit equals PHP 7,000 |
| Add PHP 200 direct selling expense | Profit contribution equals PHP 6,800 |
| Purchase remains unpaid | No immediate cash outflow is recorded |
| Partial customer payment | Receivable balance updates without duplicating revenue |
| Two identical camera models | Separate inventory units are maintained |
| Ambiguous camera sale | Confirmation requires the correct inventory match |
| Attempt to sell the same unit twice | Second sale is rejected |
| Confirm the same draft twice | Only one transaction is committed |
| AI invents a nonexistent inventory ID | Invalid action is rejected |
| AI returns malformed JSON | Recoverable validation error is displayed |
| AI provider is unavailable | Original message remains saved |
| App is offline | Manual entry and existing records remain available |
| Refresh after saving | Records remain intact |
| Import the same workbook twice | Duplicate records are not created |
| Unknown acquisition cost | Profit is marked unavailable or partial |
| Owner withdrawal | Cash decreases without changing operating profit |
| Internal account transfer | No revenue or expense is created |
| Failed sale | Excluded from completed revenue |
| Void a confirmed transaction | Compensating change and audit record are preserved |
| Restore invalid backup | Existing data remains unchanged |
| Restore with incorrect password | No records are modified |
| Upgrade service worker | Existing database remains intact |
| Unauthorized AI API request | Request is rejected |
| AI free quota exhausted | AI disabled temporarily; manual functions continue |

Add tests for additional edge cases identified during implementation.

Use synthetic data in automated tests.

## 26. PERFORMANCE REQUIREMENTS

The app should perform well on ordinary mobile devices with datasets containing thousands of records.

- Avoid unnecessary re-rendering.
- Use indexed database queries.
- Paginate or virtualize long record lists when needed.
- Lazy-load heavy analytics and import functionality.
- Avoid loading entire workbooks or conversation histories unnecessarily.
- Bound AI context length and output size.
- Do not call AI to render dashboards or calculate routine metrics.
- Measure performance rather than claiming unsupported benchmark results.

Prioritize responsiveness and reliability over unnecessary visual effects.

## 27. OUT OF SCOPE FOR VERSION 1.0

Do not implement the following unless the core application has been completed and the user explicitly requests expansion:

- Public e-commerce storefront.
- Customer checkout.
- Online payments.
- Subscription billing.
- Multi-tenant SaaS.
- Complex employee role management.
- Automatic cloud synchronization.
- Direct GCash or banking integrations.
- Automated social media messaging.
- Autonomous purchasing or selling.
- Predictive machine learning.
- Fully offline phone-based large language models.
- Advanced receipt and screenshot OCR.
- Dedicated voice transcription.
- Native App Store or Google Play releases.

Design extension points where appropriate, but do not introduce unnecessary infrastructure for future features.

## 28. PRODUCTION RELEASE CRITERIA

The MVP is ready for actual business use only when:

- Core recordkeeping workflows function.
- Financial calculation tests pass.
- Inventory cannot be accidentally double-sold.
- AI-generated actions are validated and confirmed.
- Records persist across sessions.
- Database migrations are safe.
- Offline manual entry functions.
- Backup and restoration are tested.
- The AI endpoint is authenticated.
- Quota exhaustion is handled safely.
- No sensitive information is bundled into public assets.
- Mobile interfaces have been tested.
- Critical user journeys pass end-to-end tests.
- Type checking, linting, and production build succeed.
- Deployment and recovery procedures are documented.
- Known limitations are explicitly disclosed.

Do not hide incomplete functionality behind polished UI.

## 29. DOCUMENTATION REQUIREMENTS

Create a professional README containing:

- Project overview.
- Real-world problem statement.
- Main features.
- Screenshots of implemented features.
- Technology stack.
- System architecture.
- Local installation instructions.
- Required environment variables.
- AI provider configuration.
- Testing instructions.
- Deployment instructions.
- Data privacy considerations.
- Backup and recovery instructions.
- Known limitations.
- Future development roadmap.

Create documentation explaining:

- Database schema.
- Financial calculation rules.
- AI transaction validation.
- Historical import mapping.
- Offline architecture.
- Security decisions.
- Automated testing strategy.

Provide commands for development, testing, type checking, building, and deployment.

## 30. CODING AGENT EXECUTION RULES

Follow these instructions throughout implementation:

1. Inspect the repository before making changes.
2. Preserve existing unrelated files.
3. Work in clearly defined implementation phases.
4. Prefer functional vertical slices over building every screen first.
5. Run relevant tests after completing each substantial feature.
6. Fix errors before proceeding.
7. Never silently ignore TypeScript or linting errors.
8. Avoid `any` unless explicitly justified.
9. Do not use hardcoded business metrics.
10. Do not fabricate database responses.
11. Do not leave nonfunctional production buttons.
12. Do not use simulated AI responses outside clearly labeled demo and test modes.
13. Never bypass validation to make a demonstration work.
14. Do not expose secrets or real business data.
15. Do not install paid services or deploy billable resources.
16. Update `PROGRESS.md` after each phase.
17. Record architecture decisions and deviations from this specification.
18. Report test results accurately.
19. Identify blockers and unverified assumptions.
20. Continue implementation when reasonable defaults can resolve minor uncertainties.
21. Ask for input only when credentials, missing business rules, irreversible actions, or significant product decisions genuinely require user involvement.
22. Never claim deployment success without verification.
23. Never claim production readiness solely because the UI renders.
24. Do not rewrite functioning modules unnecessarily.
25. Maintain a working application between implementation phases.

When context limits are approaching, document completed tasks, remaining work, relevant files, unresolved problems, and the next implementation step so another coding agent can continue without losing project context.

## 31. FIRST EXECUTION INSTRUCTION

Start by inspecting the repository and available files.

Create the implementation plan and architectural decision summary.

Then begin implementing Phase 1.

Do not stop after providing a plan.

Create actual project files, install necessary dependencies, implement functional features, run tests, and report the results.

If the repository is empty, initialize a new application.

If the repository contains an unrelated project, create an isolated FlipOS project rather than modifying that project.

Do not require the historical Excel workbook or AI credentials to begin developing the core application.

Use clearly labeled synthetic fixtures for development and testing.

Build the application incrementally until the release criteria are satisfied or an external dependency requires user action.

At the end of each completed phase, provide:

- Features implemented.
- Important files created or modified.
- Tests executed and their results.
- Remaining issues.
- Architecture decisions.
- Next implementation tasks.

The final product must be a functional, mobile-first AI business assistant that solves real reseller recordkeeping problems.

Build FlipOS as a product that its owner can genuinely depend on, not merely a portfolio mockup.
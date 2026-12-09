# FlipOS

FlipOS is a local-first business assistant for independent resellers. Start on **Chat**, describe a purchase, sale, or expense in English or Taglish, review the proposed records, and explicitly confirm what should post.

## Run locally

Requires Node.js 24+ and npm. No account, API key, or environment variable is needed for local operation.

```sh
npm ci
npm run dev
```

Try **“Bumili ako ng Sony A6000 for 18k.”** Confirm the purchase, then try **“Nabenta ko yung Sony A6000 for 25k, fully paid.”** The local extractor is rule-based, not a model. It supports common phrasing and requests missing values through editable drafts. **Business Records** is the manual fallback. **Overview** shows recorded metrics and **Inventory** tracks exact physical units.

## Data, reporting, and recovery

React, TypeScript, and Vite provide the UI. Dexie accesses IndexedDB; version 2 adds conversations, messages, and drafts without changing existing ledger stores. Confirmed drafts and ledger records commit in the same transaction and keep links to the original conversation. Unique sale links prevent double-selling. Linked selling expenses are distinct from operating expenses; record a fee either on the sale or as a linked expense, not both. PHP amounts are stored in centavos and transaction dates use Asia/Manila. Profit after known costs is not net profit.

**Review Center** has two workflows. In **Import Center**, choose a workbook batch, filter or search its staged records, then review an individual row or choose **Approve eligible records** for bulk posting. Confirm the totals before posting. A sale with an unknown outcome needs review; record a completed sale without an inventory link when the revenue is confirmed but the acquisition is not. In **Reconciliation Center**, verify the exact purchase unit for a posted sale, reject a suggested match, or verify current stock. Confirming a match does not post another sale. Historical stock is excluded from availability until verified. Workbook references and available source fields are preserved; corrections are stored separately. If older staging did not capture a necessary field, enter it from the source or leave the row in review. The private workbook layout has not been independently verified.

**Settings** also makes password-encrypted ledger backups. Keep the downloaded file and password separately. To recover, open an empty workspace, preview the file, then confirm restore. Existing workspaces are never overwritten. The historical review queue is stored separately and is not covered by this archive. Browser storage itself is not encrypted by FlipOS or synced across devices.

Build and visit the production preview once online to install the offline app shell. Use HTTPS (or localhost) for service workers and backup encryption. The development server does not install a service worker.

## Customers and reminders

Use **Customers** to keep local profiles and product requests. Active requests can show possible matches against available stock by product/model and preferred brand. Confirm asking price and condition separately; inventory cost is not a quote. Follow-up drafts are editable and are never sent automatically. **Reminders** lists dated tasks and active request follow-ups in the Manila business calendar. Completing a follow-up clears its current date; edit the request to schedule another. No background notifications are sent.

## Optional online inference

Online mode is off by default. The checkbox lets the current assistant session send the current message and Manila business date to the same-origin Worker; no ledger history is sent. Use synthetic details during evaluation. Missing or unavailable inference leaves the message available to retry or process locally.

The checked-in Worker configuration is not deployed. For an authorized deployment, use a Workers Free account, configure an owner-only Cloudflare Access application on the HTTPS hostname, and set `ACCESS_TEAM` and `ACCESS_AUDIENCE` to the Access team slug and application audience. Use the configured AI and rate-limit bindings in [wrangler.toml](wrangler.toml). Workers.dev and preview URLs are intentionally disabled. Verify allowed and denied Access requests and make one opt-in synthetic inference request before enabling real use. The [Cloudflare pricing page](https://developers.cloudflare.com/workers-ai/platform/pricing/) describes the free allowance, and the [JSON Mode guide](https://developers.cloudflare.com/workers-ai/features/json-mode/) lists the default model as supported. Do not upgrade billing for this project.

## Verify

```sh
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Browser tests run on a production preview in isolated desktop and mobile contexts. No private data or live AI calls are needed.

## Codex development and release status

Project definitions in `.codex/agents/` designate architecture, frontend, backend, AI, data, QA, and DevOps. The [official subagents guide](https://learn.chatgpt.com/docs/agent-configuration/subagents) describes their project paths and supported settings.

Read the [engineering rules](AGENTS.md), [master specification](docs/MASTER_SPECIFICATION.md), [implementation plan](IMPLEMENTATION_PLAN.md), and [progress log](PROGRESS.md). This is not production-ready: live inference, private workbook mapping, device installation/update testing, payment ledgers, audited corrections, customer purchase-history linking, and scheduled automations are still pending.

# FlipOS implementation plan

1. **Foundation — implemented:** mobile-first React/TypeScript/Vite application, versioned IndexedDB, exact-unit inventory, manual transaction entry, and reporting.
2. **Milestone A: Assistant-first shell — implemented:** default Chat, responsive navigation, persistent conversations, manual fallback, and editable transaction cards.
3. **Milestone B: Conversational logging — implemented locally:** English/Taglish rule-based fallback, validated provider interface, exact unit matching with clarification, manual payment review, and audited single/batch posting. The optional authenticated hosted provider still requires configuration and a verified synthetic live call.
4. **Milestone C: Business intelligence — partially implemented:** database-driven reporting and local workbook staging with duplicate and reconciliation checks. Review Center supports bulk approval, individual corrections, revision exclusion, and explicit matching of posted historical sales. Verify mappings and historical financial regression targets using an authorized sanitized sample.
5. **Milestone D: Recovery and release — partially implemented:** production offline shell and encrypted ledger backups. Verify real phones, service-worker updates, configured Access identity and recovery exercises; extend recovery to the separate historical queue. Add audited corrections, payment tracking, and remaining modules as separate slices.

6. **Customers and reminders - initial slice implemented:** local profiles, product requests, available-stock suggestions, manual follow-ups, dated tasks, and explicit links from completed sales to customer purchase histories. Explicit asking prices support budget-aware matching. In-app inventory aging reminders are implemented. Daily business check-ins are implemented. Weekly business briefings are implemented. In-app backup recency reminders are implemented. Reminders flags incomplete posted records. Posted purchase-cost and completed-sale detail corrections now preserve an audit trail. Audited voids now reverse erroneous ledger entries and release verified stock. Refunds and actual returns still need a separate workflow.

## Architecture decisions

- Browser-local modular monolith; no hosted data persistence, sync, or third-party traffic unless explicitly opted into online inference.
- Preserve schema v1 stores; v2 adds conversations, messages, and draft lifecycle; v3 indexes historical provenance to prevent duplicate posting. A unique linked sale represents sold status. Confirmation uses the same validators as manual writes.
- Store PHP in integer centavos and use Manila dates. Unknown amounts remain unknown; dashboard profit is partial when costs are incomplete.
- Stage historical Excel rows separately instead of automatically linking or recognizing unverified transactions. Never use private records during development.
- No deployment, purchased infrastructure, or billing changes without authorization.

# FlipOS engineering rules

Read [the master specification](docs/MASTER_SPECIFICATION.md), [implementation plan](IMPLEMENTATION_PLAN.md) and [progress](PROGRESS.md) before changing code.

- Ship small, working vertical slices in a local-first modular monolith. Keep UI, validated writes and deterministic analytics separate. Avoid speculative dependencies and infrastructure.
- Store PHP in integer centavos, preserve unknowns, and report profit after known costs separately from net profit. Use Asia/Manila business dates. Link completed sales to exact physical units and calculate COGS only on sale.
- Validate inputs at the domain boundary; enforce uniqueness and atomic writes in IndexedDB. Version schemas, retain provenance, and preserve committed history in corrections.
- Treat AI output as untrusted proposals. Validate against an allowlist and require explicit confirmation; never let a model write directly.
- Use synthetic fixtures only. Do not read private customer records or commit secrets, workbooks, databases, backups or generated exports. Do not add paid services or deploy without authorization.
- The lead owns shared contracts, migrations, dependencies and integration. Assign non-overlapping paths before work. Prefer delegated read-only research and review; use separate worktrees for parallel writers. Never edit the same files concurrently or spawn nested agents.
- Run lint, types, relevant tests and production build; run browser verification for critical UI workflows. Record actual results and gaps in PROGRESS.md; don't claim unverified behavior.

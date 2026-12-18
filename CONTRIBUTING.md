# Contributing to Energytropy

Thanks for helping. The most valuable contributions are small, verifiable, and boring.

## Quick start

```bash
git clone https://github.com/Victor-Enginner/Energytropy.git
cd Energytropy
npm install
npm run typecheck
npm test
npm run build
npm run dev -- catalog --free
```

Requires Node.js 22+ (24 recommended). Windows, macOS, and Linux are supported; use
PowerShell or bash as you prefer.

## What we need most

1. **Catalog updates** — a new official free tier, a corrected model id, a fixed limit,
   or a removed provider. Always include `source` and `verified_at`.
2. **Policy contributions** — a new use case with a clear weighting rationale.
3. **Eval tasks** — a small task from a real repository with a deterministic check.
4. **Portability fixes** — Windows path, shell, or encoding issues.
5. **Bug reports** — a broken endpoint or misleading limit with the exact command run.

## What we will not merge

- Providers that require cookie scraping, shared accounts, or ToS violations.
- Inline secrets, `.env` files with values, or API keys in tests or fixtures.
- Paid models added to default policies. Paid is always explicit.
- Claims that free models consistently match paid frontier models on long tasks.
- A custom proxy unless an ADR and evals justify it (see `docs/adr/0001`).
- Generated or padded documentation that restates the obvious.

## Adding a provider or model

Edit `config/providers.yaml`. Keep the entry shape in `docs/PROVIDERS.md`. Check:

- `id` is lowercase `a-z0-9-`; model `id` has no slash; `upstream` is the exact id the
  provider expects.
- `auth.type` is `env` and `auth.name` is the env var the provider documents.
- Add a `keys` block: official key page URL, `effort`, at least one step, and the
  matching `omniroute` provider id. Add `verify.skip` with a reason only when a plain
  `GET` cannot validate the key (for example a public `/models` endpoint).
- `tier` is `free` only for a real, official free tier. Trial credit → `trial`.
- `source` (model) and `docs` (provider) are URLs; `verified_at` is today’s date in
  `YYYY-MM-DD`.
- `limits` numbers are copied from provider docs, and `notes` says what may change.

Then run `npm test`; `tests/catalog.test.ts` validates the real YAML through the schema.

## Adding a policy

Create `config/policies/<id>.yaml` matching `docs/ROUTING.md`. Add it to
`DEFAULT_POLICIES` in `src/core/policy.ts`, add a test in `tests/policy.test.ts`, and add
a row to the tables in `README.md`, `README.pt-BR.md`, and `docs/ROUTING.md`.

## Adding or changing code

- TypeScript strict; keep `noUncheckedIndexedAccess` happy.
- Core and integrations are pure functions or file reads; only key verification, `keys
  push`, `doctor --network`, and `bench` may touch the network or an external process.
- Errors are one clear sentence plus the fix. No stack traces unless
  `ENERGYTROPY_DEBUG=1`.
- New behavior comes with a test in `tests/`. If you change scoring, change
  `tests/planner.test.ts` in the same PR.
- If you change the OpenCode output, update `tests/opencode.test.ts` and verify against
  the current schema at <https://opencode.ai/config.json>.

## Commits and pull requests

- Conventional commits are appreciated (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- One logical change per PR. A provider update and a refactor belong in separate PRs.
- Fill the PR template: what changed, how you verified it, and whether `README`/docs need
  updates.
- CI runs typecheck, tests, and build on Node 22 and 24.

## Documentation style

- README tables list every command or policy; keep them in sync.
- `README.md` is English; `README.pt-BR.md` mirrors it. Update both when behavior
  changes.
- Be plain about limitations. If something is a snapshot, say so.
- Mermaid diagrams are welcome in docs; keep them small and free of color styling.

## Reporting security issues

Do not open a public issue. Follow [`SECURITY.md`](SECURITY.md).

## Code of conduct

Participation is covered by [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).

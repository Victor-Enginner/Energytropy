## What changed

<!-- One logical change. Link related issues: Fixes #123 -->

## How I verified it

- [ ] `npm run typecheck`
- [ ] `npm test`
- [ ] `npm run build`
- [ ] `node bin/energy.mjs bench --dry-run`

<!-- Paste relevant CLI output if behavior changed. Redact keys and private paths. -->

## Checklist

- [ ] No real API keys, `.env` values, or private code in this PR.
- [ ] If the catalog changed: every entry has `source` and `verified_at`, and it is an
      official free tier (not a trial credit or ToS bypass).
- [ ] If a policy changed: `README.md`, `README.pt-BR.md`, and `docs/ROUTING.md` tables
      are updated.
- [ ] If the OpenCode config output changed: `tests/opencode.test.ts` is updated.
- [ ] If paid tiers are touched: a note explains why a paid model is now reachable.
- [ ] Docs updated where behavior changed.

## Notes for reviewers

<!-- Anything non-obvious, trade-offs, follow-ups. -->

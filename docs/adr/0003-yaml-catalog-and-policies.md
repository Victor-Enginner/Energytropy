# ADR 0003 — YAML catalog and policies validated with Zod

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

Routing decisions must be reviewable in a pull request. JSON is noisy for hand edits;
TypeScript constants hide decisions in code. Free-tier data changes often and needs
sources and dates next to each entry.

## Decision

- Provider/model data lives in `config/providers.yaml`; policies live in
  `config/policies/<id>.yaml`.
- Both are validated with Zod **strict** schemas at load time. Unknown keys, missing
  required fields, invalid URLs, and out-of-range scores fail with a clear message.
- `src/core/policy.ts` keeps `DEFAULT_POLICIES` in code as a fallback when a YAML file
  is absent, and to document the expected shape.
- Model keys are `providerId/modelId`; `upstream` is the exact id sent to the provider,
  so a provider model rename does not change the local key.

## Consequences

- Positive: adding a provider is a data-only PR with a source and date.
- Positive: a typo in YAML fails tests instead of silently changing routing.
- Negative: two places describe policies (YAML and `DEFAULT_POLICIES`); tests should
  keep them aligned.
- Negative: Zod is a runtime dependency (small, well-maintained).

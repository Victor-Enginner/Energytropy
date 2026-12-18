# ADR 0001 — Compose existing layers, do not rebuild them

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

A coding agent stack needs four things: a provider gateway with fallbacks, an agent
loop with tools, a human team/workspace layer, and a way to decide which models to
use and verify that the setup works. Several mature open-source projects already own
the first three:

- **OmniRoute** (MIT): OpenAI-compatible `/v1`, provider adapters, quota-aware
  fallback, `auto/*` routing combos.
- **OpenCode**: terminal coding agent, agent loop, compacting, ACP server.
- **OpenBot**: local-first desktop workspace that runs OpenCode via ACP.

## Decision

Energytropy will be a **control plane only**: catalog, policy, planner, config
generation, doctor, and smoke benchmark. It will compose OmniRoute + OpenCode +
OpenBot rather than re-implement the gateway or the agent loop.

## Consequences

- Positive: small codebase, no proxying of prompts, no state to corrupt, easy to audit.
- Positive: improvements in OmniRoute/OpenCode/OpenBot flow to users for free.
- Negative: Energytropy depends on their config schemas; changes there require updates
  in `src/integrations/`.
- Mitigation: integration outputs are pure functions with unit tests, so a schema change
  is a one-file change plus one test.
- Revisit only if evals show OmniRoute cannot express a routing rule we need. Until then,
  no custom proxy.

# ADR 0002 — Free-tier first, paid models opt-in only

- **Status:** Accepted
- **Date:** 2026-12-17

## Context

Free tiers exist, are useful for many coding tasks, and are unreliable: they change
limits without notice, sometimes log or train on prompts, and rarely offer SLAs.
Paid frontier models remain materially better on long-horizon agentic work. A setup
that "helps" by silently falling back to a paid model is a billing incident waiting
to happen.

## Decision

1. Every model has a `tier` (`local`, `free`, `trial`, `paid`) and a `privacy` class
   (`local`, `remote`). The effective tier is the model's own or its provider's.
2. Default policies include only `local`, `free`, and `trial`. `paid` is never in a
   default tier list.
3. The planner and the generated config must make a paid model an explicit choice
   (`tiers` override or a dedicated policy). Docs tell users to hide paid models in
   OmniRoute routing settings.
4. Trial credits are labelled as trial, not free, because they run out.
5. The README states plainly that free models do not consistently match frontier
   models on long tasks.

## Consequences

- Positive: a fresh install cannot silently spend money.
- Positive: users see the trade-off instead of discovering it on a bill.
- Negative: default plans may run out of quota mid-day; the local Ollama/LM Studio
  entry is the intended last hop.
- Negative: keeping the catalog honest is ongoing work; every entry carries `source`
  and `verified_at`.

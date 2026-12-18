# Roadmap

Versions are small and deliberate. A version ships only when its "done" checks pass on
Windows, macOS, and Linux.

## v0.1 — control plane (current)

Done:

- YAML provider catalog (10 providers, 15 models) validated with Zod.
- Six routing policies; weighted planner with filter contract.
- `energy catalog`, `plan`, `init`, `doctor`, `bench`, `version`.
- OpenCode config generator (`providers` block, OmniRoute endpoint, compaction).
- OmniRoute setup guide and env template generation.
- Smoke eval file and JSONL runner with JSON report.
- Unit tests for catalog, policy, planner, OpenCode output, bench parsing.
- CI workflow for typecheck, test, build.

Explicitly not in v0.1: proxy, daemon, UI, secret storage, automatic OmniRoute
provisioning.

## v0.2 — memory and honesty

- Local usage ledger: record per-provider requests/tokens from `bench` and a small
  `energy usage` report, stored under `.energy/` (git-ignored).
- Provider health cache written by `doctor --network`, read by `plan` to demote recently
  failing providers.
- More free providers and current model ids; every change with `source` + `verified_at`.
- JSON Schema export for `providers.yaml` so editors validate it without running the CLI.
- `energy eval` that wraps `bench` with per-repository task files and a tokens-per-pass
  column.
- Windows/macOS/Linux CI matrix.

## v0.3 — recipes

- Team recipes for planner / executor / reviewer across different providers (to avoid
  burning one quota).
- Optional `energy export --target omniroute-combo` that emits a combo JSON matching the
  planned chain, if OmniRoute exposes an import format.
- Starter `opencode.json` variants for `ask` vs `allow` permissions with a security note.
- A `--policy` override file flag so teams can keep policies outside the repo.

## v1.0 — stable surface

- Stable catalog schema and policy schema (semver, migration notes).
- Stable JSON output for every command (`--json` documented as an API).
- Plugin API only if at least two external contributors need it.
- Signed releases and `npx energytropy` publishing.
- Documented deprecation policy for catalog fields.

## Ideas deliberately parked

- **A custom proxy.** Only if evals show OmniRoute cannot express a routing rule we need.
  Until then, rebuilding a gateway is the failure mode ADR 0001 exists to prevent.
- **A web dashboard.** The CLI output and `bench-results.json` are enough until users ask.
- **Automatic account creation / key scraping.** Never. It violates provider terms and
  the project's own rules.
- **A hosted service.** Out of scope; free tiers are the point, and hosting would make
  someone pay.

## How to influence the roadmap

Open an issue describing the workflow that is blocked, not just the feature you want.
The most persuasive roadmap input is a real eval task or a real broken provider entry.

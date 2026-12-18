# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.0] — 2026-12-17

### Added

- Provider catalog (`config/providers.yaml`): 10 providers, 15 models, validated with
  Zod strict schemas. Entries carry tier, privacy class, editorial scores, limits, source,
  and `verified_at`.
- Six routing policies in `config/policies/`: `coding`, `fast`, `reasoning`,
  `local-first`, `cheap`, `vision`. Defaults exclude paid tiers.
- Planner (`energy plan`) with weighted linear scoring, context/tools/vision/privacy
  filters, deterministic tie-breaking, and an ordered fallback chain.
- CLI commands: `catalog`, `plan`, `init`, `doctor`, `bench`, `version`, `help`.
- OpenCode config generator (`energy init --target opencode`) emitting the v2 `providers`
  block pointed at OmniRoute, with compaction defaults.
- OmniRoute setup guide and `.env.energytropy.example` generator (names only).
- Doctor checks for Node, catalog validity, provider env vars, `opencode`/`omniroute`/
  `ollama` on PATH, and optional gateway health (`--network`).
- Smoke benchmark runner with JSONL tasks (`evals/smoke.jsonl`), four expectation types,
  JSON report, and exit code gating.
- Unit tests for catalog validation, policy loading, planner scoring and filters, OpenCode
  output, and benchmark parsing.
- Documentation: English and Portuguese READMEs, architecture, providers, routing, tokens,
  evals, security, design, roadmap, three ADRs.
- Community files: contributing guide, code of conduct, security policy, issue and PR
  templates, CI workflow (Node 22 and 24, typecheck/test/build), bootstrap scripts for
  PowerShell and bash.

### Known limitations

- Catalog limits are a dated snapshot; verify with providers.
- `base_url` does not substitute env vars (e.g. Cloudflare `ACCOUNT_ID`) in v0.1.
- No usage ledger, health cache, or OmniRoute combo export yet (see `docs/ROADMAP.md`).

[Unreleased]: https://github.com/Victor-Enginner/Energytropy/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/Victor-Enginner/Energytropy/releases/tag/v0.1.0

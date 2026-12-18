# Changelog

All notable changes to this project are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
the project follows [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] — 2026-12-18

### Added

- Guided onboarding: `energy onboard` walks through the two free starter keys
  (Google AI Studio + Groq) one at a time — official key page, ordered steps, hidden
  input, a single verification request, and masked save to `~/.energytropy/env` (`0600`,
  `ENERGYTROPY_HOME` override). Non-interactive runs fall back to a printed checklist.
- `energy keys` family: `list` (status table, `--json`), `guide [id...] [--all] [--open]`,
  `set <provider>` (hidden prompt or stdin, verify unless `--no-verify`, `--force`,
  `--out`), `verify` (`--json`, exit 1 on rejected keys), and `push [id...] [--dry-run]`.
- `energy keys push` sends saved keys to a running OmniRoute via
  `omniroute providers add <id> --name energytropy-<id> --credential-stdin`; keys travel on
  stdin, never argv, and output is redacted.
- `energy doctor --verify-keys` checks each saved provider key against its endpoint
  (`GET /models`, or `/key` for OpenRouter) and fails on rejected keys.
- Catalog `keys` block for every key-based provider: official key URL, friction level
  (`easy` / `phone` / `card` / `manual`), ordered steps, and matching OmniRoute provider
  id. New `verify` block: `path` override and `skip` reason (NVIDIA NIM's public
  `/models`).
- `docs/ONBOARDING.md`: zero-account path, starter keys, optional providers, storage and
  precedence rules, verification semantics, OmniRoute hand-off, troubleshooting, and
  security notes.
- Local key file loader: shell environment > `~/.energytropy/env` > `./.env`, loaded at
  CLI startup without overriding existing shell variables.
- 16 new unit tests for env-file handling, masking, key rows, verification statuses
  (including Google-style 400), and OmniRoute push (32 total).

### Changed

- `energy init` next steps now start with `energy onboard`, `energy keys push`, and hiding
  paid models before verifying the gateway.
- README (English and Portuguese) documents the guided setup and the new commands.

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

[Unreleased]: https://github.com/Victor-Enginner/Energytropy/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/Victor-Enginner/Energytropy/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/Victor-Enginner/Energytropy/releases/tag/v0.1.0

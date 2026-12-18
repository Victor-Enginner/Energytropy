# Architecture

Energytropy is a **control plane**. It reads a small catalog and a handful of routing
policies, then produces artifacts a human can review: a plan, an OpenCode config, a
doctor report, and a smoke benchmark. It does not sit in the request path.

```
repo / PR                    your machine
-------------------          -------------------------------------------------
config/providers.yaml   -->  energy key/onboard -> keys (guide, verify, push)
config/providers.yaml   -->  energy catalog  -->  table / JSON
config/policies/*.yaml  -->  energy plan     -->  ordered fallback chain
                      \-->   energy init     -->  opencode.json + env template
                         --> energy doctor   -->  checks (keys, cmds, gateway)
                         --> energy bench    -->  smoke run over HTTP (optional)
```

## Layers

| Layer | Path | Responsibility |
| --- | --- | --- |
| CLI | `src/cli.ts`, `src/index.ts`, `bin/energy.mjs` | Parse argv, dispatch, map errors to exit codes. |
| Commands | `src/commands/*.ts` | One file per subcommand; thin orchestration only. |
| Core | `src/core/*.ts` | Catalog loading/validation, policy loading, scoring, formatting, argv parsing, env rendering, local key file and verification, OmniRoute push. |
| Integrations | `src/integrations/*.ts` | Pure generators for OpenCode config and OmniRoute setup notes. |
| Data | `config/providers.yaml`, `config/policies/*.yaml`, `evals/smoke.jsonl` | Reviewable, versioned inputs. |
| Tests | `tests/*.test.ts` | Unit tests for validation, scoring, config output, and benchmark parsing. |

Core and integrations are pure functions or file reads. Only key verification
(`onboard`, `keys set`, `keys verify`, `doctor --verify-keys`), `keys push`, `doctor
--network`, and `bench` touch the network or an external process, and only when asked.
`keys set` and `onboard` write the single local key file (`~/.energytropy/env`, `0600`).
See `docs/ONBOARDING.md` for the key flow.

## Runtime topology

```
Human ──> OpenBot (team, workspaces) ──> OpenCode (agent loop, ACP)
Human ──> OpenCode (terminal)
                 │  OpenAI-compatible client
                 ▼
            OmniRoute  /v1  (provider adapters, quota-aware fallback)
                 │
   ┌─────────────┼───────────────┬──────────────┐
   ▼             ▼               ▼              ▼
Google AI     Groq, NVIDIA,   OpenRouter,    Ollama / LM Studio
Studio        Cloudflare,     Kilo, Z.ai     (local last hop)
              Cerebras
```

- **OmniRoute** owns adapters, retries, quota tracking, and the `auto/*` combo engine.
- **OpenCode** owns the agent loop, tools, permissions, and compaction.
- **OpenBot** owns the human-facing workspace/team layer and drives OpenCode via ACP.
- **Energytropy** owns what none of them do for you: a normalized catalog, explicit
  policy, reproducible generated config, health checks, and evals.

## Data flow of `energy plan`

1. `loadCatalog()` reads `config/providers.yaml` and validates it with Zod (`strict`).
2. `flattenCatalog()` turns providers × models into flat `Model` records with stable keys
   (`providerId/modelId`) and an effective `tier`/`privacy`.
3. `loadPolicy(id)` reads `config/policies/<id>.yaml` (falls back to built-in defaults).
4. `planModels(models, request, policy)` filters (tier, privacy, context, tools, vision,
   exclude list) and scores each survivor with the weighted formula in `docs/ROUTING.md`.
5. The command prints a table plus an ordered fallback chain, or JSON with `--json`.

No step mutates the catalog or writes files unless `--write`/`--output` is passed.

## Trust boundaries

| Input | Trust | Handling |
| --- | --- | --- |
| `config/providers.yaml` | Repo-reviewed | Zod strict schema; unknown fields fail. |
| `config/policies/*.yaml` | Repo-reviewed | Zod strict schema; numeric weights only. |
| `.env` / environment | Untrusted | Read by name only; never printed or written with values. |
| `~/.energytropy/env` | User-owned secret file | Written `0600` outside repos; read at startup without overriding shell env; values shown only masked. |
| Provider verify response | Untrusted | Status/bodies parsed for key rejection only; raw text is never executed or printed wholesale. |
| Gateway response (`doctor`, `bench`) | Untrusted | Parsed defensively; raw text is never executed. |
| `evals/*.jsonl` | Repo-reviewed | Zod strict schema per line; invalid lines report line number. |

## Why these files exist

- `src/core/planner.ts` is the only place that ranks models. If ranking changes, tests in
  `tests/planner.test.ts` must change with it.
- `src/integrations/opencode.ts` is the only place that knows the OpenCode config shape.
  If OpenCode changes its schema, this file and `tests/opencode.test.ts` move together.
- `src/core/catalog.ts` and `src/core/policy.ts` are the only places that read YAML.

## Non-goals for v0.2

- No proxy, no daemon, no database, no web UI.
- No OS keychain or secret manager: the local key file is a plain env file with
  owner-only permissions. No OAuth flows and no automatic account creation.
- No claim that free models equal paid frontier models on long agentic tasks.

See `docs/adr/` for the decisions behind each boundary.

<p align="center">
  <img src="assets/banner.svg" alt="Energytropy — a free-tier-first control plane for coding agents" width="100%">
</p>

<p align="center">
  <a href="https://github.com/Victor-Enginner/Energytropy/actions/workflows/ci.yml"><img src="https://github.com/Victor-Enginner/Energytropy/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-4AF2A1" alt="MIT"></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/node-%3E%3D22-0B0D10" alt="Node >= 22"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/PRs-welcome-FF4D5E" alt="PRs welcome"></a>
</p>

# Energytropy

**A free-tier-first control plane for coding agents.**

Energytropy makes a multi-model coding setup reproducible on any machine: a provider
catalog, explicit routing policies, OpenCode/OmniRoute config generation, a doctor,
and a small smoke benchmark. It composes tools that already work instead of rebuilding
another gateway.

> **Status:** `v0.2.0` — the core CLI is functional and tested, and onboarding covers
> getting, saving, verifying, and pushing free-tier keys. The provider catalog is a dated
> snapshot, not a promise. Free tiers change; verify before you rely on them.

---

## The problem

A serious coding-agent setup in 2026 is not “pick a model”. It is a pile of moving parts:

- ten provider dashboards, ten keys, ten quota rules;
- free tiers that disappear or change limits without notice;
- a gateway that silently falls back to a paid model;
- a config file that works on one laptop and breaks on the next;
- “benchmarks” that are really one happy-path prompt;
- secrets copied into dotfiles, screenshots, and commits.

Energytropy turns that pile into a small, reviewable control plane.

## What it does

| Command | What it answers |
| --- | --- |
| `energy onboard` | How do I get the two free starter keys without getting lost? |
| `energy keys` | Which key is set, does it work, where is it stored, and how do I send it to OmniRoute? |
| `energy catalog` | Which free models exist right now, with context, tools, limits, and source? |
| `energy plan` | Given a task and a context budget, which models should I try, in what order, and why? |
| `energy init` | What exact `opencode.json` and OmniRoute setup should I use? |
| `energy doctor` | Which keys, commands, and gateway endpoints are actually alive? |
| `energy bench` | Does the chosen model still answer a small, reproducible set of tasks? |

## What it is not

- **Not a model.** It does not train or host weights.
- **Not a gateway.** OmniRoute is the data plane. Energytropy is the control plane.
- **Not a promise of frontier quality for free.** Free tiers are limited, unstable, and
  sometimes train on your prompts. The last 10–30% of hard agentic work still belongs
  to paid frontier models.
- **Not a secret manager.** Keys stay in your environment or in `~/.energytropy/env`
  (owner-only, outside any repository). Nothing is committed or printed.
- **Not a benchmark leaderboard.** The smoke bench proves the pipe works; it does not
  prove a model is better than another.

---

## Architecture

```mermaid
flowchart LR
  subgraph You
    H[Human]
    B[OpenBot<br/>team + workspaces]
  end

  subgraph Agent
    O[OpenCode<br/>terminal / ACP]
    C[Energytropy CLI<br/>onboard · keys · catalog · plan · init · doctor · bench]
  end

  subgraph Data plane
    R[OmniRoute<br/>OpenAI-compatible /v1]
    L[Ollama / LM Studio<br/>local OpenAI-compatible]
  end

  subgraph Providers
    G[Google AI Studio]
    Q[Groq]
    N[NVIDIA NIM]
    F[Cloudflare Workers AI]
    K[OpenRouter / Kilo]
    Z[Z.ai]
  end

  H --> B
  H --> O
  B --> O
  C -. generates config .-> O
  C -. checks health .-> R
  O --> R
  O --> L
  R --> G
  R --> Q
  R --> N
  R --> F
  R --> K
  R --> Z
```

**Why compose instead of rebuild?** OmniRoute already does provider adapters, quota-aware
fallback, and OpenAI-compatible translation. OpenCode already runs the agent loop.
OpenBot already gives agents workspaces and a team. Rebuilding those layers would create
a fourth thing to debug. Energytropy adds the missing discipline: a catalog, explicit
policies, reproducible config, health checks, and evals. See
[`docs/adr/0001-compose-dont-rebuild.md`](docs/adr/0001-compose-dont-rebuild.md).

---

## Quick start

### Requirements

- Node.js **22+** (24 recommended)
- Git
- Optional: [OmniRoute](https://github.com/diegosouzapw/OmniRoute),
  [OpenCode](https://opencode.ai/), [Ollama](https://ollama.com/),
  [OpenBot](https://github.com/nightly-labs/openbot)

### Install

```bash
git clone https://github.com/Victor-Enginner/Energytropy.git
cd Energytropy
npm install
npm run build
npm link          # optional, exposes the `energy` command
```

Windows PowerShell works the same. If `npm link` is blocked by policy, use
`npm run dev -- <command>`.

### Guided setup (start here)

```bash
energy onboard --open
```

Two free keys cover most coding work: **Google AI Studio** (long context, vision) and
**Groq** (very fast edits). `energy onboard` opens each official key page, prompts for the
key with hidden input, verifies it with one request, and saves it to `~/.energytropy/env`
(`0600`, outside any repo). Prefer one step at a time?

```bash
energy keys                    # table: provider, env var, set/missing, effort, key page
energy keys guide --open       # step-by-step for the starter providers
energy keys set groq           # hidden prompt, verify, save
energy keys verify             # re-check every saved key
energy keys push               # send saved keys to a running OmniRoute
```

No account at all? Use local **Ollama** or **LM Studio**, or the anonymous **Kilo
Gateway** — no key needed. Every provider's steps, effort (easy / phone / card), and
troubleshooting live in [`docs/ONBOARDING.md`](docs/ONBOARDING.md).

### See what is free

```bash
energy catalog --free --tools --min-context 128000
```

### Build a fallback chain

```bash
energy plan --task coding --context 200000 --privacy any
```

Example output (scores depend on the current catalog):

```text
Policy: coding — Quality-first coding with a hard preference for free and local tiers.
Task: coding · context: 200k · tools: yes · privacy: any

#  Key                                Upstream                      Score  Tier  Ctx   Why
1  google-ai-studio/gemini-3.8-flash  gemini-3.8-flash              0.83   free  1.0M  4/5 coding, 1.0M ctx, tools, free, vision
2  nvidia-nim/glm-5.3-flash           zai-org/glm-5.3-flash         0.81   free  1.0M  4/5 coding, 1.0M ctx, tools, free, reasoning
3  nvidia-nim/nemotron-3-ultra-550b   nvidia/nemotron-3-ultra-550b  0.79   free  1.0M  4/5 coding, 1.0M ctx, tools, free, reasoning
4  groq/qwen3.8-27b                   qwen/qwen3.8-27b              0.78   free  262k  4/5 coding, 262k ctx, tools, free, vision
5  google-ai-studio/gemini-3.5-flash  gemini-3.5-flash              0.74   free  1.0M  3/5 coding, 1.0M ctx, tools, free, vision
...
```

> Scores are editorial, not a benchmark. Every run of `plan` is deterministic for a fixed
> catalog and policy; only the fallback your gateway actually uses is measured by `bench`.

### Generate the config

```bash
energy init --target all
```

This writes:

- `opencode.json` — OpenCode pointed at OmniRoute’s OpenAI-compatible endpoint;
- `ENERGYTROPY.md` — OmniRoute setup checklist;
- `.env.energytropy.example` — required key names, never values.

Use `--dry-run` to preview and `--force` to overwrite.

### Start the data plane

```bash
npm install -g omniroute
omniroute
```

In the OmniRoute dashboard:

1. Connect at least three free providers — or run `energy keys push` first to hand over
   the keys saved by `energy onboard`.
2. Hide paid models in **Settings → Routing**.
3. Create an endpoint key.
4. Keep the gateway on `127.0.0.1`.

Set the key locally:

```bash
# macOS / Linux
export OMNIROUTE_API_KEY="..."

# Windows PowerShell
$env:OMNIROUTE_API_KEY="..."
```

### Verify

```bash
energy doctor --verify-keys --gateway http://127.0.0.1:20128/v1 --network
energy bench --base-url http://127.0.0.1:20128/v1 --model auto/coding:free
```

---

## Commands

| Command | Description |
| --- | --- |
| `energy onboard [--open] [--no-verify] [--dry-run]` | Guided setup for the two starter keys, with verification and hidden input. |
| `energy keys [list] [--json]` | Key status table: env var, set/missing, effort, key page. |
| `energy keys guide [id...] [--all] [--open]` | Official key page and ordered steps for one or more providers. |
| `energy keys set <provider> [--no-verify] [--force] [--out FILE]` | Verify (unless skipped) and save a key to `~/.energytropy/env` from a hidden prompt or stdin. |
| `energy keys verify [--json]` | Check every saved key against its provider; exit 1 if any is rejected. |
| `energy keys push [id...] [--dry-run]` | Add saved keys to a running OmniRoute using `omniroute providers add --credential-stdin`. |
| `energy catalog [--free] [--local] [--tools] [--vision] [--min-context N] [--provider ID] [--json]` | List the normalized catalog. |
| `energy plan [--task coding\|reasoning\|fast\|vision\|chat] [--context N] [--policy ID] [--privacy any\|local\|remote] [--limit N] [--json] [--write FILE]` | Score and order candidates, then print a fallback chain. |
| `energy init [--target opencode\|omniroute\|all] [--base-url URL] [--model ID] [--output DIR] [--force] [--dry-run]` | Generate OpenCode, OmniRoute, and env templates. |
| `energy doctor [--verify-keys] [--gateway URL] [--network] [--json]` | Check Node, catalog, env vars, saved keys, commands, and gateway health. |
| `energy bench [--base-url URL] [--model ID] [--tasks FILE] [--out FILE] [--dry-run] [--json] [--allow-fail]` | Run the JSONL smoke benchmark. |
| `energy version` | Print the CLI version. |

All commands are deterministic and offline by default, except `doctor --network`,
`keys verify` / `keys set` / `onboard` verification, `keys push`, and `bench`. No prompt
ever leaves your machine unless you run `bench`.

---

## Provider catalog

The catalog lives in [`config/providers.yaml`](config/providers.yaml). It is deliberately
small and reviewable. Add a provider with a PR; include a source and a verification date.

| Provider | Tier | Good for | Caveat |
| --- | --- | --- | --- |
| Google AI Studio | free | long context, vision, planning | quotas vary by model/project; free content may improve Google products |
| Groq | free | fast edits and iteration | small daily limits; model list rotates |
| NVIDIA NIM | free | GLM/Nemotron reasoning | phone verification is common |
| Cloudflare Workers AI | free | cheap text tasks | daily “Neurons” budget; replace `ACCOUNT_ID` |
| OpenRouter | free | one key, many `:free` models | 20 RPM; 50 RPD until 10 credits purchased |
| Kilo Gateway | free | anonymous fallback | 200 req/hour per IP; availability varies |
| Z.ai | free | GLM Flash | concurrency cap; separate international account |
| Cerebras | trial | very fast Qwen | $5 trial credit; card commonly required |
| Ollama | local | privacy, offline, last hop | hardware-bound; set `num_ctx >= 64k` |
| LM Studio | local | desktop local models | tool-calling support depends on the model |

**Free-tier rule:** if a provider requires a cookie, a scraped session, or a bypass of its
terms, it does not belong in this catalog. Use official keys and official free tiers.

---

## Routing policies

A policy is a weighted, filtered view of the catalog. It is intentionally boring and
auditable.

| Policy | Bias | Default filters |
| --- | --- | --- |
| `coding` | coding quality, context, reliability | tools, 64k context, local/free/trial only |
| `fast` | latency | tools, 32k context |
| `reasoning` | reasoning + context | tools, 128k context |
| `local-first` | local privacy | tools, 64k context |
| `cheap` | free capacity | tools, 32k context |
| `vision` | image input | tools + vision, 64k context |

Score:

```text
score = Σ(weight × factor) / Σ(weight)

factor(coding)      = coding / 5
factor(context)     = min(1, model.context / max(2 × requested_context, 64k))
factor(speed)       = speed / 5
factor(reliability) = reliability / 5
factor(free)        = 0 for paid, 1 otherwise
factor(local)       = 1 for local models
```

Policies live in [`config/policies/`](config/policies/). See
[`docs/ROUTING.md`](docs/ROUTING.md) for the full contract and how to add one.

---

## Token and quota discipline

Free tiers fail in three ways: rate limits, context limits, and silent quality collapse.
Energytropy makes the budget explicit:

- **Context:** `energy plan --context` filters models that cannot hold the task. The
  generated OpenCode config uses conservative compaction (`keep 15k`, `buffer 15%`).
- **Output:** `energy bench --max-tokens` defaults to 512 for smoke tests. Real coding
  tasks should set an explicit cap; do not let a model write 32k tokens by accident.
- **Fallback:** the plan is ordered. OmniRoute applies the runtime fallback; the local
  Ollama model is the last hop.
- **One heavy model at a time:** do not run a planner, executor, reviewer, and three
  subagents on the same free quota.
- **Measure per success:** tokens per successful task is more useful than tokens per day.

See [`docs/TOKENS.md`](docs/TOKENS.md).

---

## Evaluation

`energy bench` runs a JSONL file of small tasks against any OpenAI-compatible endpoint:

```bash
energy bench \
  --base-url http://127.0.0.1:20128/v1 \
  --model auto/coding:free \
  --tasks evals/smoke.jsonl \
  --out bench-results.json
```

It reports pass rate, latency, token usage, and the raw answers. The included
[`evals/smoke.jsonl`](evals/smoke.jsonl) is a **pipe check**, not a leaderboard.

To evaluate seriously, add tasks from your own repositories: a real bug, a real diff, a
real failing test, a real review. See [`docs/EVALS.md`](docs/EVALS.md).

---

## Security

- **No secrets in git.** Keys are read from environment variables or the owner-only
  `~/.energytropy/env` file, and are shown only in masked form.
- **Free tiers are not private.** Many log or train on prompts. Do not send client code,
  credentials, or personal data.
- **Prompt injection is real.** A repository can contain text that tells the agent to
  exfiltrate data. Treat repository content as untrusted input.
- **Sandbox untrusted work.** Use a VM, container, or a dedicated user account for
  repositories you do not trust.
- **Review permissions.** OpenCode can run shell commands. Start with `ask`, not `allow`.
- **Respect terms of service.** No cookie scraping, no account sharing, no “free Claude”
  bypasses.

Read [`SECURITY.md`](SECURITY.md) and [`docs/SECURITY.md`](docs/SECURITY.md).

---

## Design principles

1. **Compose, don’t rebuild.** Use the best open-source layer for each job.
2. **Free-first, paid opt-in.** A paid model must be an explicit choice, never a silent fallback.
3. **Explicit beats clever.** A YAML policy you can read is better than a hidden heuristic.
4. **Measure the pipe.** A smoke bench catches dead keys and broken endpoints early.
5. **Boring, portable tech.** Node + YAML + JSON; Windows, macOS, and Linux.
6. **No secrets, no surprises.** Env-only credentials and clear failure messages.

The visual language is documented in [`docs/DESIGN.md`](docs/DESIGN.md): graphite
surfaces, signal green for free/local capacity, entropy red for paid or failure, and
monospace-first typography.

---

## Roadmap

- **v0.1:** catalog, policies, planner, config generator, doctor, smoke bench.
- **v0.2 (current):** guided onboarding — `energy onboard`, `energy keys`
  (list/guide/set/verify/push), and `doctor --verify-keys`.
- **v0.3:** local usage ledger, provider health cache, more free providers, JSON Schema
  for the catalog, `energy eval` with repository tasks.
- **v0.4:** optional proxy mode only if evals prove OmniRoute is insufficient; team
  recipes for planner/executor/reviewer.
- **v1.0:** stable config schema, plugin API, CI on Windows/macOS/Linux, signed releases.

See [`docs/ROADMAP.md`](docs/ROADMAP.md).

---

## Contributing

The most useful contributions are boring:

- add or correct a free provider with a source and `verified_at`;
- add a policy with a clear use case;
- add a real eval task from a real repository;
- improve Windows/macOS/Linux portability;
- report a broken endpoint or a misleading limit.

Read [`CONTRIBUTING.md`](CONTRIBUTING.md). Run:

```bash
npm run typecheck
npm test
npm run build
```

Do not open a PR with a real API key. Do not add a provider that violates its terms.

---

## Acknowledgements

Energytropy stands on open-source work:

- [OmniRoute](https://github.com/diegosouzapw/OmniRoute) — MIT gateway and routing engine.
- [OpenCode](https://opencode.ai/) — terminal coding agent and ACP.
- [OpenBot](https://github.com/nightly-labs/openbot) — local-first agent workspace.
- [Ollama](https://ollama.com/) and [LM Studio](https://lmstudio.ai/) — local inference.
- The free-tier catalogs and communities that keep the numbers honest.

## License

MIT. See [`LICENSE`](LICENSE).

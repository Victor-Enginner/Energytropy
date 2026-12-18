# Routing

Energytropy does not route requests at runtime. It **plans**: a policy filters the
catalog and orders the survivors, and you feed that order to OmniRoute (via its
dashboard or a combo), which performs the runtime fallback.

## Policy file

```yaml
id: coding
description: Quality-first coding with a hard preference for free and local tiers.
weights:            # factor -> weight (any positive numbers; normalized by their sum)
  coding: 0.45
  context: 0.15
  speed: 0.1
  reliability: 0.15
  free: 0.1
  local: 0.05
filters:
  require_tools: true
  min_context: 64000
  require_vision: false
  privacy: any            # any | local | remote
  tiers: [local, free, trial]   # paid must be added explicitly
  exclude: []             # model keys like "groq/gpt-oss-120b"
max_candidates: 6
```

## Factors

| Factor | Value |
| --- | --- |
| `coding` | `model.coding / 5` |
| `speed` | `model.speed / 5` |
| `reliability` | `model.reliability / 5` |
| `context` | `min(1, model.context / max(2 × requested_context, 64 000))` |
| `free` | `0` for `paid`, `1` otherwise |
| `local` | `1` for `privacy: local`, else `0` |
| `reasoning` | `1` if the model supports reasoning, else `0` |
| `vision` | `1` if the model supports image input, else `0` |
| `tools` | `1` if the model supports tool calling, else `0` |

```
score = Σ(weight[f] × factor[f]) / Σ(weight[f])
```

Ties break by larger `context`, then higher `reliability`. Output is deterministic for a
fixed catalog, policy, and request.

## Filtering

A model is eligible only if all of these hold:

1. Its effective `tier` is in the policy's `tiers` (and `request.tools` / policy defaults
   are honored for `require_tools`).
2. If `privacy: local`, `model.privacy` is `local`; if `privacy: remote`, it is `remote`.
3. `model.context >= max(request.context ?? 0, policy.filters.min_context ?? 0)`.
4. If tools are required, `model.tools` is true.
5. If the policy requires vision, `model.vision` is true.
6. Its key is not in `exclude`.

If nothing matches, the command fails with a message naming the active filters and how
to relax them. It never falls back to a paid model.

## Built-in policies

| Id | Weights (summary) | Filters | Use |
| --- | --- | --- | --- |
| `coding` | coding .45, context .15, reliability .15, speed .1, free .1, local .05 | tools, 64k | Default for coding; `chat` tasks map here. |
| `fast` | speed .4, reliability .2, coding .2, context .1, free .05, local .05 | tools, 32k | Small edits, iteration. |
| `reasoning` | coding .3, reasoning .25, context .2, reliability .15, speed .05, free .05 | tools, 128k | Planning, architecture, debugging. |
| `local-first` | local .35, coding .25, reliability .2, context .1, speed .05, free .05 | tools, 64k | Sensitive code; still allows remote by default. |
| `cheap` | free .4, coding .25, context .15, speed .1, reliability .1 | tools, 32k | Maximize free capacity first. |
| `vision` | vision .35, coding .2, context .2, reliability .15, speed .05, free .05 | tools + vision, 64k | Screenshots, diagrams. |

`chat` uses the `coding` policy unless `--policy` is passed.

## How the plan reaches OmniRoute

`energy plan` prints an ordered chain like:

```
Fallback chain:
  google-ai-studio/gemini-3.8-flash
  nvidia-nim/zai-org/glm-5.3-flash
  groq/qwen/qwen3.8-27b
```

In OmniRoute, create a combo in that order (provider/model), or run `auto/coding:free`
if you accept OmniRoute's own scoring. The generated `opencode.json` points at
`auto/coding:free` by default; change it with `energy init --model <omniroute-model>`.

## Local-first without leaks

The `local-first` policy *ranks* local models higher but keeps remote ones eligible.
For a hard guarantee, pass the privacy filter:

```bash
energy plan --task coding --privacy local --context 64000
```

If the local model cannot hold the context, the plan fails; it does not send your prompt
to a remote provider. That is the intended behavior.

## Adding a policy

1. Create `config/policies/<id>.yaml` with the shape above.
2. Add it to `DEFAULT_POLICIES` in `src/core/policy.ts` if it should be built in.
3. Add a test in `tests/policy.test.ts` and, if scoring behavior is new, one in
   `tests/planner.test.ts`.
4. Run `npm run typecheck && npm test && npm run build`.
5. Document it in the table above and in `README.md`.

## Adding a factor

Factors are fixed in `src/core/planner.ts` (`factorsFor`). Adding one is a code change:
extend `factorsFor`, add a test proving weight changes move the score in the right
direction, and document it in the table. Keep factor values in `[0, 1]`.

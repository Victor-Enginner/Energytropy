# Providers

`config/providers.yaml` is the single source of truth. This page explains the fields,
the rules for adding a provider, and the current snapshot.

## Entry shape

```yaml
providers:
  - id: groq                    # lowercase, a-z0-9-
    name: Groq                  # display name
    kind: openai-compatible     # openai-compatible | gateway | local
    base_url: https://api.groq.com/openai/v1
    auth:
      type: env                 # env only; never inline secrets
      name: GROQ_API_KEY
    tier: free                  # local | free | trial | paid (provider default)
    privacy: remote             # local | remote
    docs: https://console.groq.com/docs/openai
    keys:                        # official key page + guided onboarding
      url: https://console.groq.com/keys
      effort: easy               # easy | phone | card | manual
      omniroute: groq            # matching OmniRoute provider id
      steps:
        - "Sign up at console.groq.com (email, Google, or GitHub)."
        - "Open API Keys, create a key, and copy it once — it is not shown again."
    verify:                      # optional key verification hints
      path: /models              # default /models; OpenRouter uses /key
      # skip: "reason"           # do not verify over the network
    notes: "Short caveat shown in docs."
    models:
      - id: gpt-oss-120b        # stable local key; no slash
        upstream: openai/gpt-oss-120b  # exact id the provider expects
        name: GPT-OSS 120B
        context: 131072
        output: 32768
        tools: true
        vision: false
        reasoning: true
        coding: 4               # editorial, 0-5
        speed: 5
        reliability: 4
        tier: free              # optional override of provider tier
        limits:
          rpm: 30
          rpd: 1000
          notes: "Illustrative; check console."
        source: https://console.groq.com/docs/rate-limits
        verified_at: "2026-12-17"
```

Rules enforced by Zod:

- Unknown keys are rejected. Typos fail loudly.
- `source` and `docs` must be valid URLs when present.
- `coding`, `speed`, `reliability` are numbers between 0 and 5.
- `context` is a positive integer; `output` is optional and positive.
- `auth.type` is always `env`; API keys never appear in YAML.
- Every provider with an `auth` block must also have a `keys` block: an official HTTPS
  key page, an `effort` level, at least one step, and the matching OmniRoute provider id
  (`keys.omniroute`). `tests/catalog.test.ts` enforces this so `energy keys guide`,
  `energy onboard`, and `energy keys push` never show a dead end.
- `verify.path` must be a path beginning with `/`; `verify.skip` explains why a key cannot
  be checked with a plain `GET`.

## Rules for adding or changing a provider

1. **Official free tier only.** No cookie scraping, no shared accounts, no “free Claude
   bypass” proxies, no reselling. If it violates the provider's terms, it is rejected.
2. **Cite a source.** `source` + `verified_at` on the model, `docs` on the provider.
3. **Be honest about privacy.** Remote free tiers are `privacy: remote`, full stop.
4. **Trial credit is `trial`, not `free`.** If it runs out or needs a card to unlock,
   label it.
5. **Scores are editorial, not benchmarked.** Keep them relative to the rest of the
   catalog and adjust after your own `energy bench`.
6. **`upstream` must be copy-pasteable** into the provider's OpenAI-compatible endpoint.
7. **One model per entry.** No wildcards; aliases get their own entry.
8. Run `npm test` — `tests/catalog.test.ts` validates the real catalog through Zod.

## Current snapshot (2026-12-18)

| Provider | Kind | Tier | Privacy | Auth env | Effort | OmniRoute | Key page | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Google AI Studio | openai-compatible | free | remote | `GEMINI_API_KEY` | easy | `gemini` | <https://aistudio.google.com/apikey> | Quotas vary; free content may improve Google products. |
| Groq | openai-compatible | free | remote | `GROQ_API_KEY` | easy | `groq` | <https://console.groq.com/keys> | Very fast; small daily limits; key is shown once. |
| NVIDIA NIM | openai-compatible | free | remote | `NVIDIA_API_KEY` | phone | `nvidia` | <https://build.nvidia.com/settings/api-keys> | Phone verification common; 40 rpm; `/models` is public so verify is skipped. |
| Cloudflare Workers AI | openai-compatible | free | remote | `CLOUDFLARE_API_TOKEN` | manual | `cloudflare-ai` | <https://dash.cloudflare.com/profile/api-tokens> | Replace `ACCOUNT_ID` in `base_url`; 10k Neurons/day. |
| OpenRouter | gateway | free | remote | `OPENROUTER_API_KEY` | easy | `openrouter` | <https://openrouter.ai/settings/keys> | Use `:free` models; 20 rpm, 50 rpd below 10 credits; verify uses `/key`. |
| Kilo Gateway | gateway | free | remote | none (anonymous) | — | — | — | 200 req/hour per IP. |
| Z.ai | openai-compatible | free | remote | `ZAI_API_KEY` | easy | `zai` | <https://z.ai/manage-apikey/apikey-list> | GLM Flash free on international site; concurrency cap. |
| Cerebras | openai-compatible | trial | remote | `CEREBRAS_API_KEY` | card | `cerebras` | <https://cloud.cerebras.ai/> | $5 trial credit; card commonly required. |
| Ollama | local | local | local | none | — | — | — | Set `num_ctx >= 64k`; hardware-bound. |
| LM Studio | local | local | local | none | — | — | — | Start local server; tool support depends on model. |

See [`ONBOARDING.md`](ONBOARDING.md) for the guided key flow and troubleshooting.

## Caveats to repeat

- Free-tier limits change without notice. Re-verify before a full day's work.
- Most free tiers log or train on prompts. Do not send secrets or client code.
- Some providers rotate model ids. If an `upstream` stops resolving, open an issue with
  the provider's current id.
- Cloudflare requires editing `ACCOUNT_ID` in the catalog locally, or setting the full
  URL in your gateway; Energytropy does not substitute env vars into `base_url` yet.

## Removing a provider

Delete or comment its block. Never leave a dead provider in the default routing path:
`doctor` reports missing env vars as warnings, but `plan` will still rank it if it is in
the catalog.

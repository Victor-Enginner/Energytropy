# Onboarding: from zero to a working key in minutes

Most people stall before they ever run a model: too many dashboards, unclear free tiers,
keys that are shown once, and no feedback on whether the key actually works. Energytropy
shrinks that to a short, guided path and tells you exactly where each key is saved and
verified.

You do **not** need ten accounts. Pick one of these paths:

| Path | Accounts | What you get |
| --- | --- | --- |
| **0 accounts** | none | Ollama or LM Studio locally; anonymous Kilo Gateway as a remote fallback |
| **2 keys (recommended)** | Google AI Studio + Groq | long-context planning plus very fast edits on free tiers |
| Optional | NVIDIA, OpenRouter, Z.ai, Cerebras, Cloudflare | added later, one at a time |

## The guided path

```bash
energy onboard            # add --open to launch the key pages in your browser
```

For each starter provider, `energy onboard` shows the official key page, the exact steps,
the env var name, and the free-tier limits. Paste the key (input is hidden), and the CLI
makes one verification call to the provider:

- **accepted** → saved to `~/.energytropy/env` (owner-only permissions);
- **rejected** → not saved; fix the key or try again;
- **could not verify** → you choose whether to save it anyway.

Enter skips a provider, `q` stops the wizard. The wizard ends with a status table and the
next commands.

Prefer one step at a time? Use `energy keys`:

```bash
energy keys                          # status table: env var, set/missing, effort, key page
energy keys guide --open             # step-by-step for the starter set (Google AI Studio + Groq)
energy keys set google-ai-studio     # hidden prompt, verifies, then saves
energy keys verify                   # re-check every saved key
energy keys push                     # send saved keys to a running OmniRoute
```

`energy keys guide --all` lists every key-based provider. `energy keys guide groq` prints
only that provider.

## Where keys live, and what reads them

- **Saved keys:** `~/.energytropy/env` (`ENERGYTROPY_HOME` overrides the directory),
  created with `0600` permissions and outside any git repository.
- **Precedence:** shell environment > `~/.energytropy/env` > `./.env`. Existing shell
  variables are never overwritten.
- **Never printed:** the CLI shows only a masked form (`AIza…cdef`). Keys are written from
  a hidden prompt or from stdin, never passed as command-line arguments, and they are not
  written to logs or reports.
- **Loaded automatically:** every `energy` command (including `doctor`, `bench`, and
  `keys push`) loads the local key file at startup. You do not need to `export` anything.

`energy keys set <provider>` accepts a key non-interactively for scripts:

```bash
echo "$GROQ_API_KEY" | energy keys set groq
```

Use `--no-verify` to save without calling the provider, or `--force` to keep a key the
provider rejected (for example when creating the key right after a quota reset).

## How verification works

`energy keys verify` (and `energy verify` inside `set`/`onboard`) sends one request per
saved key: `GET <base_url>/models` with `Authorization: Bearer <key>`. OpenRouter uses
`GET /key` instead. Nothing else leaves your machine.

| Result | Meaning |
| --- | --- |
| `ok` | 2xx from the provider endpoints — the key is valid. |
| `invalid` | 401/403, or a 400 whose body mentions an API key (Google's style). Not saved by `onboard`/`set` unless you pass `--force`. |
| `unverified` | Other HTTP status or a network error. The key may still work; check manually. |
| `skipped` | No key needed, `base_url` still contains `ACCOUNT_ID`, or the catalog marks verification as impossible over a plain `GET` (NVIDIA's `/models` is public). |

`energy doctor --verify-keys` runs the same checks and fails with exit code 1 when any
saved key is rejected.

`energy keys verify --json` and `energy keys list --json` are stable machine-readable
outputs for scripts.

## Zero-account path

No provider account at all is a valid setup:

- **Ollama** — `ollama pull <model>`, then use the OpenAI-compatible endpoint at
  `http://127.0.0.1:11434/v1`. Set `num_ctx >= 64k` for coding.
- **LM Studio** — start the local server (default `http://127.0.0.1:1234/v1`); tool support
  depends on the model.
- **Kilo Gateway** — anonymous free tier, no key; 200 requests/hour per IP.

Point OmniRoute at the local endpoint as the last hop, and run
`energy plan --task coding --policy local-first` to see what stays on your machine.

## Starter providers

### Google AI Studio (env: `GEMINI_API_KEY`, OmniRoute id: `gemini`)

1. Open <https://aistudio.google.com/apikey> and sign in with a Google account (no card).
2. Click **Create API key**, choose or create a project, and copy the key.
3. Paste it into `energy onboard` or `energy keys set google-ai-studio`.

Good for long context (up to 1M tokens on some models), vision, and planning. Free-tier
quotas are small and vary by model and project; free-tier content may be used to improve
Google products. If the key was just created in a brand-new project, give it a minute
before retrying verification.

### Groq (env: `GROQ_API_KEY`, OmniRoute id: `groq`)

1. Open <https://console.groq.com/keys> and sign up with email, Google, or GitHub.
2. Click **Create API Key**. The key is displayed **once** — copy it before closing.
3. Save it immediately: `energy keys set groq`.

Very fast responses, small daily limits. If verification returns 401 on a fresh key,
create a new key and paste it in the same step (the dashboard never shows it again).

## Optional providers

Add these later with `energy keys guide --all` and `energy keys set <id>`.

| Provider | Effort | Env var | Key page | Notes |
| --- | --- | --- | --- | --- |
| OpenRouter | easy | `OPENROUTER_API_KEY` | <https://openrouter.ai/settings/keys> | Pick model ids ending in `:free`; 20 RPM, 50 requests/day until 10 credits are purchased lifetime. Verified via `/key`. |
| NVIDIA NIM | phone | `NVIDIA_API_KEY` | <https://build.nvidia.com/settings/api-keys> | Phone verification is common; keys start with `nvapi-`. Verification is skipped because `/models` is public. |
| Z.ai | easy | `ZAI_API_KEY` | <https://z.ai/manage-apikey/apikey-list> | GLM Flash models are free on the international site; concurrency is capped. |
| Cerebras | card | `CEREBRAS_API_KEY` | <https://cloud.cerebras.ai/> | $5 trial credit; a verified payment method is commonly required. Labeled `trial`, not free. |
| Cloudflare Workers AI | manual | `CLOUDFLARE_API_TOKEN` | <https://dash.cloudflare.com/profile/api-tokens> | Create an API token from the Workers AI template and replace `ACCOUNT_ID` in `config/providers.yaml`. Verification is skipped until you do. |

## Connecting keys to OmniRoute

OmniRoute stores its own encrypted copy of each provider key; it cannot read
`~/.energytropy/env`. Run OmniRoute locally and let Energytropy hand the saved keys over:

```bash
npm install -g omniroute
omniroute
# in another terminal
energy keys push
```

`energy keys push` runs `omniroute providers add <id> --name energytropy-<id>
--credential-stdin` for each saved key, feeding the key on stdin. Nothing is printed and
nothing goes into shell history. Use `energy keys push groq` to send one provider, or
`--dry-run` to see the commands.

If the `omniroute` command is not available, or a provider needs extra fields, paste the
key once in the dashboard instead: <http://localhost:20128> → **Providers** → **Add API
Key** (Cloudflare Workers AI also needs its Account ID there). `energy keys` maps each
provider to its OmniRoute provider id, shown by `energy keys guide`.

Two different keys exist — do not mix them up:

- **Provider keys** (`GEMINI_API_KEY`, `GROQ_API_KEY`, …) are what OmniRoute uses to reach
  the model providers.
- **`OMNIROUTE_API_KEY`** is the endpoint key that OpenCode sends to your local OmniRoute
  (Dashboard → Endpoints). It is not a provider key.

After keys are added, open **Settings → Routing** in OmniRoute and hide paid models so
`auto` cannot silently spend money. Then:

```bash
energy doctor --verify-keys --gateway http://127.0.0.1:20128/v1 --network
energy bench --base-url http://127.0.0.1:20128/v1 --model auto/coding:free
```

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `HTTP 401` / `HTTP 403` during verify | Typo, truncated paste, or revoked key | Create a new key on the provider page and `energy keys set <provider>` again. |
| Google returns `HTTP 400 — key rejected` | Invalid key, or the Generative Language API is not enabled for the project | Copy the key again from AI Studio; try a different project. |
| NVIDIA asks for a phone number | Fraud prevention on new accounts | Complete phone verification on the NVIDIA build site; a card is not needed for the free tier. |
| Cerebras asks for a card | Trial activation | Add a payment method, or skip Cerebras and use Groq/Google/OpenRouter. |
| `HTTP 429` from the provider | Free-tier quota exhausted for now | The key is fine; wait for the reset or use another provider. |
| `unverified: network error` | Offline, firewall, or proxy | Retry when online; `--force`/`y` can save it anyway. |
| `base_url still contains ACCOUNT_ID` | Cloudflare placeholder not replaced | Replace `ACCOUNT_ID` in `config/providers.yaml`, then verify. |
| Key works in `energy keys verify`, OmniRoute returns no models | Key is saved locally only | Run `energy keys push` or paste it in the OmniRoute dashboard. |
| OmniRoute returns 401 to OpenCode | Wrong key | Use the OmniRoute endpoint key (`OMNIROUTE_API_KEY`), not a provider key. |

## Security

- Key pages linked in the catalog are official provider pages. Energytropy never asks for
  passwords, cookies, or account access, never creates accounts, and never scrapes keys.
- The only network call during onboarding is the single verification request to the
  provider whose key you are checking.
- `~/.energytropy/env` is per-user and owner-only on POSIX systems; Windows relies on the
  per-user profile permissions. Back it up like any credential file and never commit it.
- If a key is ever committed or shared, rotate it at the provider — removing it from git
  history is not enough.
- Free tiers are not private: many log or train on prompts. Use `--privacy local` or local
  models for anything sensitive. See [`SECURITY.md`](SECURITY.md).

## Scripting reference

```bash
# Save without prompting (stdin, hidden from args)
echo "$GEMINI_API_KEY" | energy keys set google-ai-studio

# Save without a network call
echo "$GROQ_API_KEY" | energy keys set groq --no-verify

# Machine-readable status and checks (exit 1 if any key is invalid)
energy keys list --json
energy keys verify --json

# Send keys to OmniRoute
energy keys push --dry-run
energy keys push
```

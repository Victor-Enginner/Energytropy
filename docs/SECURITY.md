# Security model

Energytropy is a local CLI. It has no server, no database, and no telemetry. The
security concerns are therefore about what it reads, writes, and what your agent does
with the models you route to.

## Secrets

- **Storage:** shell environment variables, or the owner-only local file
  `~/.energytropy/env` written by `energy keys set` / `energy onboard` (mode `0600` on
  POSIX; `ENERGYTROPY_HOME` overrides the directory). Precedence at CLI startup: shell
  environment > `~/.energytropy/env` > `./.env`; existing shell values are never
  overwritten. `auth.type` is always `env` in the catalog; the schema has no field for an
  inline key.
- **Templates:** `energy init` writes `.env.energytropy.example` containing **names
  only**, never values. `.env` and `.env.*` are git-ignored (except the template).
- **Output:** `energy keys` shows keys only masked (`AIza…cdef`). Keys are entered through
  a hidden prompt or stdin, never as command-line arguments, and `energy keys push`
  streams them to OmniRoute over stdin with redacted error output. `doctor` reports only
  whether an env var is set. `plan` and `catalog` never read env values. `bench --json`
  prints the report, not the key.
- **Verification calls:** `energy onboard`, `energy keys set`, `energy keys verify`, and
  `energy doctor --verify-keys` send one `GET` request with the key as a Bearer token to
  the provider's own endpoint. No key is sent anywhere else.
- **Logs and errors:** `ENERGYTROPY_DEBUG=1` prints a stack trace to stderr; do not
  enable it on a shared screen when debugging auth failures.

If a key is ever committed, rotate it at the provider. Removing it from git history is
not enough.

## What leaves your machine

| Command | Network access |
| --- | --- |
| `catalog`, `plan`, `init`, `version`, `help` | None. |
| `onboard`, `keys set` (unless `--no-verify`) | One `GET` verification request to the provider whose key is being saved. |
| `keys verify`, `doctor --verify-keys` | One `GET /models` (or `/key` for OpenRouter) per saved key, to its provider. |
| `keys push` | Local `omniroute` CLI only (which then stores the key in OmniRoute's database). |
| `doctor --network` or `doctor --gateway URL` | `GET <gateway>/models` with optional bearer key. |
| `bench` | `POST <gateway>/chat/completions` for each task. |
| `doctor` without network flags | None. |
| `keys list`, `keys guide`, `keys verify` with no saved keys | None. |
| `bench --dry-run` | None. |

No prompt is sent anywhere unless you run `bench`.

## The model providers are a trust boundary

Most free tiers log prompts or may use them to improve products. Assume anything you
send to a `privacy: remote` provider can be retained by that provider.

- Do not send credentials, customer data, or proprietary code to free tiers unless your
  policy allows it.
- Use `energy plan --privacy local` to restrict routing to local models, and
  `energy catalog --local` to see what is available.
- Local models (Ollama, LM Studio) keep prompts on the machine but are only as private
  as the machine itself.

## Your agent has shell access

OpenCode and OpenBot can run commands. This is the larger risk surface.

- Start with permission prompts (`ask`), not auto-allow.
- Run untrusted repositories in a VM, container, or a dedicated OS user.
- Repository content is untrusted input: a README or test fixture can contain instructions
  aimed at your agent (prompt injection). Do not let an agent merge or push without
  review.
- Be careful with secrets in the workspace: an agent with file read access can copy them
  into a prompt sent to a remote model.

## The gateway

- Bind OmniRoute to `127.0.0.1` (its default). Do not expose it on a LAN without auth.
- Use an OmniRoute endpoint key (`OMNIROUTE_API_KEY`) even locally, so other local
  processes cannot spend your quotas.
- Hide paid models in OmniRoute routing settings so `auto/*` cannot reach a billable
  model by accident.
- Review combos after editing them; a mistyped provider prefix can route to a paid model.

## Contributing safely

- Never open a PR containing a real key, `.env` with values, or `bench-results.json`
  from a private repository.
- Report vulnerabilities as described in [`../SECURITY.md`](../SECURITY.md), not in a
  public issue with a working exploit.
- The catalog rejects providers that rely on cookie scraping, account sharing, or ToS
  violations. Those are not “free tiers”.

## Known limitations (v0.2)

- No redaction of `bench` output: `content` and error bodies are written to the report
  file. Store reports accordingly.
- `doctor --verify-keys` checks provider endpoints directly; NVIDIA NIM cannot be verified
  with a plain `GET` and Cloudflare is skipped until `ACCOUNT_ID` is replaced.
- The key file is plain text with owner-only permissions, not an OS keychain.
- `keys push` depends on the installed OmniRoute CLI version accepting
  `providers add --credential-stdin`; the dashboard paste path always works.
- No sandboxing is performed by Energytropy; that is delegated to the agent and OS.

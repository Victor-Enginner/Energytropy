# Security model

Energytropy is a local CLI. It has no server, no database, and no telemetry. The
security concerns are therefore about what it reads, writes, and what your agent does
with the models you route to.

## Secrets

- **Storage:** environment variables only. `auth.type` is always `env` in the catalog;
  the schema has no field for an inline key.
- **Templates:** `energy init` writes `.env.energytropy.example` containing **names
  only**, never values. `.env` and `.env.*` are git-ignored (except the template).
- **Output:** `doctor` reports only whether an env var is set. `plan` and `catalog` never
  read env values. `bench --json` prints the report, not the key.
- **Logs and errors:** `ENERGYTROPY_DEBUG=1` prints a stack trace to stderr; do not
  enable it on a shared screen when debugging auth failures.

If a key is ever committed, rotate it at the provider. Removing it from git history is
not enough.

## What leaves your machine

| Command | Network access |
| --- | --- |
| `catalog`, `plan`, `init`, `version`, `help` | None. |
| `doctor --network` or `doctor --gateway URL` | `GET <gateway>/models` with optional bearer key. |
| `bench` | `POST <gateway>/chat/completions` for each task. |
| `doctor` without network flags | None. |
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

## Known limitations (v0.1)

- No redaction of `bench` output: `content` and error bodies are written to the report
  file. Store reports accordingly.
- `doctor` checks only `GET /models`; it does not verify each provider key behind the
  gateway.
- No sandboxing is performed by Energytropy; that is delegated to the agent and OS.

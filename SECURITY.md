# Security policy

## Supported versions

| Version | Supported |
| --- | --- |
| 0.2.x | Yes |
| 0.1.x | Security fixes only |

## Reporting a vulnerability

Please **do not** open a public issue with a working exploit or a leaked key.

Use GitHub’s private vulnerability reporting: open the repository’s **Security** tab and
choose **Report a vulnerability** (or “Security advisories → New draft advisory”). If
private reporting is unavailable, open a minimal issue asking for a private channel and
include no exploit details.

Useful reports include:

- a description of the issue and the impact (e.g. secret written to disk, config
  injection, key printed in output);
- the exact `energy` version and command;
- OS and Node version;
- a minimal reproduction, with all real keys replaced by `redacted`.

You can expect an acknowledgement within a few days. This is a volunteer project; there
is no paid bounty.

## Scope

In scope:

- `src/` (CLI, core, integrations), `bin/`, `config/`, `evals/`, `scripts/`;
- `.github/workflows/` and generated files from `energy init`;
- secrets handling: env var names leaking values, `.env` template writing values, debug
  output printing keys.

Out of scope:

- vulnerabilities in OmniRoute, OpenCode, OpenBot, Ollama, LM Studio, or the providers
  themselves — report those upstream;
- risks from running an agent with shell access in a repository you do not trust (see
  `docs/SECURITY.md` for the model);
- free-tier quota changes or provider terms.

## What we will do

- Confirm the issue and affected versions.
- Prepare a fix and a regression test.
- Credit the reporter in the advisory unless they prefer otherwise.

## Handling keys

Never paste a real API key into an issue, discussion, or PR. If you suspect a key was
exposed by the tool, rotate it at the provider first, then report.

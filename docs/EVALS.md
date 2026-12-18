# Evals

`energy bench` is a **smoke benchmark**: a handful of small tasks run against any
OpenAI-compatible endpoint to prove the pipe works and to catch obvious breakage after a
provider or model change. It is not a leaderboard and cannot tell you which model is
"best" for real work.

## Running

```bash
energy bench --dry-run                       # list tasks, no network
energy bench --base-url http://127.0.0.1:20128/v1 --model auto/coding:free
energy bench --model groq/qwen/qwen3.8-27b --out my-results.json --allow-fail
```

Options:

| Flag | Default | Meaning |
| --- | --- | --- |
| `--base-url URL` | `OMNIROUTE_BASE_URL` or `http://127.0.0.1:20128/v1` | OpenAI-compatible root. |
| `--model ID` | `auto/coding:free` | Model id sent in the request body. |
| `--tasks FILE` | `evals/smoke.jsonl` | JSONL task file. |
| `--out FILE` | `bench-results.json` | Report destination. |
| `--timeout MS` | `60000` | Per-request timeout. |
| `--max-tokens N` | `512` | Output cap per request. |
| `--api-key KEY` | `OMNIROUTE_API_KEY` | Bearer token, if your gateway needs one. |
| `--allow-fail` | off | Always exit 0 (report failures in the JSON). |
| `--json` | off | Print the report JSON to stdout. |
| `--dry-run` | off | Parse and list tasks only. |

Requests are sent with `temperature: 0`, `stream: false`, and `max_tokens` capped, so
results are as repeatable as the provider allows.

## Task format

One JSON object per line (blank lines and `#` comments ignored):

```json
{"id":"json-shape","prompt":"Return only a JSON object ...","expect":{"type":"json"}}
```

Optional fields:

- `system`: system prompt string.
- `expect.type`: `any` (default), `json`, `contains`, `regex`.
- `expect.value`: required for `contains` and `regex`.

| Type | Passes when |
| --- | --- |
| `any` | Response content is non-empty. |
| `json` | Response content parses as JSON (no markdown fences). |
| `contains` | Content contains `expect.value` (case-sensitive). |
| `regex` | Content matches `new RegExp(expect.value)`. |

An invalid line fails with the line number, before any network request.

## Report shape

`bench-results.json`:

```json
{
  "generated_at": "2026-12-17T00:00:00.000Z",
  "base_url": "http://127.0.0.1:20128/v1",
  "model": "auto/coding:free",
  "results": [
    {
      "id": "json-shape",
      "pass": true,
      "latency_ms": 1240,
      "status": 200,
      "finish_reason": "stop",
      "prompt_tokens": 48,
      "completion_tokens": 22,
      "total_tokens": 70,
      "content": "{\"ok\":true,\"tool\":\"energytropy\"}"
    }
  ],
  "summary": {
    "total": 5,
    "passed": 5,
    "failed": 0,
    "pass_rate": 1,
    "avg_latency_ms": 1310,
    "total_tokens": 412
  }
}
```

Exit code is 0 when all tasks pass (or `--allow-fail`), 1 otherwise, so it can gate CI
or a pre-flight check.

## What the included smoke set checks

`evals/smoke.jsonl` has five small tasks:

- `json-shape` — strict JSON output, no fences.
- `typescript-bug` — short explanation ending with `FIXED`.
- `regex-extract` — exact short extraction.
- `diff-review` — free-form review, non-empty.
- `fallback-plan` — free-form list, non-empty.

Three of five have hard format checks; two only check for a non-empty answer. If a model
passes the smoke set, the gateway, key, model id, and basic instruct-following work. If
it fails, check `doctor` first — a 401 or 404 is not a quality problem.

## Writing real evals

Add tasks from repositories you actually work on. A good task:

- has a deterministic check (a test that should pass, a diff that should apply, an exact
  extraction);
- is small enough to run in under a minute;
- reflects a failure you have seen in practice.

Keep real evals in a separate file (`evals/repo.jsonl` or your own private file) and do
not commit client code or prompts that contain secrets.

## Comparing models honestly

1. Run the same task file against each model with the same `--max-tokens`.
2. Report pass rate, average latency, and total tokens.
3. Compute tokens per passed task, not just per day.
4. Repeat on different days: free tiers are noisy, and one good run is not evidence.
5. A local model's score is only meaningful on your hardware.

The honest summary: free models cover many small and medium coding tasks when the harness
is disciplined; long-horizon refactors and multi-hour autonomous work still favor paid
frontier models. Measure your own workload before deciding.

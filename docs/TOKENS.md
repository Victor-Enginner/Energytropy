# Token and quota discipline

Free tiers fail in three ways: rate limits, context limits, and silent quality collapse.
Energytropy makes the budget visible before you spend it.

## What the CLI controls

| Control | Where | Default |
| --- | --- | --- |
| Minimum context | `energy plan --context N`, `energy catalog --min-context N` | policy `min_context` |
| Candidate count | `energy plan --limit N` | policy `max_candidates` (4–8) |
| Smoke output cap | `energy bench --max-tokens N` | `512` |
| Request timeout | `energy bench --timeout MS` | `60000` |
| Compaction | generated `opencode.json` → `compaction.auto`, `keep.tokens`, `buffer` | `true`, `15000`, `"15%"` |
| Model metadata limits | `config/providers.yaml` → `limits.rpm/rpd/tpm/tpd/notes` | from provider docs |

`energy catalog` prints the limits next to each model so you can see which free tier is
the binding constraint before a long session.

## What the generated config enforces

```json
"compaction": {
  "auto": true,
  "keep": { "tokens": 15000 },
  "buffer": "15%"
}
```

`keep.tokens` sets a floor for recent context kept verbatim; `buffer` triggers
compaction early enough that a 128k–200k model does not hit its limit mid-edit. If your
model has a smaller window, lower both.

The config also declares conservative limits on the `auto/coding:free` model entry
(`context: 200000`, `output: 32000`). Adjust to match the actual routed model if you
pin one.

## Operating rules

1. **One heavy model at a time.** Do not run a planner, executor, reviewer, and three
   subagents against the same free quota. Stage them, or put the planner on a different
   provider.
2. **Cap output for evals.** Coding models will happily write 10k tokens to "explain".
   `--max-tokens 512` is enough for a smoke check; real patches need more, but set it.
3. **Watch `rpd`, not `rpm`.** Requests-per-minute recovers in a minute; requests-per-day
   does not. A fallback chain of three providers sharing no daily quota is the point.
4. **Keep a local last hop.** Ollama or LM Studio with a tool-calling model avoids a
   hard stop when every free tier is exhausted.
5. **Measure tokens per successful task.** A model that succeeds in 3k tokens beats one
   that burns 30k and fails. `energy bench` records `total_tokens` per task in
   `bench-results.json`.
6. **Compact early.** Long agentic sessions grow context faster than you think. Check
   tokens after each big tool output.

## Planning a context budget

```bash
# Will my free models hold a 200k-token repository context?
energy plan --task coding --context 200000

# Only local models, and still enough context?
energy plan --task coding --context 64000 --privacy local
```

If the plan comes back short, the answer is to split the task or compact, not to quietly
send a giant prompt to a paid model.

## Limits data quality

`limits` in `config/providers.yaml` is an editorial snapshot copied from provider docs on
`verified_at`. Providers change limits without notice. Treat the numbers as a warning,
not a contract, and re-check before relying on a provider for a full day of work.

import { writeFileSync } from "node:fs";
import { flagBool, flagNumber, flagString, type ParsedArgs } from "../core/args.js";
import { flattenCatalog, loadCatalog } from "../core/catalog.js";
import { formatScore, formatTokens, table } from "../core/format.js";
import { defaultPolicyForTask, planModels } from "../core/planner.js";
import { loadPolicy } from "../core/policy.js";
import type { PlanRequest, PolicyPrivacy, Task } from "../core/types.js";

const TASKS: Task[] = ["coding", "reasoning", "fast", "vision", "chat"];
const PRIVACY: PolicyPrivacy[] = ["any", "local", "remote"];

function parseTask(value: string | undefined): Task {
  if (!value) return "coding";
  if (!TASKS.includes(value as Task)) {
    throw new Error(`--task must be one of: ${TASKS.join(", ")}`);
  }
  return value as Task;
}

function parsePrivacy(value: string | undefined): PolicyPrivacy {
  if (!value) return "any";
  if (!PRIVACY.includes(value as PolicyPrivacy)) {
    throw new Error(`--privacy must be one of: ${PRIVACY.join(", ")}`);
  }
  return value as PolicyPrivacy;
}

export function runPlan(args: ParsedArgs): number {
  const task = parseTask(flagString(args, "task"));
  const policyId = flagString(args, "policy") ?? defaultPolicyForTask(task);
  const policy = loadPolicy(policyId);
  const tools = args.flags["no-tools"] ? false : args.flags.tools ? true : undefined;

  const request: PlanRequest = {
    task,
    context: flagNumber(args, "context"),
    tools,
    privacy: parsePrivacy(flagString(args, "privacy")),
    policy: policyId,
    limit: flagNumber(args, "limit"),
  };

  const plan = planModels(flattenCatalog(loadCatalog()), request, policy);

  if (flagBool(args, "json")) {
    const output = JSON.stringify(plan, null, 2);
    const writeTo = flagString(args, "write");
    if (writeTo) {
      writeFileSync(writeTo, `${output}\n`, "utf8");
      console.error(`Wrote ${writeTo}`);
    }
    console.log(output);
    return 0;
  }

  console.log(
    `Policy: ${policy.id} — ${policy.description}\n` +
      `Task: ${task} · context: ${formatTokens(request.context ?? policy.filters.min_context ?? 64_000)} · ` +
      `tools: ${(tools ?? policy.filters.require_tools) ? "yes" : "no"} · privacy: ${request.privacy}`,
  );

  const rows = plan.candidates.map((candidate, index) => [
    String(index + 1),
    candidate.model.key,
    candidate.model.upstream,
    formatScore(candidate.score),
    candidate.model.tier,
    formatTokens(candidate.model.context),
    candidate.reasons.join(", "),
  ]);

  console.log(
    "\n" +
      table(["#", "Key", "Upstream", "Score", "Tier", "Ctx", "Why"], rows),
  );

  console.log("\nFallback chain:");
  for (const candidate of plan.candidates) {
    console.log(`  ${candidate.model.providerId}/${candidate.model.upstream}`);
  }

  const writeTo = flagString(args, "write");
  if (writeTo) {
    writeFileSync(writeTo, `${JSON.stringify(plan, null, 2)}\n`, "utf8");
    console.log(`\nWrote ${writeTo}`);
  }

  return 0;
}

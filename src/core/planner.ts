import type { Model, Plan, PlanCandidate, PlanRequest, Policy, Task } from "./types.js";

const TASK_POLICY: Record<Task, string> = {
  coding: "coding",
  reasoning: "reasoning",
  fast: "fast",
  vision: "vision",
  chat: "coding",
};

export function defaultPolicyForTask(task: Task): string {
  return TASK_POLICY[task];
}

function contextFactor(model: Model, requestedContext: number): number {
  const target = Math.max(requestedContext * 2, 64_000);
  return Math.min(1, model.context / target);
}

function factorsFor(model: Model, requestedContext: number): Record<string, number> {
  return {
    coding: model.coding / 5,
    speed: model.speed / 5,
    reliability: model.reliability / 5,
    context: contextFactor(model, requestedContext),
    free: model.tier === "paid" ? 0 : 1,
    local: model.privacy === "local" ? 1 : 0,
    reasoning: model.reasoning ? 1 : 0,
    vision: model.vision ? 1 : 0,
    tools: model.tools ? 1 : 0,
  };
}

function scoreModel(
  model: Model,
  policy: Policy,
  requestedContext: number,
): { score: number; reasons: string[] } {
  const factors = factorsFor(model, requestedContext);
  let totalWeight = 0;
  let weighted = 0;

  for (const [factor, weight] of Object.entries(policy.weights)) {
    totalWeight += weight;
    weighted += weight * (factors[factor] ?? 0);
  }

  const reasons = [
    `${model.coding}/5 coding`,
    `${formatTokens(model.context)} ctx`,
    model.tools ? "tools" : "no tools",
    model.tier,
  ];
  if (model.privacy === "local") reasons.push("local");
  if (model.vision) reasons.push("vision");
  if (model.reasoning) reasons.push("reasoning");

  return {
    score: totalWeight > 0 ? weighted / totalWeight : 0,
    reasons: reasons.slice(0, 5),
  };
}

function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}k`;
  return String(tokens);
}

export function planModels(models: Model[], request: PlanRequest, policy: Policy): Plan {
  const requestedContext = request.context ?? policy.filters.min_context ?? 64_000;
  const minContext = Math.max(requestedContext, policy.filters.min_context ?? 0);
  const privacy = request.privacy ?? policy.filters.privacy ?? "any";
  const requireTools = request.tools ?? policy.filters.require_tools ?? false;
  const requireVision = policy.filters.require_vision ?? false;
  const allowedTiers = new Set(policy.filters.tiers ?? ["local", "free", "trial"]);
  const excluded = new Set(policy.filters.exclude ?? []);

  const eligible = models.filter((model) => {
    if (excluded.has(model.key)) return false;
    if (!allowedTiers.has(model.tier)) return false;
    if (privacy === "local" && model.privacy !== "local") return false;
    if (privacy === "remote" && model.privacy !== "remote") return false;
    if (model.context < minContext) return false;
    if (requireTools && !model.tools) return false;
    if (requireVision && !model.vision) return false;
    return true;
  });

  if (eligible.length === 0) {
    throw new Error(
      `No model matches task=${request.task}, context=${minContext}, tools=${requireTools}, privacy=${privacy}. ` +
        "Lower --context, change --privacy, or add a provider to config/providers.yaml.",
    );
  }

  const candidates: PlanCandidate[] = eligible
    .map((model) => ({ model, ...scoreModel(model, policy, requestedContext) }))
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.model.context !== a.model.context) return b.model.context - a.model.context;
      return b.model.reliability - a.model.reliability;
    })
    .slice(0, request.limit ?? policy.max_candidates);

  return {
    generated_at: new Date().toISOString(),
    request: { ...request, task: request.task },
    policy,
    candidates,
  };
}

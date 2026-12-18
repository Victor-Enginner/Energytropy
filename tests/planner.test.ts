import { describe, expect, it } from "vitest";
import { planModels } from "../src/core/planner";
import { DEFAULT_POLICIES } from "../src/core/policy";
import type { Model } from "../src/core/types";

function model(overrides: Partial<Model> & Pick<Model, "key" | "providerId" | "providerName">): Model {
  return {
    id: overrides.key,
    upstream: overrides.key,
    context: 128000,
    tools: true,
    vision: false,
    reasoning: true,
    coding: 4,
    speed: 4,
    reliability: 4,
    tier: "free",
    privacy: "remote",
    providerTier: "free",
    ...overrides,
  };
}

const models: Model[] = [
  model({
    key: "google/flash",
    providerId: "google",
    providerName: "Google",
    context: 1_000_000,
    coding: 4,
    speed: 5,
  }),
  model({
    key: "groq/fast",
    providerId: "groq",
    providerName: "Groq",
    context: 262_144,
    coding: 4,
    speed: 5,
  }),
  model({
    key: "local/coder",
    providerId: "local",
    providerName: "Local",
    context: 131_072,
    coding: 4,
    speed: 2,
    reliability: 5,
    tier: "local",
    privacy: "local",
    providerTier: "local",
  }),
  model({
    key: "paid/frontier",
    providerId: "paid",
    providerName: "Paid",
    context: 1_000_000,
    coding: 5,
    speed: 5,
    reliability: 5,
    tier: "paid",
    providerTier: "paid",
  }),
];

describe("planner", () => {
  it("excludes paid tiers from the default coding policy", () => {
    const plan = planModels(models, { task: "coding", context: 64_000 }, DEFAULT_POLICIES.coding!);
    expect(plan.candidates.map((candidate) => candidate.model.key)).not.toContain("paid/frontier");
    expect(plan.candidates).toHaveLength(3);
  });

  it("keeps only local models when privacy is local", () => {
    const plan = planModels(
      models,
      { task: "coding", context: 64_000, privacy: "local" },
      DEFAULT_POLICIES.coding!,
    );
    expect(plan.candidates).toHaveLength(1);
    expect(plan.candidates[0]?.model.key).toBe("local/coder");
  });

  it("enforces the tools and context filters", () => {
    const noTools = models.map((entry) => ({ ...entry, tools: false }));
    expect(() =>
      planModels(noTools, { task: "coding", context: 64_000 }, DEFAULT_POLICIES.coding!),
    ).toThrow(/No model matches/);

    expect(() =>
      planModels(models, { task: "coding", context: 2_000_000 }, DEFAULT_POLICIES.coding!),
    ).toThrow(/No model matches/);
  });

  it("ranks a larger context higher when coding and speed tie", () => {
    const plan = planModels(models, { task: "coding", context: 200_000 }, DEFAULT_POLICIES.coding!);
    expect(plan.candidates[0]?.model.key).toBe("google/flash");
  });
});

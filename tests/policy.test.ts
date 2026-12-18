import { describe, expect, it } from "vitest";
import { loadPolicy, parsePolicy } from "../src/core/policy";

describe("policy", () => {
  it("loads the coding policy from config", () => {
    const policy = loadPolicy("coding");
    expect(policy.id).toBe("coding");
    expect(policy.filters.require_tools).toBe(true);
    expect(policy.filters.tiers).toContain("free");
    expect(policy.max_candidates).toBeGreaterThan(0);
  });

  it("applies defaults for omitted filter fields", () => {
    const policy = parsePolicy({
      id: "custom",
      description: "Custom policy",
      weights: { coding: 1 },
      filters: { min_context: 1000 },
    });
    expect(policy.filters.require_tools).toBe(false);
    expect(policy.filters.privacy).toBe("any");
    expect(policy.filters.exclude).toEqual([]);
    expect(policy.max_candidates).toBe(6);
  });

  it("rejects an unknown policy id", () => {
    expect(() => loadPolicy("does-not-exist")).toThrow(/Unknown policy/);
  });
});

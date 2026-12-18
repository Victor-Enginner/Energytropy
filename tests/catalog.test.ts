import { describe, expect, it } from "vitest";
import { filterModels, flattenCatalog, loadCatalog, parseCatalog } from "../src/core/catalog";
import { loadPolicy } from "../src/core/policy";

const catalog = parseCatalog({
  version: 1,
  updated_at: "2026-12-17",
  providers: [
    {
      id: "alpha",
      name: "Alpha",
      kind: "openai-compatible",
      base_url: "https://example.com/v1",
      auth: { type: "env", name: "ALPHA_KEY" },
      tier: "free",
      privacy: "remote",
      models: [
        {
          id: "fast",
          upstream: "alpha-fast",
          context: 128000,
          tools: true,
          vision: false,
          reasoning: false,
          coding: 4,
          speed: 5,
          reliability: 4,
        },
      ],
    },
    {
      id: "beta",
      name: "Beta",
      kind: "local",
      base_url: "http://127.0.0.1:1234/v1",
      tier: "local",
      privacy: "local",
      models: [
        {
          id: "local",
          upstream: "beta-local",
          context: 65536,
          tools: true,
          vision: false,
          reasoning: false,
          coding: 3,
          speed: 2,
          reliability: 5,
        },
      ],
    },
  ],
});

describe("catalog", () => {
  it("flattens provider metadata into models", () => {
    const models = flattenCatalog(catalog);
    expect(models).toHaveLength(2);
    expect(models[0]?.key).toBe("alpha/fast");
    expect(models[0]?.tier).toBe("free");
    expect(models[0]?.authEnv).toBe("ALPHA_KEY");
    expect(models[1]?.privacy).toBe("local");
  });

  it("filters free and local models", () => {
    const models = flattenCatalog(catalog);
    expect(filterModels(models, { free: true })).toHaveLength(2);
    expect(filterModels(models, { local: true })).toHaveLength(1);
    expect(filterModels(models, { tools: true, minContext: 100000 })).toHaveLength(1);
  });

  it("rejects a catalog with an unknown field", () => {
    expect(() =>
      parseCatalog({
        version: 1,
        updated_at: "2026-12-17",
        providers: [
          {
            id: "alpha",
            name: "Alpha",
            kind: "openai-compatible",
            tier: "free",
            privacy: "remote",
            typo: true,
            models: [
              {
                id: "fast",
                upstream: "alpha-fast",
                context: 128000,
                tools: true,
                vision: false,
                reasoning: false,
                coding: 4,
                speed: 5,
                reliability: 4,
              },
            ],
          },
        ],
      }),
    ).toThrow();
  });
});

describe("shipped repository data", () => {
  it("loads the real catalog with unique keys and a free/local majority", () => {
    const catalog = loadCatalog();
    const models = flattenCatalog(catalog);
    const keys = models.map((model) => model.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(catalog.providers.length).toBeGreaterThanOrEqual(10);
    expect(models.filter((model) => model.tier === "free" || model.tier === "local").length).toBeGreaterThan(
      models.length / 2,
    );
    for (const model of models) {
      expect(model.id).not.toContain("/");
      expect(model.upstream.length).toBeGreaterThan(0);
      if (model.privacy === "remote") {
        expect(model.source, `${model.key} needs a source`).toBeTruthy();
        expect(model.verified_at, `${model.key} needs verified_at`).toBeTruthy();
      }
    }
    for (const provider of catalog.providers) {
      if (provider.auth) {
        expect(provider.keys, `${provider.id} needs a keys block`).toBeTruthy();
        expect(provider.keys?.url).toMatch(/^https:\/\//);
        expect(provider.keys?.steps?.length ?? 0).toBeGreaterThan(0);
        expect(provider.keys?.omniroute, `${provider.id} needs a keys.omniroute mapping`).toMatch(
          /^[a-z0-9][a-z0-9-]*$/,
        );
      }
    }
  });

  it("loads every shipped policy and excludes paid tiers by default", () => {
    for (const id of ["coding", "fast", "reasoning", "local-first", "cheap", "vision"]) {
      const policy = loadPolicy(id);
      expect(policy.id).toBe(id);
      expect(policy.filters.tiers ?? []).not.toContain("paid");
    }
  });
});

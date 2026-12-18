import { describe, expect, it } from "vitest";
import { buildOpenCodeConfig } from "../src/integrations/opencode";

describe("opencode config", () => {
  it("generates a v2 providers block pointing at OmniRoute", () => {
    const config = buildOpenCodeConfig({
      baseUrl: "http://127.0.0.1:20128/v1",
      model: "auto/coding:free",
    });
    expect(config.$schema).toBe("https://opencode.ai/config.json");
    expect(config.model).toBe("omniroute/auto/coding:free");
    expect(config.providers).toHaveProperty("omniroute");
    expect(config.providers).not.toHaveProperty("provider");
    expect(config.compaction.auto).toBe(true);
  });
});

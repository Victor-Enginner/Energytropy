import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadCatalog } from "../src/core/catalog";
import {
  buildKeyRows,
  envFilePath,
  maskKey,
  parseEnvFile,
  saveKey,
  STARTER_PROVIDERS,
  upsertEnvText,
  verifyAllKeys,
  verifyProviderKey,
  type KeyCheckStatus,
} from "../src/core/keys";
import type { Provider } from "../src/core/types";
import {
  omnirouteAddArgs,
  pushKeysToOmniRoute,
  type PushExec,
  type PushTarget,
} from "../src/core/omniroute-push";

function fakeFetch(status: number, body = ""): typeof fetch {
  return (async () => new Response(body, { status })) as typeof fetch;
}

const baseProvider: Provider = {
  id: "demo",
  name: "Demo",
  kind: "openai-compatible",
  base_url: "https://api.demo.test/v1",
  auth: { type: "env", name: "DEMO_KEY" },
  tier: "free",
  privacy: "remote",
  models: [
    {
      id: "m",
      upstream: "m",
      context: 1000,
      tools: true,
      vision: false,
      reasoning: false,
      coding: 3,
      speed: 3,
      reliability: 3,
    },
  ],
};

async function statusOf(provider: Provider, fetchImpl: typeof fetch, key = "secret-key") {
  const check = await verifyProviderKey(provider, key, fetchImpl);
  return check.status as KeyCheckStatus;
}

describe("env file helpers", () => {
  it("parses comments, export prefixes, quotes, and ignores empty values", () => {
    const parsed = parseEnvFile(
      [
        "# comment",
        "A=one",
        'export B="two words"',
        "C='three'",
        "EMPTY=",
        "not a line",
      ].join("\n"),
    );
    expect(parsed).toEqual({ A: "one", B: "two words", C: "three" });
  });

  it("replaces an existing assignment and appends a new one", () => {
    const start = "# keep me\nA=old\nB=stay\n";
    const replaced = upsertEnvText(start, "A", "new");
    expect(replaced).toBe("# keep me\nA=new\nB=stay\n");
    const appended = upsertEnvText(replaced, "C", "added");
    expect(appended).toBe("# keep me\nA=new\nB=stay\nC=added\n");
  });

  it("masks keys without revealing the middle", () => {
    expect(maskKey(undefined)).toBe("—");
    expect(maskKey("short")).toBe("••••");
    expect(maskKey("AIzaSyA1234567890abcdef")).toBe("AIza…cdef");
  });

  it("writes keys to the env file and updates in place", () => {
    const dir = mkdtempSync(join(tmpdir(), "energytropy-keys-"));
    try {
      const path = join(dir, "env");
      saveKey("ONE_KEY", "value-one-12345", path);
      saveKey("TWO_KEY", "value-two-12345", path);
      const text = readFileSync(path, "utf8");
      expect(text).toContain("ONE_KEY=value-one-12345");
      expect(text).toContain("TWO_KEY=value-two-12345");
      saveKey("ONE_KEY", "replaced-value", path);
      const finalText = readFileSync(path, "utf8");
      expect(finalText).toContain("ONE_KEY=replaced-value");
      expect(finalText).not.toContain("value-one-12345");
      expect(finalText.match(/Never commit/g)?.length).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("honors ENERGYTROPY_HOME for the env file location", () => {
    const previous = process.env.ENERGYTROPY_HOME;
    process.env.ENERGYTROPY_HOME = "/tmp/custom-energy";
    try {
      expect(envFilePath()).toBe(join("/tmp/custom-energy", "env"));
    } finally {
      if (previous === undefined) delete process.env.ENERGYTROPY_HOME;
      else process.env.ENERGYTROPY_HOME = previous;
    }
  });
});

describe("key rows", () => {
  it("orders the starter set first, then other key providers, then no-key providers", () => {
    const providers = loadCatalog().providers;
    const rows = buildKeyRows(providers, { GEMINI_API_KEY: "AIzaSyA1234567890abcdef" });
    expect(rows.slice(0, STARTER_PROVIDERS.length).map((row) => row.provider.id)).toEqual([
      ...STARTER_PROVIDERS,
    ]);
    expect(rows[0]?.keyPresent).toBe(true);
    const firstNoKey = rows.findIndex((row) => !row.needsKey);
    const lastKeyNeeded = rows.map((row) => row.needsKey).lastIndexOf(true);
    expect(firstNoKey).toBeGreaterThan(lastKeyNeeded);
    expect(rows.filter((row) => row.needsKey && !row.keysUrl)).toEqual([]);
  });
});

describe("verifyProviderKey", () => {
  it("skips providers that need no key or cannot be checked", async () => {
    expect(await statusOf({ ...baseProvider, auth: undefined }, fakeFetch(200))).toBe("skipped");
    expect(
      await statusOf(
        { ...baseProvider, base_url: "https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1" },
        fakeFetch(200),
      ),
    ).toBe("skipped");
    expect(
      await statusOf({ ...baseProvider, verify: { skip: "public endpoint" } }, fakeFetch(200)),
    ).toBe("skipped");
  });

  it("reports ok on 2xx and invalid on 401/403", async () => {
    expect(await statusOf(baseProvider, fakeFetch(200, "{}"))).toBe("ok");
    expect(await statusOf(baseProvider, fakeFetch(401))).toBe("invalid");
    expect(await statusOf(baseProvider, fakeFetch(403))).toBe("invalid");
  });

  it("treats a 400 that mentions an API key as invalid (Google style)", async () => {
    const googleLike = fakeFetch(
      400,
      JSON.stringify({ error: { message: "Please pass a valid API key", status: "INVALID_ARGUMENT" } }),
    );
    expect(await statusOf(baseProvider, googleLike)).toBe("invalid");
    const unrelated = fakeFetch(400, JSON.stringify({ error: "bad request body" }));
    expect(await statusOf(baseProvider, unrelated)).toBe("unverified");
  });

  it("reports unverified on network errors and other statuses", async () => {
    const failing = (async () => {
      throw new Error("getaddrinfo ENOTFOUND");
    }) as typeof fetch;
    expect(await statusOf(baseProvider, failing)).toBe("unverified");
    expect(await statusOf(baseProvider, fakeFetch(404))).toBe("unverified");
    expect(await statusOf(baseProvider, fakeFetch(429))).toBe("unverified");
  });

  it("uses the configured verify path and bearer header", async () => {
    let seenUrl = "";
    let seenAuth: string | null = null;
    const spy = (async (input: string | URL | Request, init?: RequestInit) => {
      seenUrl = String(input);
      seenAuth = new Headers(init?.headers).get("Authorization");
      return new Response("{}", { status: 200 });
    }) as typeof fetch;
    const check = await verifyProviderKey(
      { ...baseProvider, verify: { path: "/key" } },
      "sk-or-test",
      spy,
    );
    expect(check.status).toBe("ok");
    expect(seenUrl).toBe("https://api.demo.test/v1/key");
    expect(seenAuth).toBe("Bearer sk-or-test");
  });

  it("verifyAllKeys skips unset providers and returns only useful checks", async () => {
    const checks = await verifyAllKeys([baseProvider], { DEMO_KEY: "abc" }, fakeFetch(401));
    expect(checks).toHaveLength(1);
    expect(checks[0]?.status).toBe("invalid");
    const unset = await verifyAllKeys([baseProvider], {}, fakeFetch(200));
    expect(unset[0]?.detail).toBe("not set");
  });
});

describe("OmniRoute push", () => {
  const target: PushTarget = {
    providerId: "google-ai-studio",
    providerName: "Google AI Studio",
    omnirouteId: "gemini",
    envVar: "GEMINI_API_KEY",
    key: "AIzaSy-secret-value-123456",
  };

  it("builds `omniroute providers add` args that read the key from stdin", () => {
    expect(omnirouteAddArgs("gemini")).toEqual([
      "providers",
      "add",
      "gemini",
      "--name",
      "energytropy-gemini",
      "--credential-stdin",
    ]);
  });

  it("passes each key over stdin and reports success", async () => {
    const calls: Array<{ args: string[]; key: string }> = [];
    const exec: PushExec = async (args, key) => {
      calls.push({ args, key });
      return { code: 0, stdout: "added", stderr: "" };
    };
    const results = await pushKeysToOmniRoute([target], exec);
    expect(calls).toEqual([{ args: omnirouteAddArgs("gemini"), key: target.key }]);
    expect(results).toEqual([{ target, ok: true, detail: "added to OmniRoute" }]);
  });

  it("surfaces failures without leaking the key", async () => {
    const exec: PushExec = async () => ({
      code: 1,
      stdout: "",
      stderr: `failed to add key ${target.key}\n`,
    });
    const results = await pushKeysToOmniRoute([target], exec);
    expect(results[0]?.ok).toBe(false);
    expect(results[0]?.detail).not.toContain(target.key);
    expect(results[0]?.detail).toContain("[redacted]");
  });

  it("reports a missing omniroute binary as a clear failure", async () => {
    const exec: PushExec = async () => ({
      code: 1,
      stdout: "",
      stderr: "",
      error: "omniroute command not found (install it with: npm install -g omniroute)",
    });
    const results = await pushKeysToOmniRoute([target], exec);
    expect(results[0]?.ok).toBe(false);
    expect(results[0]?.detail).toContain("npm install -g omniroute");
  });
});

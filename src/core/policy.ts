import { existsSync, readFileSync } from "node:fs";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import { projectRoot } from "./catalog.js";
import type { Policy } from "./types.js";

const TierSchema = z.enum(["local", "free", "trial", "paid"]);
const PrivacySchema = z.enum(["any", "local", "remote"]);

const PolicySchema = z
  .object({
    id: z.string().min(1),
    description: z.string().min(1),
    weights: z.record(z.string(), z.number()),
    filters: z
      .object({
        min_context: z.number().int().positive().optional(),
        require_tools: z.boolean().default(false),
        require_vision: z.boolean().default(false),
        privacy: PrivacySchema.default("any"),
        tiers: z.array(TierSchema).optional(),
        exclude: z.array(z.string()).default([]),
      })
      .strict()
      .prefault({}),
    max_candidates: z.number().int().positive().default(6),
  })
  .strict();

export const DEFAULT_POLICIES: Record<string, Policy> = {
  coding: {
    id: "coding",
    description: "Quality-first coding with a hard preference for free and local tiers.",
    weights: {
      coding: 0.45,
      context: 0.15,
      speed: 0.1,
      reliability: 0.15,
      free: 0.1,
      local: 0.05,
    },
    filters: {
      require_tools: true,
      min_context: 64_000,
      privacy: "any",
      tiers: ["local", "free", "trial"],
      exclude: [],
    },
    max_candidates: 6,
  },
  fast: {
    id: "fast",
    description: "Low-latency edits and quick iterations.",
    weights: {
      speed: 0.4,
      reliability: 0.2,
      coding: 0.2,
      context: 0.1,
      free: 0.05,
      local: 0.05,
    },
    filters: {
      require_tools: true,
      min_context: 32_000,
      privacy: "any",
      tiers: ["local", "free", "trial"],
      exclude: [],
    },
    max_candidates: 5,
  },
  reasoning: {
    id: "reasoning",
    description: "Planning, architecture, debugging, and long-context analysis.",
    weights: {
      coding: 0.3,
      reasoning: 0.25,
      context: 0.2,
      reliability: 0.15,
      speed: 0.05,
      free: 0.05,
    },
    filters: {
      require_tools: true,
      min_context: 128_000,
      privacy: "any",
      tiers: ["local", "free", "trial"],
      exclude: [],
    },
    max_candidates: 6,
  },
  "local-first": {
    id: "local-first",
    description: "Keep sensitive code on the machine whenever a local model can do the job.",
    weights: {
      local: 0.35,
      reliability: 0.2,
      coding: 0.25,
      context: 0.1,
      speed: 0.05,
      free: 0.05,
    },
    filters: {
      require_tools: true,
      min_context: 64_000,
      privacy: "any",
      tiers: ["local", "free", "trial"],
      exclude: [],
    },
    max_candidates: 6,
  },
  cheap: {
    id: "cheap",
    description: "Maximise free capacity before touching anything metered.",
    weights: {
      free: 0.4,
      coding: 0.25,
      context: 0.15,
      speed: 0.1,
      reliability: 0.1,
    },
    filters: {
      require_tools: true,
      min_context: 32_000,
      privacy: "any",
      tiers: ["local", "free", "trial"],
      exclude: [],
    },
    max_candidates: 8,
  },
  vision: {
    id: "vision",
    description: "Screenshots, diagrams, and UI review.",
    weights: {
      vision: 0.35,
      coding: 0.2,
      context: 0.2,
      reliability: 0.15,
      speed: 0.05,
      free: 0.05,
    },
    filters: {
      require_tools: true,
      require_vision: true,
      min_context: 64_000,
      privacy: "any",
      tiers: ["local", "free", "trial"],
      exclude: [],
    },
    max_candidates: 4,
  },
};

export function policyPath(id: string): string {
  return `${projectRoot()}config/policies/${id}.yaml`;
}

export function parsePolicy(raw: unknown): Policy {
  return PolicySchema.parse(raw);
}

export function loadPolicy(id: string): Policy {
  const path = policyPath(id);
  if (!existsSync(path)) {
    const fallback = DEFAULT_POLICIES[id];
    if (!fallback) {
      const available = Object.keys(DEFAULT_POLICIES).sort().join(", ");
      throw new Error(`Unknown policy "${id}". Available: ${available}`);
    }
    return fallback;
  }
  return parsePolicy(parseYaml(readFileSync(path, "utf8")));
}

export function listPolicies(): Policy[] {
  return Object.values(DEFAULT_POLICIES);
}

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";
import { z } from "zod";
import type { Catalog, Model, Provider, Tier } from "./types.js";

const TierSchema = z.enum(["local", "free", "trial", "paid"]);
const PrivacySchema = z.enum(["local", "remote"]);

const LimitsSchema = z
  .object({
    rpm: z.number().positive().optional(),
    rpd: z.number().positive().optional(),
    tpm: z.number().positive().optional(),
    tpd: z.number().positive().optional(),
    notes: z.string().optional(),
  })
  .strict();

const ModelSpecSchema = z
  .object({
    id: z.string().min(1),
    upstream: z.string().min(1),
    name: z.string().optional(),
    context: z.number().int().positive(),
    output: z.number().int().positive().optional(),
    tools: z.boolean().default(false),
    vision: z.boolean().default(false),
    reasoning: z.boolean().default(false),
    coding: z.number().min(0).max(5).default(3),
    speed: z.number().min(0).max(5).default(3),
    reliability: z.number().min(0).max(5).default(3),
    tier: TierSchema.optional(),
    limits: LimitsSchema.optional(),
    notes: z.string().optional(),
    source: z.string().url().optional(),
    verified_at: z.string().optional(),
  })
  .strict();

const ProviderSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
    name: z.string().min(1),
    kind: z.enum(["openai-compatible", "gateway", "local"]).default("openai-compatible"),
    base_url: z.string().url().optional(),
    auth: z
      .object({
        type: z.literal("env"),
        name: z.string().min(1),
      })
      .strict()
      .optional(),
    keys: z
      .object({
        url: z.string().url(),
        effort: z.enum(["easy", "phone", "card", "manual"]).default("easy"),
        steps: z.array(z.string().min(1)).optional(),
        omniroute: z
          .string()
          .regex(/^[a-z0-9][a-z0-9-]*$/)
          .optional(),
      })
      .strict()
      .optional(),
    verify: z
      .object({
        path: z.string().regex(/^\/[A-Za-z0-9/_-]*$/).optional(),
        skip: z.string().min(1).optional(),
      })
      .strict()
      .optional(),
    tier: TierSchema,
    privacy: PrivacySchema,
    docs: z.string().url().optional(),
    notes: z.string().optional(),
    models: z.array(ModelSpecSchema).min(1),
  })
  .strict();

const CatalogSchema = z
  .object({
    version: z.literal(1),
    updated_at: z.string().min(1),
    providers: z.array(ProviderSchema).min(1),
  })
  .strict();

export function projectRoot(): string {
  return fileURLToPath(new URL("../../", import.meta.url));
}

export function defaultCatalogPath(): string {
  return process.env.ENERGYTROPY_CONFIG ?? `${projectRoot()}config/providers.yaml`;
}

export function parseCatalog(raw: unknown): Catalog {
  return CatalogSchema.parse(raw);
}

export function loadCatalog(path = defaultCatalogPath()): Catalog {
  const text = readFileSync(path, "utf8");
  return parseCatalog(parseYaml(text));
}

export function flattenCatalog(catalog: Catalog): Model[] {
  return catalog.providers.flatMap((provider: Provider) =>
    provider.models.map((spec) => ({
      ...spec,
      tier: spec.tier ?? provider.tier,
      privacy: provider.privacy,
      key: `${provider.id}/${spec.id}`,
      providerId: provider.id,
      providerName: provider.name,
      providerTier: provider.tier,
      baseUrl: provider.base_url,
      authEnv: provider.auth?.name,
      providerDocs: provider.docs,
      providerNotes: provider.notes,
    })),
  );
}

export interface ModelFilter {
  free?: boolean;
  local?: boolean;
  tools?: boolean;
  vision?: boolean;
  minContext?: number;
  provider?: string;
}

export function filterModels(models: Model[], filter: ModelFilter = {}): Model[] {
  return models.filter((model) => {
    if (filter.free && model.tier === "paid") return false;
    if (filter.local && model.privacy !== "local") return false;
    if (filter.tools && !model.tools) return false;
    if (filter.vision && !model.vision) return false;
    if (filter.minContext && model.context < filter.minContext) return false;
    if (filter.provider && model.providerId !== filter.provider) return false;
    return true;
  });
}

export function tierRank(tier: Tier): number {
  return { local: 0, free: 1, trial: 2, paid: 3 }[tier];
}

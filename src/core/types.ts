export type Tier = "local" | "free" | "trial" | "paid";
export type Privacy = "local" | "remote";
export type Task = "coding" | "reasoning" | "fast" | "vision" | "chat";
export type PolicyPrivacy = "any" | Privacy;

export interface Limits {
  rpm?: number;
  rpd?: number;
  tpm?: number;
  tpd?: number;
  notes?: string;
}

export interface ModelSpec {
  /** Stable local key. Do not put a slash here; the provider id supplies the namespace. */
  id: string;
  /** The exact model id the upstream provider expects. */
  upstream: string;
  name?: string;
  context: number;
  output?: number;
  tools: boolean;
  vision: boolean;
  reasoning: boolean;
  /** 0-5, editorially scored for coding tasks. */
  coding: number;
  /** 0-5, higher is faster. */
  speed: number;
  /** 0-5, higher is more predictable. */
  reliability: number;
  tier?: Tier;
  limits?: Limits;
  notes?: string;
  source?: string;
  verified_at?: string;
}

export interface Provider {
  id: string;
  name: string;
  kind: "openai-compatible" | "gateway" | "local";
  base_url?: string;
  auth?: {
    type: "env";
    name: string;
  };
  tier: Tier;
  privacy: Privacy;
  docs?: string;
  notes?: string;
  models: ModelSpec[];
}

export interface Catalog {
  version: 1;
  updated_at: string;
  providers: Provider[];
}

export interface Model extends Omit<ModelSpec, "tier"> {
  tier: Tier;
  privacy: Privacy;
  key: string;
  providerId: string;
  providerName: string;
  providerTier: Tier;
  baseUrl?: string;
  authEnv?: string;
  providerDocs?: string;
  providerNotes?: string;
}

export interface PolicyFilters {
  min_context?: number;
  require_tools?: boolean;
  require_vision?: boolean;
  privacy?: PolicyPrivacy;
  tiers?: Tier[];
  exclude?: string[];
}

export interface Policy {
  id: string;
  description: string;
  weights: Record<string, number>;
  filters: PolicyFilters;
  max_candidates: number;
}

export interface PlanRequest {
  task: Task;
  context?: number;
  tools?: boolean;
  privacy?: PolicyPrivacy;
  policy?: string;
  limit?: number;
}

export interface PlanCandidate {
  model: Model;
  score: number;
  reasons: string[];
}

export interface Plan {
  generated_at: string;
  request: Required<Pick<PlanRequest, "task">> & Omit<PlanRequest, "task">;
  policy: Policy;
  candidates: PlanCandidate[];
}

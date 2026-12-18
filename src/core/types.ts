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

export interface KeysInfo {
  /** Page where the user creates an API key. */
  url: string;
  /** Rough friction: easy (email/social login), phone (SMS verification), card (payment method), manual (extra steps). */
  effort: "easy" | "phone" | "card" | "manual";
  /** Short, ordered steps shown by `energy keys guide` and `energy onboard`. */
  steps?: string[];
  /** Matching provider id in OmniRoute (for `energy keys push`). */
  omniroute?: string;
}

export interface VerifyInfo {
  /** Path appended to base_url for a GET key check. Defaults to "/models". */
  path?: string;
  /** When set, the provider is not verified over the network and this is the reason shown. */
  skip?: string;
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
  keys?: KeysInfo;
  verify?: VerifyInfo;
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

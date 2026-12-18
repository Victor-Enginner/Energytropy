export interface OpenCodeOptions {
  baseUrl: string;
  model: string;
  envVar?: string;
  context?: number;
  output?: number;
}

export interface OpenCodeConfig {
  $schema: string;
  model: string;
  providers: Record<string, unknown>;
  compaction: {
    auto: boolean;
    keep: { tokens: number };
    buffer: string;
  };
}

export function buildOpenCodeConfig(options: OpenCodeOptions): OpenCodeConfig {
  const envVar = options.envVar ?? "OMNIROUTE_API_KEY";
  const model = options.model || "auto/coding:free";
  const modelIds = [...new Set(["auto", model])];
  const models: Record<string, unknown> = {};

  for (const id of modelIds) {
    models[id] = {
      name: id === "auto" ? "OmniRoute Auto" : `OmniRoute ${id}`,
      tool_call: true,
      reasoning: true,
      limit: {
        context: options.context ?? 200_000,
        output: options.output ?? 32_000,
      },
    };
  }

  return {
    $schema: "https://opencode.ai/config.json",
    model: `omniroute/${model}`,
    providers: {
      omniroute: {
        name: "OmniRoute",
        npm: "@ai-sdk/openai-compatible",
        options: {
          baseURL: options.baseUrl,
          apiKey: `{env:${envVar}}`,
        },
        models,
      },
    },
    compaction: {
      auto: true,
      keep: { tokens: 15_000 },
      buffer: "15%",
    },
  };
}

export function renderOpenCodeConfig(options: OpenCodeOptions): string {
  return `${JSON.stringify(buildOpenCodeConfig(options), null, 2)}\n`;
}

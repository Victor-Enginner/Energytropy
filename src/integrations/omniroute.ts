export const OMNIROUTE_DEFAULT_BASE_URL = "http://127.0.0.1:20128/v1";

export interface OmniRouteGuideOptions {
  baseUrl: string;
  model: string;
}

export function renderOmniRouteGuide(options: OmniRouteGuideOptions): string {
  return `# Energytropy + OmniRoute

Energytropy does not proxy prompts. It prepares the control plane; OmniRoute is the
OpenAI-compatible data plane that talks to providers and applies fallbacks.

## 1. Install and start OmniRoute

\`\`\`bash
npm install -g omniroute
omniroute
\`\`\`

Open <http://localhost:20128>, then:

1. Connect at least three free providers (for example Google AI Studio, Groq, NVIDIA NIM, OpenRouter, or Kilo Gateway).
2. Hide paid models in **Settings → Routing** so \`auto\` cannot silently spend money.
3. Create an endpoint key in **Dashboard → Endpoints**.
4. Keep the gateway bound to \`127.0.0.1\`.

## 2. Point OpenCode at the gateway

Use \`energy init --target opencode\` to generate \`opencode.json\`, or create it manually:

\`\`\`json
{
  "$schema": "https://opencode.ai/config.json",
  "model": "omniroute/${options.model}",
  "providers": {
    "omniroute": {
      "name": "OmniRoute",
      "npm": "@ai-sdk/openai-compatible",
      "options": {
        "baseURL": "${options.baseUrl}",
        "apiKey": "{env:OMNIROUTE_API_KEY}"
      },
      "models": {
        "auto": { "name": "OmniRoute Auto" },
        "${options.model}": { "name": "OmniRoute ${options.model}" }
      }
    }
  }
}
\`\`\`

## 3. Verify

\`\`\`bash
energy doctor --gateway ${options.baseUrl} --network
energy bench --base-url ${options.baseUrl} --model ${options.model}
\`\`\`

## 4. OpenBot

In OpenBot, select **OpenCode** and connect it. OpenBot pins its own OpenCode
runtime. If the model picker does not show OmniRoute models, add the same
OpenAI-compatible endpoint in OpenBot's custom endpoint settings.

## Free-tier rules

- Free tiers change without notice. Re-check quotas before relying on them.
- Many free tiers log or train on prompts. Do not send secrets or client code.
- A fallback chain is not a guarantee. Keep a local Ollama model as the last hop.
`;
}

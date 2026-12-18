import { readFileSync } from "node:fs";
import { parseArgs } from "./core/args.js";
import { color } from "./core/format.js";
import { loadLocalEnv } from "./core/keys.js";
import { runBench } from "./commands/bench.js";
import { runCatalog } from "./commands/catalog.js";
import { runDoctor } from "./commands/doctor.js";
import { runInit } from "./commands/init.js";
import { runKeys } from "./commands/keys.js";
import { runOnboard } from "./commands/onboard.js";
import { runPlan } from "./commands/plan.js";

const HELP = `${color.bold("energytropy")} — a free-tier-first control plane for coding agents.

${color.bold("Usage")}
  energy <command> [options]

${color.bold("Start here")}
  onboard     Guided setup: get 2 free keys, one provider at a time
  keys        List, guide, save, or verify provider API keys
  catalog     List the provider and model catalog
  plan        Build a scored fallback chain for a task
  init        Generate OpenCode and OmniRoute setup files
  doctor      Check Node, env vars, keys (--verify-keys), tools, and the gateway
  bench       Run a small OpenAI-compatible smoke benchmark
  version     Print the CLI version
  help        Show this help

${color.bold("Examples")}
  energy onboard --open
  energy keys guide google-ai-studio
  energy keys verify
  energy keys push
  energy catalog --free --tools --min-context 128000
  energy plan --task coding --context 200000 --privacy any
  energy init --target all --base-url http://127.0.0.1:20128/v1
  energy doctor --verify-keys --gateway http://127.0.0.1:20128/v1 --network
  energy bench --model auto/coding:free --tasks evals/smoke.jsonl

${color.bold("Docs")}
  README.md · docs/ONBOARDING.md · docs/ARCHITECTURE.md · docs/ROUTING.md · docs/EVALS.md
`;

function version(): string {
  try {
    const packageJson = JSON.parse(
      readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    ) as { version?: string };
    return packageJson.version ?? "0.0.0";
  } catch {
    return "0.0.0";
  }
}

export async function main(argv: string[]): Promise<number> {
  const [command, ...rest] = argv;
  if (!command || command === "help" || command === "--help" || command === "-h") {
    console.log(HELP);
    return 0;
  }

  const args = parseArgs(rest);

  if (command === "version" || command === "--version" || command === "-v") {
    console.log(version());
    return 0;
  }

  // Shell env wins; ~/.energytropy/env and ./.env fill in what is missing.
  loadLocalEnv();

  switch (command) {
    case "onboard":
      return runOnboard(args);
    case "keys":
      return runKeys(args);
    case "catalog":
      return runCatalog(args);
    case "plan":
      return runPlan(args);
    case "init":
      return runInit(args);
    case "doctor":
      return runDoctor(args);
    case "bench":
      return runBench(args);
    default:
      console.error(`Unknown command: ${command}\n`);
      console.log(HELP);
      return 1;
  }
}

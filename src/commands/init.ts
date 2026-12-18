import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { flagBool, flagString, type ParsedArgs } from "../core/args.js";
import { collectEnvVars, renderEnvExample } from "../core/env.js";
import { flattenCatalog, loadCatalog } from "../core/catalog.js";
import { renderOpenCodeConfig } from "../integrations/opencode.js";
import { OMNIROUTE_DEFAULT_BASE_URL, renderOmniRouteGuide } from "../integrations/omniroute.js";

type Target = "opencode" | "omniroute" | "all";

function parseTarget(value: string | undefined): Target {
  if (!value) return "all";
  if (value !== "opencode" && value !== "omniroute" && value !== "all") {
    throw new Error('--target must be "opencode", "omniroute", or "all"');
  }
  return value;
}

function writeGenerated(path: string, content: string, force: boolean, dryRun: boolean): void {
  if (existsSync(path) && !force) {
    console.log(`skip  ${path} (exists; use --force to overwrite)`);
    return;
  }
  if (dryRun) {
    console.log(`\n--- ${path} ---\n${content}`);
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, "utf8");
  console.log(`write ${path}`);
}

export function runInit(args: ParsedArgs): number {
  const target = parseTarget(flagString(args, "target"));
  const baseUrl =
    flagString(args, "base-url") ?? process.env.OMNIROUTE_BASE_URL ?? OMNIROUTE_DEFAULT_BASE_URL;
  const model = flagString(args, "model") ?? "auto/coding:free";
  const output = resolve(flagString(args, "output") ?? process.cwd());
  const force = flagBool(args, "force");
  const dryRun = flagBool(args, "dry-run");

  const envVars = collectEnvVars(flattenCatalog(loadCatalog()));
  const envExample = renderEnvExample(envVars, baseUrl);
  const guide = renderOmniRouteGuide({ baseUrl, model });

  if (target === "opencode" || target === "all") {
    writeGenerated(
      resolve(output, "opencode.json"),
      renderOpenCodeConfig({ baseUrl, model }),
      force,
      dryRun,
    );
  }

  if (target === "omniroute" || target === "all") {
    writeGenerated(resolve(output, "ENERGYTROPY.md"), guide, force, dryRun);
  }

  writeGenerated(resolve(output, ".env.energytropy.example"), envExample, force, dryRun);

  if (!dryRun) {
    console.log("\nNext steps:");
    console.log("  1. energy onboard            (get and verify the two free starter keys)");
    console.log("  2. npm install -g omniroute && omniroute");
    console.log("  3. energy keys push          (send saved keys to OmniRoute, or paste in the dashboard)");
    console.log("  4. Hide paid models in OmniRoute: Settings -> Routing; create an endpoint key.");
    console.log("  5. Set OMNIROUTE_API_KEY (export or ~/.energytropy/env).");
    console.log("  6. energy doctor --gateway " + baseUrl + " --network");
    console.log("  7. energy bench --base-url " + baseUrl + " --model " + model);
  }

  return 0;
}

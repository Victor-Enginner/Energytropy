import { spawnSync } from "node:child_process";
import { flagBool, flagString, type ParsedArgs } from "../core/args.js";
import { flattenCatalog, loadCatalog } from "../core/catalog.js";
import { color, statusLabel, table } from "../core/format.js";
import { verifyAllKeys } from "../core/keys.js";
import type { Catalog } from "../core/types.js";
import { OMNIROUTE_DEFAULT_BASE_URL } from "../integrations/omniroute.js";

type Status = "ok" | "warn" | "fail";

interface Check {
  name: string;
  status: Status;
  detail: string;
}

function commandExists(command: string): boolean {
  const checker = process.platform === "win32" ? "where" : "which";
  const result = spawnSync(checker, [command], { stdio: "ignore" });
  return result.status === 0;
}

async function gatewayCheck(baseUrl: string, apiKey: string | undefined): Promise<Check> {
  const url = `${baseUrl.replace(/\/$/, "")}/models`;
  try {
    const headers: Record<string, string> = {};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(5_000),
    });
    if (response.ok) {
      return { name: "gateway", status: "ok", detail: `${url} responded ${response.status}` };
    }
    return {
      name: "gateway",
      status: "fail",
      detail: `${url} responded ${response.status}${response.status === 401 ? " (check OMNIROUTE_API_KEY)" : ""}`,
    };
  } catch (error) {
    return {
      name: "gateway",
      status: "fail",
      detail: `${url} unreachable: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function runDoctor(args: ParsedArgs): Promise<number> {
  const checks: Check[] = [];
  const major = Number(process.versions.node.split(".")[0]);
  checks.push({
    name: "node",
    status: major >= 22 ? "ok" : "fail",
    detail: `v${process.versions.node}${major >= 22 ? "" : " (requires >=22)"}`,
  });

  let catalog: Catalog | undefined;
  try {
    catalog = loadCatalog();
    const models = flattenCatalog(catalog);
    checks.push({
      name: "catalog",
      status: "ok",
      detail: `${models.length} models across ${catalog.providers.length} providers (${catalog.updated_at})`,
    });
  } catch (error) {
    checks.push({
      name: "catalog",
      status: "fail",
      detail: error instanceof Error ? error.message : String(error),
    });
    catalog = undefined;
  }

  if (catalog) {
    const envVars = [
      ...new Set(
        flattenCatalog(catalog)
          .map((model) => model.authEnv)
          .filter((value): value is string => Boolean(value)),
      ),
    ].sort();

    for (const name of envVars) {
      checks.push({
        name: `env:${name}`,
        status: process.env[name] ? "ok" : "warn",
        detail: process.env[name] ? "set" : "not set (provider unavailable)",
      });
    }

    if (flagBool(args, "verify-keys")) {
      const keyChecks = await verifyAllKeys(catalog.providers);
      for (const keyCheck of keyChecks) {
        if (keyCheck.detail === "not set" || keyCheck.detail === "no key needed") continue;
        checks.push({
          name: `key:${keyCheck.providerId}`,
          status:
            keyCheck.status === "ok"
              ? "ok"
              : keyCheck.status === "invalid"
                ? "fail"
                : "warn",
          detail: keyCheck.detail,
        });
      }
    }
  }

  for (const command of ["opencode", "omniroute", "ollama"]) {
    checks.push({
      name: `cmd:${command}`,
      status: commandExists(command) ? "ok" : "warn",
      detail: commandExists(command) ? "found" : "not found on PATH",
    });
  }

  const gateway =
    flagString(args, "gateway") ?? process.env.OMNIROUTE_BASE_URL ?? OMNIROUTE_DEFAULT_BASE_URL;
  const network = flagBool(args, "network") || Boolean(flagString(args, "gateway"));
  if (network) {
    checks.push(await gatewayCheck(gateway, process.env.OMNIROUTE_API_KEY));
  }

  if (flagBool(args, "json")) {
    console.log(JSON.stringify({ checks, gateway, network }, null, 2));
  } else {
    console.log(
      table(
        ["", "Check", "Detail"],
        checks.map((check) => [statusLabel(check.status), check.name, check.detail]),
      ),
    );
    const failures = checks.filter((check) => check.status === "fail").length;
    const warnings = checks.filter((check) => check.status === "warn").length;
    console.log(
      `\n${color.green(`${checks.length - failures - warnings} ok`)} · ` +
        `${color.yellow(`${warnings} warn`)} · ${color.red(`${failures} fail`)}`,
    );
  }

  return checks.some((check) => check.status === "fail") ? 1 : 0;
}

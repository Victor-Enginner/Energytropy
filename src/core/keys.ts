import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import type { Provider } from "./types.js";

/**
 * Providers that are enough to get started. Two keys cover most coding work;
 * everything else is optional and can be added later.
 */
export const STARTER_PROVIDERS = ["google-ai-studio", "groq"] as const;

export const LOCAL_ENV_HEADER =
  "# Energytropy local keys. Written by `energy keys set`. Never commit this file.\n";

export function energyHome(): string {
  return process.env.ENERGYTROPY_HOME ?? join(homedir(), ".energytropy");
}

export function envFilePath(): string {
  return join(energyHome(), "env");
}

export function parseEnvFile(text: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!match) continue;
    let value = match[2]!.trim();
    if (
      (value.startsWith('"') && value.endsWith('"') && value.length >= 2) ||
      (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    ) {
      value = value.slice(1, -1);
    }
    if (value.length > 0) result[match[1]!] = value;
  }
  return result;
}

export function upsertEnvText(text: string, name: string, value: string): string {
  const lines = text.length > 0 ? text.replace(/\r\n/g, "\n").split("\n") : [];
  while (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();

  const pattern = new RegExp(`^\\s*(?:export\\s+)?${name}\\s*=`);
  let replaced = false;
  const next = lines.map((line) => {
    if (!replaced && pattern.test(line)) {
      replaced = true;
      return `${name}=${value}`;
    }
    return line;
  });
  if (!replaced) next.push(`${name}=${value}`);
  return `${next.join("\n")}\n`;
}

export function readEnvFile(path = envFilePath()): Record<string, string> {
  if (!existsSync(path)) return {};
  return parseEnvFile(readFileSync(path, "utf8"));
}

/**
 * Load local key files into process.env without overriding variables that are
 * already set by the shell. Precedence: shell env > ~/.energytropy/env > ./.env
 */
export function loadLocalEnv(): void {
  const sources = [envFilePath(), join(process.cwd(), ".env")];
  for (const source of sources) {
    if (!existsSync(source)) continue;
    for (const [name, value] of Object.entries(parseEnvFile(readFileSync(source, "utf8")))) {
      if (process.env[name] === undefined) process.env[name] = value;
    }
  }
}

export function saveKey(name: string, value: string, path = envFilePath()): string {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  const existing = existsSync(path) ? readFileSync(path, "utf8") : "";
  const header = existing.trim().length === 0 ? LOCAL_ENV_HEADER : "";
  const next = upsertEnvText(`${header}${existing}`, name, value);
  writeFileSync(path, next, { encoding: "utf8", mode: 0o600 });
  try {
    chmodSync(path, 0o600);
  } catch {
    // Windows does not support POSIX modes; the directory is still per-user.
  }
  process.env[name] = value;
  return path;
}

export function maskKey(value: string | undefined): string {
  if (!value) return "—";
  if (value.length <= 10) return "••••";
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export interface KeyRow {
  provider: Provider;
  envVar?: string;
  needsKey: boolean;
  keyPresent: boolean;
  masked?: string;
  keysUrl?: string;
  effort?: string;
  omnirouteId?: string;
  starter: boolean;
}

function rowRank(row: KeyRow): number {
  const starterIndex = (STARTER_PROVIDERS as readonly string[]).indexOf(row.provider.id);
  if (starterIndex >= 0) return starterIndex;
  if (row.needsKey) return 100;
  return 200;
}

export function buildKeyRows(
  providers: Provider[],
  env: Record<string, string | undefined> = process.env,
): KeyRow[] {
  const rows: KeyRow[] = providers.map((provider) => {
    const envVar = provider.auth?.name;
    const value = envVar ? env[envVar] : undefined;
    return {
      provider,
      envVar,
      needsKey: Boolean(envVar),
      keyPresent: Boolean(value),
      masked: value ? maskKey(value) : undefined,
      keysUrl: provider.keys?.url,
      effort: provider.keys?.effort,
      omnirouteId: provider.keys?.omniroute,
      starter: (STARTER_PROVIDERS as readonly string[]).includes(provider.id),
    };
  });
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => rowRank(a.row) - rowRank(b.row) || a.index - b.index)
    .map(({ row }) => row);
}

export type KeyCheckStatus = "ok" | "invalid" | "unverified" | "skipped";

export interface KeyCheck {
  providerId: string;
  name: string;
  envVar?: string;
  status: KeyCheckStatus;
  detail: string;
}

function invalidBody(text: string): boolean {
  return /(api[\s_-]?key|unauth|permission|credential|invalid)/i.test(text);
}

export async function verifyProviderKey(
  provider: Provider,
  key: string,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 10_000,
): Promise<KeyCheck> {
  const base = { providerId: provider.id, name: provider.name, envVar: provider.auth?.name };

  if (!provider.auth || provider.kind === "local") {
    return { ...base, status: "skipped", detail: "no key needed" };
  }
  if (provider.verify?.skip) {
    return { ...base, status: "skipped", detail: provider.verify.skip };
  }
  if (!provider.base_url) {
    return { ...base, status: "skipped", detail: "no base_url in the catalog" };
  }
  if (/ACCOUNT_ID/.test(provider.base_url)) {
    return {
      ...base,
      status: "skipped",
      detail: "base_url still contains ACCOUNT_ID; replace it before verifying",
    };
  }
  if (key.trim().length === 0) {
    return { ...base, status: "invalid", detail: "empty key" };
  }

  const path = provider.verify?.path ?? "/models";
  const url = `${provider.base_url.replace(/\/+$/, "")}${path}`;
  try {
    const response = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${key.trim()}`, Accept: "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.ok) {
      return { ...base, status: "ok", detail: `HTTP ${response.status}` };
    }
    if (response.status === 401 || response.status === 403) {
      return { ...base, status: "invalid", detail: `HTTP ${response.status} — key rejected` };
    }
    if (response.status === 400) {
      let body = "";
      try {
        body = await response.text();
      } catch {
        body = "";
      }
      if (invalidBody(body)) {
        return { ...base, status: "invalid", detail: "HTTP 400 — key rejected" };
      }
    }
    return { ...base, status: "unverified", detail: `HTTP ${response.status} from ${url}` };
  } catch (error) {
    return {
      ...base,
      status: "unverified",
      detail: `network error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

export async function verifyAllKeys(
  providers: Provider[],
  env: Record<string, string | undefined> = process.env,
  fetchImpl: typeof fetch = fetch,
): Promise<KeyCheck[]> {
  const checks = await Promise.all(
    providers.map(async (provider) => {
      const envVar = provider.auth?.name;
      if (!envVar) {
        return {
          providerId: provider.id,
          name: provider.name,
          status: "skipped" as const,
          detail: "no key needed",
        };
      }
      const value = env[envVar];
      if (!value) {
        return {
          providerId: provider.id,
          name: provider.name,
          envVar,
          status: "skipped" as const,
          detail: "not set",
        };
      }
      return verifyProviderKey(provider, value, fetchImpl);
    }),
  );
  return checks;
}

import { flagBool, flagString, type ParsedArgs } from "../core/args.js";
import { openUrl } from "../core/browser.js";
import { loadCatalog } from "../core/catalog.js";
import { color, statusLabel, table } from "../core/format.js";
import {
  buildKeyRows,
  envFilePath,
  maskKey,
  saveKey,
  STARTER_PROVIDERS,
  verifyAllKeys,
  verifyProviderKey,
  type KeyCheck,
  type KeyCheckStatus,
  type KeyRow,
} from "../core/keys.js";
import { isInteractive, promptHidden, readStdinLine } from "../core/prompt.js";
import {
  omnirouteAddArgs,
  pushKeysToOmniRoute,
  type PushTarget,
} from "../core/omniroute-push.js";
import type { Provider } from "../core/types.js";

const EFFORT: Record<string, string> = {
  easy: "easy (email or social login)",
  phone: "phone verification",
  card: "payment method required",
  manual: "manual steps (extra setup)",
};

function checkLabel(status: KeyCheckStatus): string {
  if (status === "ok") return statusLabel("ok");
  if (status === "invalid") return statusLabel("fail");
  return statusLabel("warn");
}

export function findProvider(providers: Provider[], id: string): Provider {
  const provider = providers.find((entry) => entry.id === id);
  if (!provider) {
    throw new Error(
      `Unknown provider "${id}". Available: ${providers.map((entry) => entry.id).join(", ")}`,
    );
  }
  return provider;
}

export function renderKeyGuide(row: KeyRow): string {
  const provider = row.provider;
  const lines: string[] = [color.bold(`${provider.name} (${provider.id})`)];
  if (row.keysUrl) lines.push(`  Key page: ${row.keysUrl}`);
  if (row.effort) lines.push(`  Effort:   ${EFFORT[row.effort] ?? row.effort}`);
  if (row.envVar) lines.push(`  Env var:  ${row.envVar}`);
  if (row.omnirouteId) lines.push(`  OmniRoute: provider id ${row.omnirouteId}`);
  const steps = provider.keys?.steps ?? [];
  if (steps.length > 0) {
    lines.push("  Steps:");
    steps.forEach((step, index) => lines.push(`    ${index + 1}. ${step}`));
  }
  const limits = provider.models[0]?.limits;
  const limitText = [
    limits?.rpm ? `${limits.rpm} rpm` : "",
    limits?.rpd ? `${limits.rpd} rpd` : "",
    limits?.notes ?? "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (limitText) lines.push(`  Limits:   ${limitText}`);
  if (provider.notes) lines.push(`  Note:     ${provider.notes}`);
  const status = !row.needsKey
    ? color.green("not needed")
    : row.keyPresent
      ? color.green(`set (${row.masked})`)
      : color.yellow("missing");
  lines.push(`  Status:   ${status}`);
  return lines.join("\n");
}

function runList(args: ParsedArgs): number {
  const providers = loadCatalog().providers;
  const rows = buildKeyRows(providers);

  if (flagBool(args, "json")) {
    console.log(
      JSON.stringify(
        {
          env_file: envFilePath(),
          starter: STARTER_PROVIDERS,
          keys: rows.map((row) => ({
            provider: row.provider.id,
            name: row.provider.name,
            env_var: row.envVar ?? null,
            needs_key: row.needsKey,
            set: row.keyPresent,
            masked: row.masked ?? null,
            effort: row.effort ?? null,
            keys_url: row.keysUrl ?? null,
            omniroute: row.omnirouteId ?? null,
            starter: row.starter,
          })),
        },
        null,
        2,
      ),
    );
    return 0;
  }

  const tableRows = rows.map((row) => [
    row.starter ? `${row.provider.name} *` : row.provider.name,
    row.envVar ?? "—",
    !row.needsKey
      ? color.green("not needed")
      : row.keyPresent
        ? color.green(`set ${row.masked}`)
        : color.yellow("missing"),
    row.effort ?? "—",
    row.keysUrl ?? "—",
  ]);

  console.log(table(["Provider", "Env var", "Key", "Effort", "Key page"], tableRows));
  const needed = rows.filter((row) => row.needsKey);
  const set = needed.filter((row) => row.keyPresent);
  const starterMissing = rows
    .filter((row) => row.starter && row.needsKey && !row.keyPresent)
    .map((row) => row.provider.id);

  console.log(`\n${set.length}/${needed.length} keys set · local key file: ${envFilePath()}`);
  console.log(
    `* = starter set (${STARTER_PROVIDERS.join(" + ")}) — two keys are enough to start; the rest is optional.`,
  );
  console.log(
    "No account at all? Use local Ollama/LM Studio or the anonymous Kilo Gateway (no key needed).",
  );
  if (starterMissing.length > 0) {
    console.log(
      `Next: energy onboard   (starter keys missing: ${starterMissing.join(", ")})`,
    );
  } else if (set.length > 0) {
    console.log(
      "Keys are ready. Next: energy keys push (send them to OmniRoute), then energy doctor --verify-keys",
    );
  } else {
    console.log("No keys set yet. Run: energy onboard");
  }
  return 0;
}

function runGuide(args: ParsedArgs, ids: string[]): number {
  const providers = loadCatalog().providers;
  const rows = buildKeyRows(providers);
  const open = flagBool(args, "open");
  const all = flagBool(args, "all");

  let selected: KeyRow[];
  if (ids.length > 0) {
    selected = ids.map((id) => {
      const provider = findProvider(providers, id);
      return rows.find((row) => row.provider.id === provider.id)!;
    });
  } else if (all) {
    selected = rows.filter((row) => row.needsKey);
  } else {
    selected = rows.filter((row) => row.starter);
  }

  if (selected.length === 0) {
    console.log("Nothing to guide: no providers need a key.");
    return 0;
  }

  console.log(
    "Official key pages only. Energytropy never asks for passwords, cookies, or account access.\n",
  );
  for (const row of selected) {
    console.log(renderKeyGuide(row));
    if (open && row.keysUrl) {
      openUrl(row.keysUrl);
    }
    if (row.needsKey && row.envVar) {
      console.log(
        `  Save it:  energy keys set ${row.provider.id}   (reads the key from stdin, or prompts hidden)`,
      );
    }
    console.log("");
  }
  if (isInteractive() && flagBool(args, "open")) {
    console.log("Opened the key page(s) in your default browser.");
  }
  return 0;
}

async function runSet(args: ParsedArgs, rest: string[]): Promise<number> {
  const providers = loadCatalog().providers;
  const id = rest[0] ?? flagString(args, "provider");
  if (!id) {
    throw new Error("Usage: energy keys set <provider>   (see `energy keys` for provider ids)");
  }
  const provider = findProvider(providers, id);
  const envVar = provider.auth?.name;
  if (!envVar) {
    console.log(`${provider.name} needs no API key.`);
    return 0;
  }

  let key: string | null;
  if (flagBool(args, "stdin") || !isInteractive()) {
    key = await readStdinLine();
    if (!key) {
      throw new Error(
        "No key received on stdin. Example: echo \"$KEY\" | energy keys set " + provider.id,
      );
    }
  } else {
    key = await promptHidden(`Paste ${envVar} for ${provider.name} (hidden; Enter to cancel): `);
    if (!key) {
      console.log("Cancelled. Nothing was saved.");
      return 1;
    }
  }

  const verify = !flagBool(args, "no-verify");
  if (verify) {
    const check = await verifyProviderKey(provider, key);
    console.log(`${checkLabel(check.status)} ${provider.name}: ${check.detail}`);
    if (check.status === "invalid" && !flagBool(args, "force")) {
      console.error("Not saved. Fix the key and retry, or pass --force to save without validation.");
      return 1;
    }
  }

  const target = flagString(args, "out") ?? envFilePath();
  const saved = saveKey(envVar, key, target);
  console.log(`${statusLabel("ok")} saved ${envVar} (${maskKey(key)}) to ${saved}`);
  console.log("The key is not printed and the file is outside any git repository.");
  return 0;
}

async function runVerify(args: ParsedArgs): Promise<number> {
  const providers = loadCatalog().providers;
  const rows = buildKeyRows(providers).filter((row) => row.needsKey && row.keyPresent);

  if (rows.length === 0) {
    console.log("No provider keys are set. Run `energy onboard` or `energy keys guide` first.");
    return 0;
  }

  const checks: KeyCheck[] = await verifyAllKeys(
    providers.filter((provider) => rows.some((row) => row.provider.id === provider.id)),
  );

  if (flagBool(args, "json")) {
    console.log(JSON.stringify({ checks }, null, 2));
  } else {
    console.log(
      table(
        ["", "Provider", "Env var", "Detail"],
        checks.map((check) => [
          checkLabel(check.status),
          check.name,
          check.envVar ?? "—",
          check.detail,
        ]),
      ),
    );
  }

  const invalid = checks.filter((check) => check.status === "invalid").length;
  const unverified = checks.filter((check) => check.status === "unverified").length;
  if (!flagBool(args, "json")) {
    console.log(
      `\n${checks.length - invalid - unverified} ok · ${unverified} unverified · ${invalid} invalid`,
    );
    if (invalid > 0) {
      console.log("Replace or rotate the rejected key(s) with: energy keys set <provider>");
    }
  }
  return invalid > 0 ? 1 : 0;
}

async function runPush(args: ParsedArgs, ids: string[]): Promise<number> {
  const providers = loadCatalog().providers;
  const rows = buildKeyRows(providers);
  let selected: KeyRow[];
  if (ids.length > 0) {
    selected = ids.map((id) => {
      const provider = findProvider(providers, id);
      const row = rows.find((entry) => entry.provider.id === provider.id)!;
      if (!row.keyPresent || !row.envVar) {
        throw new Error(
          `No key saved for ${row.provider.name}. Run: energy keys set ${row.provider.id}`,
        );
      }
      return row;
    });
  } else {
    selected = rows.filter((row) => row.needsKey && row.keyPresent);
  }

  if (selected.length === 0) {
    console.log(
      "No saved keys to push. Run `energy onboard` first, or paste keys in the OmniRoute dashboard.",
    );
    return 0;
  }

  const targets: PushTarget[] = [];
  for (const row of selected) {
    const envVar = row.envVar!;
    if (!row.omnirouteId) {
      console.log(
        `${statusLabel("warn")} ${row.provider.name}: no OmniRoute mapping in the catalog; add it in the dashboard.`,
      );
      continue;
    }
    if (/ACCOUNT_ID/.test(row.provider.base_url ?? "")) {
      console.log(
        `${statusLabel("warn")} ${row.provider.name}: base_url still contains ACCOUNT_ID; configure it in the OmniRoute dashboard.`,
      );
      continue;
    }
    targets.push({
      providerId: row.provider.id,
      providerName: row.provider.name,
      omnirouteId: row.omnirouteId,
      envVar,
      key: process.env[envVar]!,
    });
  }

  if (targets.length === 0) return 0;

  if (flagBool(args, "dry-run")) {
    for (const target of targets) {
      console.log(
        `would run: omniroute ${omnirouteAddArgs(target.omnirouteId).join(" ")}  (${target.providerName} key on stdin)`,
      );
    }
    return 0;
  }

  const results = await pushKeysToOmniRoute(targets);
  let failed = 0;
  for (const result of results) {
    if (result.ok) {
      console.log(`${statusLabel("ok")} ${result.target.providerName}: ${result.detail}`);
    } else {
      failed += 1;
      console.log(`${statusLabel("fail")} ${result.target.providerName}: ${result.detail}`);
    }
  }
  if (failed > 0) {
    console.log(
      "\nSome keys were not added. Paste them in the OmniRoute dashboard: http://localhost:20128 → Providers.",
    );
    return 1;
  }
  console.log(
    "\nKeys sent to OmniRoute. Hide paid models in Settings → Routing, then run: energy doctor --verify-keys",
  );
  return 0;
}

export async function runKeys(args: ParsedArgs): Promise<number> {
  const sub = args.positionals[0] ?? "list";
  const rest = args.positionals.slice(1);
  switch (sub) {
    case "list":
      return runList(args);
    case "guide":
      return runGuide(args, rest);
    case "set":
      return runSet(args, rest);
    case "verify":
      return runVerify(args);
    case "push":
      return runPush(args, rest);
    case "help":
      printKeysHelp();
      return 0;
    default:
      console.error(`Unknown keys subcommand: ${sub}\n`);
      printKeysHelp();
      return 1;
  }
}

export function printKeysHelp(): void {
  console.log(`${color.bold("energy keys")} — get, save, verify, and push provider API keys.

${color.bold("Usage")}
  energy keys                      Status table: env var, set/missing, effort, key page
  energy keys guide [id...]        Step-by-step for the starter providers (or given ids)
  energy keys set <provider>       Save a key to ~/.energytropy/env (hidden prompt or stdin)
  energy keys verify               Check every set key against its provider
  energy keys push [id...]         Send saved keys to a running OmniRoute (via its CLI, stdin)

${color.bold("Options")}
  --open          guide: open the key page in the default browser
  --all           guide: include every provider that needs a key
  --no-verify     set: save without calling the provider first
  --force         set: save even if the provider rejects the key
  --out FILE      set: write to another env file
  --dry-run       push: print the OmniRoute commands without running them
  --json          list/verify: machine-readable output

${color.bold("Examples")}
  energy onboard
  energy keys guide --open
  echo "$GEMINI_API_KEY" | energy keys set google-ai-studio
  energy keys verify
  energy keys push
`);
}

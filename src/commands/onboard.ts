import { flagBool, type ParsedArgs } from "../core/args.js";
import { openUrl } from "../core/browser.js";
import { loadCatalog } from "../core/catalog.js";
import { color, statusLabel, table } from "../core/format.js";
import {
  buildKeyRows,
  envFilePath,
  maskKey,
  saveKey,
  STARTER_PROVIDERS,
  verifyProviderKey,
  type KeyRow,
} from "../core/keys.js";
import { isInteractive, promptHidden, promptVisible } from "../core/prompt.js";
import { renderKeyGuide } from "./keys.js";

function intro(rows: KeyRow[]): string {
  const starterNames = STARTER_PROVIDERS.map(
    (id) => rows.find((row) => row.provider.id === id)?.provider.name ?? id,
  ).join(" + ");
  return [
    color.bold("Energytropy onboarding — the short path"),
    "",
    "  0 accounts   Ollama or LM Studio locally, or the anonymous Kilo Gateway (no key needed).",
    `  2 keys       ${starterNames} — enough for most coding work.`,
    "  Optional     OpenRouter, NVIDIA NIM, Z.ai, Cloudflare, Cerebras (add later with `energy keys guide --all`).",
    "",
    `Keys are saved to ${envFilePath()} (outside any repo) and never printed.`,
    "The only network call is a single key check against the provider you choose.",
    "",
  ].join("\n");
}

function summary(rows: KeyRow[]): void {
  console.log("");
  console.log(
    table(
      ["Provider", "Env var", "Key"],
      rows
        .filter((row) => row.needsKey)
        .map((row) => [
          row.starter ? `${row.provider.name} *` : row.provider.name,
          row.envVar ?? "—",
          row.keyPresent ? color.green(`set ${row.masked}`) : color.yellow("missing"),
        ]),
    ),
  );
  console.log("\n* = starter set. Next:");
  console.log("  energy doctor --verify-keys");
  console.log("  energy keys push            (send saved keys to OmniRoute)");
  console.log("  energy plan --task coding --context 128000");
  console.log("  energy init --target all");
}

async function onboardProvider(
  row: KeyRow,
  options: { open: boolean; verify: boolean },
): Promise<"saved" | "skipped" | "stopped"> {
  const provider = row.provider;
  const envVar = row.envVar!;
  console.log("");
  console.log(renderKeyGuide(row));
  console.log("");
  if (options.open && row.keysUrl) {
    openUrl(row.keysUrl);
    console.log("Opened the key page in your default browser (or use the link above).");
  }

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const key = await promptHidden(`Paste ${envVar} (hidden). Enter to skip, q to stop: `);
    if (key.length === 0) {
      console.log("Skipped.");
      return "skipped";
    }
    if (key.toLowerCase() === "q") return "stopped";

    if (!options.verify) {
      saveKey(envVar, key);
      console.log(`${statusLabel("ok")} saved ${envVar} (${maskKey(key)}) to ${envFilePath()}`);
      return "saved";
    }

    const check = await verifyProviderKey(provider, key);
    if (check.status === "ok") {
      saveKey(envVar, key);
      console.log(`${statusLabel("ok")} ${provider.name} accepted the key — saved ${envVar} (${maskKey(key)})`);
      return "saved";
    }
    if (check.status === "invalid") {
      console.log(`${statusLabel("fail")} ${provider.name}: ${check.detail}. Not saved — check the key or try again.`);
      continue;
    }

    console.log(`${statusLabel("warn")} Could not verify (${check.detail}).`);
    const answer = await promptVisible("Save it anyway? [y/N] ");
    if (answer.toLowerCase() === "y" || answer.toLowerCase() === "yes") {
      saveKey(envVar, key);
      console.log(`${statusLabel("ok")} saved ${envVar} (${maskKey(key)}) to ${envFilePath()}`);
      return "saved";
    }
    console.log("Not saved.");
  }
  return "skipped";
}

export async function runOnboard(args: ParsedArgs): Promise<number> {
  const providers = loadCatalog().providers;
  const rows = buildKeyRows(providers);
  const starters = rows.filter((row) => row.starter && row.needsKey);
  const open = flagBool(args, "open");
  const verify = !flagBool(args, "no-verify");
  const dryRun = flagBool(args, "dry-run");

  console.log(intro(rows));

  if (dryRun || !isInteractive()) {
    const missing = starters.filter((row) => !row.keyPresent);
    const toShow = missing.length > 0 ? missing : starters;
    for (const row of toShow) {
      console.log(renderKeyGuide(row));
      console.log("");
    }
    console.log("Non-interactive mode: run `energy onboard` in a terminal, or save keys with:");
    for (const row of toShow) {
      console.log(`  echo "<your-key>" | energy keys set ${row.provider.id}`);
    }
    return 0;
  }

  const pending = starters.filter((row) => !row.keyPresent);
  if (pending.length === 0) {
    console.log("Both starter keys are already set — nothing to do.");
    summary(rows);
    return 0;
  }

  for (const row of pending) {
    const outcome = await onboardProvider(row, { open, verify });
    if (outcome === "stopped") break;
  }

  const refreshed = buildKeyRows(providers);
  summary(refreshed);
  return 0;
}

import { flagBool, flagNumber, flagString, type ParsedArgs } from "../core/args.js";
import { filterModels, flattenCatalog, loadCatalog } from "../core/catalog.js";
import { formatTokens, table } from "../core/format.js";

function limitLabel(model: { limits?: { rpm?: number; rpd?: number; notes?: string } }): string {
  const limits = model.limits;
  if (!limits) return "—";
  const parts: string[] = [];
  if (limits.rpm) parts.push(`${limits.rpm} rpm`);
  if (limits.rpd) parts.push(`${limits.rpd} rpd`);
  if (parts.length === 0 && limits.notes) return limits.notes;
  return parts.join(" · ") || "—";
}

export function runCatalog(args: ParsedArgs): number {
  const catalog = loadCatalog();
  const all = flattenCatalog(catalog);
  const models = filterModels(all, {
    free: flagBool(args, "free"),
    local: flagBool(args, "local"),
    tools: flagBool(args, "tools"),
    vision: flagBool(args, "vision"),
    minContext: flagNumber(args, "min-context"),
    provider: flagString(args, "provider"),
  });

  if (flagBool(args, "json")) {
    console.log(JSON.stringify({ updated_at: catalog.updated_at, models }, null, 2));
    return 0;
  }

  if (models.length === 0) {
    console.log("No models match those filters.");
    return 0;
  }

  const rows = models.map((model) => [
    model.providerName,
    model.upstream,
    model.tier,
    formatTokens(model.context),
    model.tools ? "yes" : "no",
    `${model.coding}/5`,
    `${model.speed}/5`,
    limitLabel(model),
  ]);

  console.log(
    table(["Provider", "Model", "Tier", "Context", "Tools", "Coding", "Speed", "Limits"], rows),
  );
  console.log(
    `\n${models.length}/${all.length} models · catalog updated ${catalog.updated_at} · verify free tiers before relying on them.`,
  );
  return 0;
}

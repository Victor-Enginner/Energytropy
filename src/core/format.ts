const useColor = Boolean(process.stdout.isTTY) && !process.env.NO_COLOR;

function wrap(code: string, value: string): string {
  return useColor ? `\u001b[${code}m${value}\u001b[0m` : value;
}

export const color = {
  bold: (value: string) => wrap("1", value),
  dim: (value: string) => wrap("2", value),
  green: (value: string) => wrap("32", value),
  yellow: (value: string) => wrap("33", value),
  red: (value: string) => wrap("31", value),
  cyan: (value: string) => wrap("36", value),
};

export function formatTokens(tokens: number): string {
  if (tokens >= 1_000_000) return `${(tokens / 1_000_000).toFixed(1)}M`;
  if (tokens >= 1_000) return `${Math.round(tokens / 1_000)}k`;
  return String(tokens);
}

export function formatScore(score: number): string {
  return score.toFixed(2);
}

export function statusLabel(status: "ok" | "warn" | "fail"): string {
  if (status === "ok") return color.green("[ok]");
  if (status === "warn") return color.yellow("[warn]");
  return color.red("[fail]");
}

export function table(headers: string[], rows: string[][]): string {
  const widths = headers.map((header, index) =>
    Math.max(
      header.length,
      ...rows.map((row) => (row[index] ?? "").replace(/\u001b\[[0-9;]*m/g, "").length),
    ),
  );

  const render = (row: string[]) =>
    row
      .map((cell, index) => cell + " ".repeat(Math.max(0, widths[index]! - cell.replace(/\u001b\[[0-9;]*m/g, "").length)))
      .join("  ")
      .trimEnd();

  return [render(headers), render(headers.map((_, index) => "-".repeat(widths[index]!))), ...rows.map(render)].join(
    "\n",
  );
}

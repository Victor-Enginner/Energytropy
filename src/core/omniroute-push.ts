import { spawn, spawnSync } from "node:child_process";

export interface PushTarget {
  providerId: string;
  providerName: string;
  omnirouteId: string;
  envVar: string;
  key: string;
}

export interface PushResult {
  target: PushTarget;
  ok: boolean;
  detail: string;
}

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
  error?: string;
}

export type PushExec = (args: string[], key: string) => Promise<ExecResult>;

/** Arguments for `omniroute providers add`, reading the credential from stdin. */
export function omnirouteAddArgs(omnirouteId: string): string[] {
  return [
    "providers",
    "add",
    omnirouteId,
    "--name",
    `energytropy-${omnirouteId}`,
    "--credential-stdin",
  ];
}

function sanitize(text: string, secret: string): string {
  const masked = secret.length > 0 ? text.split(secret).join("[redacted]") : text;
  return masked.replace(/\s+/g, " ").trim().slice(0, 240);
}

function lastLine(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  return lines[lines.length - 1] ?? "";
}

export function defaultPushExec(args: string[], key: string): Promise<ExecResult> {
  return new Promise((resolve) => {
    const isWindows = process.platform === "win32";
    const notFound = "omniroute command not found (install it with: npm install -g omniroute)";
    // On Windows the global `omniroute` is a .cmd shim, which Node cannot spawn
    // directly; run it through the command interpreter instead.
    const command = isWindows ? (process.env.ComSpec ?? "cmd.exe") : "omniroute";
    if (isWindows) {
      const probe = spawnSync(command, ["/d", "/s", "/c", "where", "omniroute"], {
        stdio: "ignore",
        windowsHide: true,
      });
      if (probe.status !== 0) {
        resolve({ code: 1, stdout: "", stderr: "", error: notFound });
        return;
      }
    }
    const commandArgs = isWindows ? ["/d", "/s", "/c", "omniroute", ...args] : args;
    const child = spawn(command, commandArgs, {
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const done = (result: ExecResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    child.stdout?.on("data", (chunk: Buffer) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr?.on("data", (chunk: Buffer) => {
      stderr += chunk.toString("utf8");
    });
    child.stdin?.on("error", () => {
      // The process may exit before reading stdin; the close/error handler reports it.
    });
    child.on("error", (error: NodeJS.ErrnoException) => {
      done({
        code: 1,
        stdout,
        stderr,
        error: error.code === "ENOENT" ? notFound : error.message,
      });
    });
    child.on("close", (code) => {
      const exitCode = code ?? 1;
      if (
        exitCode !== 0 &&
        isWindows &&
        (/not recognized/i.test(stderr) || /não é reconhecido/i.test(stderr) || exitCode === 9009)
      ) {
        done({ code: exitCode, stdout, stderr, error: notFound });
        return;
      }
      done({ code: exitCode, stdout, stderr });
    });
    child.stdin?.end(`${key}\n`);
  });
}

/**
 * Send saved keys to a local OmniRoute instance using its CLI. Keys travel over
 * stdin (never argv, never printed). Runs sequentially to avoid racing the
 * OmniRoute database.
 */
export async function pushKeysToOmniRoute(
  targets: PushTarget[],
  exec: PushExec = defaultPushExec,
): Promise<PushResult[]> {
  const results: PushResult[] = [];
  for (const target of targets) {
    const result = await exec(omnirouteAddArgs(target.omnirouteId), target.key);
    if (result.error) {
      results.push({
        target,
        ok: false,
        detail: sanitize(result.error, target.key),
      });
      continue;
    }
    if (result.code === 0) {
      results.push({ target, ok: true, detail: "added to OmniRoute" });
      continue;
    }
    const raw = lastLine(result.stderr) || lastLine(result.stdout) || `exit code ${result.code}`;
    results.push({ target, ok: false, detail: sanitize(raw, target.key) });
  }
  return results;
}

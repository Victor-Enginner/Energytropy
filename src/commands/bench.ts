import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";
import { flagBool, flagNumber, flagString, type ParsedArgs } from "../core/args.js";
import { projectRoot } from "../core/catalog.js";
import { formatScore, table } from "../core/format.js";
import { OMNIROUTE_DEFAULT_BASE_URL } from "../integrations/omniroute.js";

const ExpectSchema = z
  .object({
    type: z.enum(["any", "json", "contains", "regex"]).default("any"),
    value: z.string().optional(),
  })
  .strict();

const BenchTaskSchema = z
  .object({
    id: z.string().min(1),
    prompt: z.string().min(1),
    system: z.string().optional(),
    expect: ExpectSchema.optional(),
  })
  .strict();

export type BenchTask = z.infer<typeof BenchTaskSchema>;

export interface BenchResult {
  id: string;
  pass: boolean;
  latency_ms: number;
  status: number;
  finish_reason?: string;
  prompt_tokens?: number;
  completion_tokens?: number;
  total_tokens?: number;
  content: string;
  error?: string;
}

export interface BenchReport {
  generated_at: string;
  base_url: string;
  model: string;
  results: BenchResult[];
  summary: {
    total: number;
    passed: number;
    failed: number;
    pass_rate: number;
    avg_latency_ms: number;
    total_tokens: number;
  };
}

export function parseTasks(text: string): BenchTask[] {
  const tasks: BenchTask[] = [];
  const lines = text.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]!.trim();
    if (!line || line.startsWith("#")) continue;
    try {
      tasks.push(BenchTaskSchema.parse(JSON.parse(line)));
    } catch (error) {
      throw new Error(
        `Invalid task on line ${index + 1}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  if (tasks.length === 0) throw new Error("No tasks found in the JSONL file.");
  return tasks;
}

function contentOf(payload: unknown): string {
  const choices = (payload as { choices?: Array<{ message?: { content?: unknown } }> })?.choices;
  const content = choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => (part && typeof part === "object" && "text" in part ? String(part.text) : ""))
      .join("");
  }
  return "";
}

export function checkExpectation(task: BenchTask, content: string): boolean {
  const expect = task.expect;
  if (!expect || expect.type === "any") return content.trim().length > 0;
  if (expect.type === "json") {
    try {
      JSON.parse(content);
      return true;
    } catch {
      return false;
    }
  }
  if (expect.type === "contains") {
    return Boolean(expect.value) && content.includes(expect.value!);
  }
  if (expect.type === "regex") {
    if (!expect.value) return false;
    try {
      return new RegExp(expect.value).test(content);
    } catch {
      return false;
    }
  }
  return true;
}

async function runTask(
  task: BenchTask,
  baseUrl: string,
  model: string,
  apiKey: string | undefined,
  timeoutMs: number,
  maxTokens: number,
): Promise<BenchResult> {
  const started = Date.now();
  const messages = [
    ...(task.system ? [{ role: "system", content: task.system }] : []),
    { role: "user", content: task.prompt },
  ];
  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const response = await fetch(`${baseUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers,
      body: JSON.stringify({ model, messages, temperature: 0, max_tokens: maxTokens, stream: false }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const latency = Date.now() - started;
    const text = await response.text();
    if (!response.ok) {
      return {
        id: task.id,
        pass: false,
        latency_ms: latency,
        status: response.status,
        content: "",
        error: text.slice(0, 500),
      };
    }
    const payload = JSON.parse(text) as {
      choices?: Array<{ finish_reason?: string }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    const content = contentOf(payload);
    return {
      id: task.id,
      pass: checkExpectation(task, content),
      latency_ms: latency,
      status: response.status,
      finish_reason: payload.choices?.[0]?.finish_reason,
      prompt_tokens: payload.usage?.prompt_tokens,
      completion_tokens: payload.usage?.completion_tokens,
      total_tokens: payload.usage?.total_tokens,
      content,
    };
  } catch (error) {
    return {
      id: task.id,
      pass: false,
      latency_ms: Date.now() - started,
      status: 0,
      content: "",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function runBench(args: ParsedArgs): Promise<number> {
  const baseUrl =
    flagString(args, "base-url") ?? process.env.OMNIROUTE_BASE_URL ?? OMNIROUTE_DEFAULT_BASE_URL;
  const model = flagString(args, "model") ?? "auto/coding:free";
  const tasksPath = resolve(
    flagString(args, "tasks") ?? `${projectRoot()}evals/smoke.jsonl`,
  );
  const timeoutMs = flagNumber(args, "timeout", 60_000)!;
  const maxTokens = flagNumber(args, "max-tokens", 512)!;
  const apiKey = flagString(args, "api-key") ?? process.env.OMNIROUTE_API_KEY;
  const tasks = parseTasks(readFileSync(tasksPath, "utf8"));

  if (flagBool(args, "dry-run")) {
    console.log(
      table(
        ["ID", "Prompt", "Expect"],
        tasks.map((task) => [
          task.id,
          task.prompt.length > 70 ? `${task.prompt.slice(0, 67)}...` : task.prompt,
          task.expect?.type ?? "any",
        ]),
      ),
    );
    console.log(`\n${tasks.length} tasks · ${baseUrl} · ${model} · dry run`);
    return 0;
  }

  const results: BenchResult[] = [];
  for (const task of tasks) {
    process.stderr.write(`running ${task.id}... `);
    const result = await runTask(task, baseUrl, model, apiKey, timeoutMs, maxTokens);
    results.push(result);
    process.stderr.write(result.pass ? "pass\n" : "fail\n");
  }

  const passed = results.filter((result) => result.pass).length;
  const totalTokens = results.reduce((sum, result) => sum + (result.total_tokens ?? 0), 0);
  const report: BenchReport = {
    generated_at: new Date().toISOString(),
    base_url: baseUrl,
    model,
    results,
    summary: {
      total: results.length,
      passed,
      failed: results.length - passed,
      pass_rate: passed / results.length,
      avg_latency_ms: Math.round(
        results.reduce((sum, result) => sum + result.latency_ms, 0) / results.length,
      ),
      total_tokens: totalTokens,
    },
  };

  const out = resolve(flagString(args, "out") ?? "bench-results.json");
  writeFileSync(out, `${JSON.stringify(report, null, 2)}\n`, "utf8");

  if (flagBool(args, "json")) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      table(
        ["ID", "Pass", "Latency", "Tokens", "Status"],
        results.map((result) => [
          result.id,
          result.pass ? "yes" : "no",
          `${result.latency_ms} ms`,
          String(result.total_tokens ?? "—"),
          result.error ? result.error.slice(0, 60) : String(result.status),
        ]),
      ),
    );
    console.log(
      `\n${passed}/${results.length} passed · ${formatScore(report.summary.pass_rate)} pass rate · ` +
        `${report.summary.avg_latency_ms} ms avg · ${totalTokens} tokens · ${out}`,
    );
  }

  return passed === results.length || flagBool(args, "allow-fail") ? 0 : 1;
}

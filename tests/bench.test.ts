import { describe, expect, it } from "vitest";
import { checkExpectation, parseTasks } from "../src/commands/bench";

describe("bench", () => {
  it("parses JSONL tasks and ignores comments", () => {
    const tasks = parseTasks(
      [
        "# comment",
        JSON.stringify({ id: "one", prompt: "hello", expect: { type: "any" } }),
        "",
        JSON.stringify({ id: "two", prompt: "return json", expect: { type: "json" } }),
      ].join("\n"),
    );
    expect(tasks).toHaveLength(2);
    expect(tasks[0]?.id).toBe("one");
    expect(tasks[1]?.expect?.type).toBe("json");
  });

  it("reports the line of an invalid task", () => {
    expect(() => parseTasks(`{"id":"one","prompt":"x"}\nnot json`)).toThrow(/line 2/);
  });

  it("checks json, contains, and regex expectations", () => {
    expect(checkExpectation({ id: "a", prompt: "x", expect: { type: "json" } }, '{"ok":true}')).toBe(
      true,
    );
    expect(
      checkExpectation({ id: "b", prompt: "x", expect: { type: "contains", value: "PASS" } }, "PASS"),
    ).toBe(true);
    expect(
      checkExpectation({ id: "c", prompt: "x", expect: { type: "regex", value: "^ok$" } }, "ok"),
    ).toBe(true);
    expect(
      checkExpectation({ id: "d", prompt: "x", expect: { type: "json" } }, "not json"),
    ).toBe(false);
  });
});

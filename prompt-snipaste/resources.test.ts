import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { PROMPT_PATHS, registerPromptResources } from "./resources.ts";

const LF = String.fromCharCode(10);

function capture(register: (pi: any) => void) {
  const handlers: { event: string; handler: () => unknown }[] = [];
  register({ on: (event: string, handler: () => unknown) => handlers.push({ event, handler }) });
  return handlers;
}

test("prompt-snipaste contributes its bundled templates through resources_discover", () => {
  const handlers = capture(registerPromptResources);

  assert.equal(handlers.length, 1);
  assert.equal(handlers[0].event, "resources_discover");
  const result = handlers[0].handler() as { promptPaths?: string[] };
  assert.deepEqual(result.promptPaths, PROMPT_PATHS);
  for (const path of PROMPT_PATHS) {
    assert.ok(existsSync(path) && statSync(path).isDirectory(), `${path} must be a directory`);
  }
});

test("the bundled prompt directory holds the six readable templates", () => {
  const files = readdirSync(PROMPT_PATHS[0]).filter((name) => name.endsWith(".md")).sort();

  assert.deepEqual(files, [
    "ask-questions.md",
    "delegate-exploration.md",
    "diagnose-report.md",
    "orchestrator-mode.md",
    "session-kickoff.md",
    "verify-not-assume.md",
  ]);
  for (const file of files) {
    const lines = readFileSync(join(PROMPT_PATHS[0], file), "utf8").split(LF);
    assert.equal(lines[0], "---", `${file} must keep its front matter`);
    assert.ok(lines.some((entry) => entry.startsWith("name: ")), `${file} must name the template`);
    assert.ok(lines.slice(1).includes("---"), `${file} must close its front matter`);
  }
});

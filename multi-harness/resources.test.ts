import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { SKILL_PATHS, registerSkillResources } from "./resources.ts";

const LF = String.fromCharCode(10);

function capture(register: (pi: any) => void) {
  const handlers: { event: string; handler: () => unknown }[] = [];
  register({ on: (event: string, handler: () => unknown) => handlers.push({ event, handler }) });
  return handlers;
}

test("multi-harness contributes the worktree-studio skill through resources_discover", () => {
  const handlers = capture(registerSkillResources);

  assert.equal(handlers.length, 1);
  assert.equal(handlers[0].event, "resources_discover");
  const result = handlers[0].handler() as { skillPaths?: string[] };
  assert.deepEqual(result.skillPaths, SKILL_PATHS);

  const skillFile = join(SKILL_PATHS[0], "worktree-studio", "SKILL.md");
  assert.ok(existsSync(skillFile), `${skillFile} must exist`);
  const lines = readFileSync(skillFile, "utf8").split(LF);
  assert.equal(lines[0], "---");
  assert.ok(lines.includes("name: worktree-studio"));
});

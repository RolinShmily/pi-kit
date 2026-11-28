import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { SKILL_PATHS } from "../multi-harness/resources.ts";
import { SKILL_PATHS as SUBAGENT_SKILL_PATHS, registerSkillResources } from "./resources.ts";

test("subagent advertises the same skill as multi-harness so either runtime works alone", () => {
  assert.deepEqual(SUBAGENT_SKILL_PATHS, SKILL_PATHS);
  assert.ok(existsSync(join(SUBAGENT_SKILL_PATHS[0], "worktree-studio", "SKILL.md")));
});

test("subagent contributes the skill through resources_discover", () => {
  const handlers: { event: string; handler: () => unknown }[] = [];
  registerSkillResources({ on: (event, handler) => handlers.push({ event, handler }) } as any);

  assert.equal(handlers.length, 1);
  assert.equal(handlers[0].event, "resources_discover");
  assert.deepEqual((handlers[0].handler() as { skillPaths?: string[] }).skillPaths, SKILL_PATHS);
});

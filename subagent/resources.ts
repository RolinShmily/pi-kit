/**
 * Skill resources for subagent.
 *
 * `worktree-studio` ships with multi-harness, but either delegation runtime can drive
 * it. Advertising the same directory here keeps an extension-only allowlist working:
 * enabling `subagent` alone still provides `/skill:worktree-studio`. Pi de-duplicates
 * identical paths, so loading both extensions yields one skill.
 */
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { SKILL_PATHS } from "../multi-harness/resources.ts";

export { SKILL_PATHS };

export function registerSkillResources(pi: Pick<ExtensionAPI, "on">): void {
  pi.on("resources_discover", () => ({ skillPaths: SKILL_PATHS }));
}

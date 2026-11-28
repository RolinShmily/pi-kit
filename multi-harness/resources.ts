/**
 * Skill resources bundled with multi-harness.
 *
 * `worktree-studio` ships in this directory and is contributed through
 * `resources_discover`, so it loads with this extension and disappears when the
 * extension is filtered out. `subagent` contributes the same path because either
 * delegation runtime can drive the skill; Pi de-duplicates identical paths.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const extensionDir = dirname(fileURLToPath(import.meta.url));

export const SKILL_PATHS = [join(extensionDir, "skills")];

export function registerSkillResources(pi: Pick<ExtensionAPI, "on">): void {
  pi.on("resources_discover", () => ({ skillPaths: SKILL_PATHS }));
}

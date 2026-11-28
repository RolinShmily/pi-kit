/**
 * Prompt resources bundled with prompt-snipaste.
 *
 * The six kit templates are contributed through `resources_discover`, so they load
 * exactly when this extension loads. Filtering the extension entry off removes the
 * templates with it; there is no separate manifest prompt root to keep in sync.
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const extensionDir = dirname(fileURLToPath(import.meta.url));

export const PROMPT_PATHS = [join(extensionDir, "prompts")];

export function registerPromptResources(pi: Pick<ExtensionAPI, "on">): void {
	pi.on("resources_discover", () => ({ promptPaths: PROMPT_PATHS }));
}

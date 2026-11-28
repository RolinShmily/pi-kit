/**
 * Provider registration for image-generate.
 *
 * Pi ships no DashScope provider, so the image catalog is declared here and
 * registered through `pi.registerProvider`. `models` is intentionally limited to
 * the image models: another entry (tui-asr) registers the same provider for its
 * credential without listing models, and Pi merges re-registrations.
 *
 * `openrouter` must NOT be registered at all: `pi.registerProvider()` with a `models`
 * list replaces that provider's entire built-in catalog (chat included). Pi already
 * ships the OpenRouter image models natively under the same provider + credential.
 */

import type { ExtensionAPI, ProviderConfig, ProviderModelConfig } from "@earendil-works/pi-coding-agent";
import { DASHSCOPE_IMAGE_MODELS, DASHSCOPE_IMAGE_URL } from "./models.ts";
import { generateDashscopeImages } from "./handlers/dashscope.ts";

export const DASHSCOPE_PROVIDER_ID = "dashscope";
export const DASHSCOPE_PROVIDER_NAME = "Aliyun DashScope (阿里百炼)";

type ImageModelConfig = Extract<ProviderModelConfig, { type: "image" }>;

const models: ImageModelConfig[] = DASHSCOPE_IMAGE_MODELS.map((model) => ({
  type: "image",
  id: model.id,
  name: model.name,
  api: "dashscope-images",
  // Per-model base URL: no provider-level baseUrl, which would rewrite every model.
  baseUrl: DASHSCOPE_IMAGE_URL,
  input: ["text", "image"],
  output: ["image"],
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
}));

export const dashscopeImageProvider: ProviderConfig = {
  name: DASHSCOPE_PROVIDER_NAME,
  models,
  images: {
    "dashscope-images": {
      generateImages: generateDashscopeImages as any,
    },
  },
};

export function registerDashscopeImageProvider(pi: ExtensionAPI): void {
  pi.registerProvider(DASHSCOPE_PROVIDER_ID, dashscopeImageProvider);
}

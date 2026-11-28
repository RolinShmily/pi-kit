import {
  DASHSCOPE_IMAGE_URL,
  DASHSCOPE_IMAGE_MODELS,
  resolveImageModel,
  toImageModelDefinition,
} from "./models.ts";
import { generateDashscopeImage } from "./handlers/dashscope.ts";
import { generateOpenrouterImage, fetchOpenrouterCatalog } from "./handlers/openrouter.ts";
import type { GenerateImageContext, GeneratedImageOutput, ImageModelDefinition } from "./types.ts";

/** Minimal shape of a Pi registry image model. */
export type RegistryImageModel = { id: string; name?: string; provider: string };

/**
 * Build the catalog shown by the model selector.
 *
 * Sources, in priority order: the provider registry (`ctx.modelRegistry.getModelsOfType("image")`,
 * which already covers both OpenRouter's built-in catalog and this entry's DashScope registration),
 * followed by the live OpenRouter catalog for models newer than the bundled snapshot.
 */
export async function fetchAllAvailableImageModels(
  registryModels: readonly RegistryImageModel[] = [],
  signal?: AbortSignal,
): Promise<ImageModelDefinition[]> {
  const map = new Map<string, ImageModelDefinition>();
  const add = (model: ImageModelDefinition) => {
    const key = model.id.toLowerCase();
    if (!map.has(key)) map.set(key, model);
  };

  for (const model of DASHSCOPE_IMAGE_MODELS) add(model);
  for (const model of registryModels) add(toImageModelDefinition(model));
  for (const model of await fetchOpenrouterCatalog(signal)) add(model);

  return Array.from(map.values());
}

export async function generateImage(
  ctx: GenerateImageContext,
  options: {
    apiKey: string;
    provider?: string;
    baseUrl?: string;
    signal?: AbortSignal;
    cwd?: string;
  },
): Promise<GeneratedImageOutput> {
  const model = resolveImageModel(ctx.model);
  const provider = options.provider ?? (model.startsWith("qwen-image") ? "dashscope" : "openrouter");

  if (provider === "dashscope") {
    return generateDashscopeImage(
      { prompt: ctx.prompt, model, aspectRatio: ctx.aspectRatio, image: ctx.image },
      { apiKey: options.apiKey, baseUrl: options.baseUrl || DASHSCOPE_IMAGE_URL, cwd: options.cwd, signal: options.signal },
    );
  }

  return generateOpenrouterImage(
    { ...ctx, model },
    { apiKey: options.apiKey, signal: options.signal, cwd: options.cwd },
  );
}

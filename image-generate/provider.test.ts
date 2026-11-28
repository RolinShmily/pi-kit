import assert from "node:assert/strict";
import test from "node:test";
import type { ProviderConfig } from "@earendil-works/pi-coding-agent";
import { DASHSCOPE_IMAGE_URL } from "./models.ts";
import { DASHSCOPE_PROVIDER_ID, DASHSCOPE_PROVIDER_NAME, registerDashscopeImageProvider } from "./provider.ts";

function register(): Map<string, ProviderConfig> {
  const registered = new Map<string, ProviderConfig>();
  registerDashscopeImageProvider({ registerProvider: (id, config) => registered.set(id, config) } as any);
  return registered;
}

test("image-generate registers only DashScope image models", () => {
  const registered = register();

  // OpenRouter's catalog belongs to Pi; registering it would replace the built-in one.
  assert.deepEqual([...registered.keys()], [DASHSCOPE_PROVIDER_ID]);
  const config = registered.get(DASHSCOPE_PROVIDER_ID)!;
  assert.equal(config.name, DASHSCOPE_PROVIDER_NAME);
  assert.ok(config.images?.["dashscope-images"]?.generateImages, "the dashscope-images api must be implemented");

  const models = config.models ?? [];
  assert.ok(models.length > 0, "at least one DashScope image model must be registered");
  for (const model of models) {
    assert.equal(model.type, "image");
    assert.equal(model.api, "dashscope-images");
    assert.equal((model as { baseUrl?: string }).baseUrl, DASHSCOPE_IMAGE_URL);
  }
});

test("the DashScope image registration carries no provider-level base URL or chat models", () => {
  const config = register().get(DASHSCOPE_PROVIDER_ID)!;

  assert.equal(config.baseUrl, undefined, "a provider-level base URL would rewrite every model's URL");
  assert.equal(
    (config.models ?? []).some((model) => (model.type ?? "chat") === "chat"),
    false,
    "image-generate must not register chat models",
  );
});

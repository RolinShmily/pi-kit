import assert from "node:assert/strict";
import test from "node:test";
import type { ProviderConfig } from "@earendil-works/pi-coding-agent";
import { DASHSCOPE_PROVIDER_ID, DASHSCOPE_PROVIDER_NAME, registerDashscopeAsrProvider } from "./provider.ts";

function register(): Map<string, ProviderConfig> {
  const registered = new Map<string, ProviderConfig>();
  registerDashscopeAsrProvider({ registerProvider: (id, config) => registered.set(id, config) } as any);
  return registered;
}

test("tui-asr registers a model-less DashScope provider so /login dashscope works", () => {
  const registered = register();

  assert.deepEqual([...registered.keys()], [DASHSCOPE_PROVIDER_ID]);
  const config = registered.get(DASHSCOPE_PROVIDER_ID);
  assert.ok(config, "dashscope must be registered for /login dashscope");
  assert.equal(config.name, DASHSCOPE_PROVIDER_NAME);
});

test("the ASR registration never replaces another entry's DashScope models or base URL", () => {
  const config = register().get(DASHSCOPE_PROVIDER_ID)!;

  // Pi merges re-registrations and only replaces the model list when `models` is set.
  assert.equal(config.models, undefined, "omitting models keeps image-generate's DashScope models");
  assert.equal(config.baseUrl, undefined, "a provider-level base URL would override per-model image URLs");
  assert.equal(config.api, undefined, "each DashScope model carries its own api");
});

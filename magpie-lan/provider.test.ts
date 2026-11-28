import assert from "node:assert/strict";
import test from "node:test";
import {
  BASE_URL_ENV,
  PROVIDER_ID,
  createMagpieProvider,
  magpieGatewayAuth,
  refreshMagpieModels,
  resetMagpieModels,
  resolveGatewayUrl,
} from "./provider.ts";

/** Stub Pi AI pieces: these tests run without installed packages. */
function stubProvider() {
  const created: any[] = [];
  const provider = createMagpieProvider({
    createProvider: (options: any) => {
      created.push(options);
      return {
        id: options.id,
        name: options.name,
        auth: options.auth,
        streamSimple: () => "stub-stream",
      };
    },
    chatApis: {
      "openai-completions": {},
      "openai-responses": {},
      "anthropic-messages": {},
      "google-generative-ai": {},
    },
  });
  return { provider, created };
}

const { provider: magpieLanProvider, created: createdProviderOptions } = stubProvider();

const ENV_NAMES = [
  "MAGPIE_LAN_GATEWAY_KEY",
  "MAGPIE_GATEWAY_KEY",
  "MAGPIE_LAN_API_KEY",
  "MAGPIE_API_KEY",
  "MAGPIE_LAN_BASE_URL",
  "MAGPIE_BASE_URL",
] as const;

const DEFAULT_BASE_URL = "http://127.0.0.1:3425/v1";

function clearGatewayEnv(): void {
  for (const name of ENV_NAMES) delete process.env[name];
}

async function withEnv<T>(
  values: Partial<Record<(typeof ENV_NAMES)[number], string>>,
  run: () => T | Promise<T>,
): Promise<T> {
  const saved = new Map<string, string | undefined>();
  for (const name of ENV_NAMES) saved.set(name, process.env[name]);
  try {
    clearGatewayEnv();
    for (const [name, value] of Object.entries(values)) process.env[name] = value;
    return await run();
  } finally {
    for (const [name, value] of saved) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
}

const gatewayAuth = () => magpieGatewayAuth;

function authInput(credential?: unknown) {
  return {
    ctx: { env: async () => undefined, fileExists: async () => false },
    credential,
    signal: new AbortController().signal,
  } as any;
}

function loginInteraction(answers: string[]) {
  const prompts: any[] = [];
  const interaction = {
    signal: new AbortController().signal,
    notify: () => {},
    prompt: async (prompt: any) => {
      prompts.push(prompt);
      const answer = answers.shift();
      if (answer === undefined) throw new Error("Unexpected extra login prompt");
      return answer;
    },
  };
  return { prompts, interaction };
}

interface DiscoveryOverrides {
  allowNetwork?: boolean;
  stored?: { checkedAt: number; models: any[] };
  credential?: any;
  baseUrl?: string;
}

function discoveryContext(overrides: DiscoveryOverrides = {}) {
  const persisted: any[] = [];
  const context = {
    allowNetwork: true,
    signal: new AbortController().signal,
    publish: async (publication: any) => {
      if (publication.persist) persisted.push(publication.persist);
      if (publication.update) publication.update();
      return true;
    },
    ...overrides,
  } as any;
  return { context, persisted };
}

function mockFetch(responder: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  const original = globalThis.fetch;
  const calls: { url: string; headers: Record<string, string> }[] = [];
  globalThis.fetch = (async (url: any, init?: any) => {
    calls.push({ url: String(url), headers: (init?.headers as Record<string, string>) ?? {} });
    return responder(String(url), init);
  }) as typeof fetch;
  return { calls, restore: () => { globalThis.fetch = original; } };
}

function catalogResponse(entries: unknown[]): Response {
  return new Response(JSON.stringify({ data: entries }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

test("assembles a native provider with auth, discovery, and per-protocol dispatch", () => {
  assert.equal(createdProviderOptions.length, 1, "the provider is created exactly once");
  const options = createdProviderOptions[0];
  assert.equal(options.id, PROVIDER_ID);
  assert.equal(options.name, "magpie-lan");
  assert.deepEqual(options.models, [], "the catalog starts empty and comes from discovery");
  assert.deepEqual(
    Object.keys(options.api).sort(),
    ["anthropic-messages", "google-generative-ai", "openai-completions", "openai-responses"],
    "every protocol Magpie can route must have a stream implementation",
  );
  assert.ok(options.classifiers["typesafe-system-one"], "System One classifier support must stay registered");
  assert.equal(typeof options.auth.apiKey.login, "function", "/login must reach the key+address flow");

  assert.deepEqual(magpieLanProvider.getAllModels(), []);
  assert.equal(typeof magpieLanProvider.refreshModels, "function", "gateway discovery must be registered");
  assert.equal((magpieLanProvider as any).streamSimple(), "stub-stream");
});

test("a loopback gateway resolves without any key", async () => {
  clearGatewayEnv();
  resetMagpieModels();

  const resolved = await gatewayAuth().resolve(authInput());
  assert.equal(resolved?.auth.apiKey, "magpie", "loopback accepts any token, so Pi must look configured");
  assert.equal(resolveGatewayUrl(), DEFAULT_BASE_URL);
});

test("a gateway beyond loopback stays unconfigured without a key", async () => {
  await withEnv({ MAGPIE_LAN_BASE_URL: "http://192.168.1.20:3425" }, async () => {
    assert.equal(await gatewayAuth().resolve(authInput()), undefined);
    assert.equal(resolveGatewayUrl(), "http://192.168.1.20:3425");
  });
});

test("login asks for the gateway address first, then the key, and stores both", async () => {
  await withEnv({}, async () => {
    const { prompts, interaction } = loginInteraction([
      "http://192.168.1.20:3425/v1/",
      "shared-gateway-secret",
    ]);

    const credential: any = await gatewayAuth().login!(interaction);

    assert.deepEqual(prompts.map((prompt) => prompt.type), ["text", "secret"]);
    assert.match(prompts[0].message, /base URL/i);
    assert.equal(prompts[0].placeholder, DEFAULT_BASE_URL, "the current address is offered as the default");
    assert.match(prompts[1].message, /gateway key/i);
    assert.equal(
      credential.env[BASE_URL_ENV],
      "http://192.168.1.20:3425/v1",
      "a trailing slash must be normalized away",
    );
    assert.equal(credential.key, "shared-gateway-secret");
    assert.equal(resolveGatewayUrl({ credential }), "http://192.168.1.20:3425/v1");

    const resolved = await gatewayAuth().resolve(authInput(credential));
    assert.equal(resolved?.auth.apiKey, "shared-gateway-secret");
    assert.equal(resolved?.auth.baseUrl, undefined, "auth.baseUrl would flatten per-protocol model URLs");
  });
});

test("a loopback login may leave the key empty and gets the local token", async () => {
  await withEnv({}, async () => {
    const { prompts, interaction } = loginInteraction(["", ""]);
    const credential: any = await gatewayAuth().login!(interaction);

    assert.equal(prompts[1].placeholder, "magpie");
    assert.equal(credential.key, "magpie");
    assert.equal(credential.env[BASE_URL_ENV], DEFAULT_BASE_URL);
    assert.equal((await gatewayAuth().resolve(authInput(credential)))?.auth.apiKey, "magpie");
  });
});

test("an invalid gateway address fails the login instead of falling back to loopback", async () => {
  await withEnv({}, async () => {
    const { interaction } = loginInteraction(["ftp://magpie.local", "secret"]);
    await assert.rejects(() => gatewayAuth().login!(interaction), /Invalid Magpie gateway URL/);
  });
});

test("discovery follows the address stored by login and maps each protocol's base URL", async () => {
  await withEnv({}, async () => {
    resetMagpieModels();
    const mock = mockFetch(() => catalogResponse([
      { id: "claude-x", display_name: "Claude X", native_endpoints: ["/v1/messages"] },
      { id: "gpt-x", display_name: "GPT X", native_endpoints: ["/v1/responses"] },
      { id: "gemini-x", display_name: "Gemini X", native_endpoints: ["/v1beta"] },
      { id: "jev-1", display_name: "Decision", kind: "decision" },
      { id: "image-x", type: "image" },
    ]));
    const credential = { type: "api_key", key: "stored-key", env: { [BASE_URL_ENV]: "http://10.0.0.5:3425" } };
    const { context, persisted } = discoveryContext({ credential });

    try {
      await refreshMagpieModels(context);
    } finally {
      mock.restore();
    }

    assert.deepEqual(mock.calls.map((call) => call.url), ["http://10.0.0.5:3425/v1/models"]);
    assert.equal(mock.calls[0].headers.Authorization, "Bearer stored-key");
    assert.equal(mock.calls[0].headers["X-Magpie-Deciders"], "1");

    const models = magpieLanProvider.getAllModels() as any[];
    assert.deepEqual(models.map((model) => model.id).sort(), ["claude-x", "gemini-x", "gpt-x", "jev-1"]);
    const byId = new Map(models.map((model) => [model.id, model]));
    assert.equal(byId.get("claude-x")!.baseUrl, "http://10.0.0.5:3425");
    assert.equal(byId.get("gpt-x")!.baseUrl, "http://10.0.0.5:3425/v1");
    assert.equal(byId.get("gemini-x")!.baseUrl, "http://10.0.0.5:3425/v1beta");
    assert.equal(byId.get("jev-1")!.type, "classifier");
    assert.equal(byId.get("jev-1")!.baseUrl, "http://10.0.0.5:3425/v1");
    for (const model of models) assert.equal(model.provider, PROVIDER_ID);

    assert.deepEqual((magpieLanProvider.getModels() as any[]).map((model) => model.id).sort(), ["claude-x", "gemini-x", "gpt-x"]);
    assert.equal(persisted.length, 1, "a successful fetch persists the snapshot");
    assert.equal(persisted[0].models.length, 4);
    assert.equal(persisted[0].models[0].provider, PROVIDER_ID);
  });
});

test("a stored snapshot for the current gateway is restored before any network call", async () => {
  await withEnv({}, async () => {
    resetMagpieModels();
    const stored = {
      checkedAt: Date.now(),
      models: [
        {
          id: "cached-chat",
          name: "Cached",
          provider: "magpie",
          type: "chat",
          api: "openai-completions",
          baseUrl: "http://127.0.0.1:3425/v1",
          contextWindow: 128000,
          maxTokens: 8192,
          input: ["text"],
          reasoning: false,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        },
      ],
    };
    const { context, persisted } = discoveryContext({ allowNetwork: false, stored });

    await refreshMagpieModels(context);

    const models = magpieLanProvider.getModels() as any[];
    assert.equal(models.length, 1);
    assert.equal(models[0].provider, PROVIDER_ID, "legacy magpie snapshots migrate to magpie-lan");
    assert.equal(persisted.length, 0, "an offline refresh must not rewrite the snapshot");
  });
});

test("a stored snapshot from another gateway is dropped instead of sending requests there", async () => {
  await withEnv({}, async () => {
    resetMagpieModels();
    const stored = {
      checkedAt: Date.now(),
      models: [
        {
          id: "old-host",
          name: "Old Host",
          provider: PROVIDER_ID,
          type: "chat",
          api: "openai-completions",
          baseUrl: "http://192.168.1.99:3425/v1",
          contextWindow: 128000,
          maxTokens: 8192,
          input: ["text"],
          reasoning: false,
          cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
        },
      ],
    };
    const { context } = discoveryContext({ allowNetwork: false, stored });

    await refreshMagpieModels(context);

    assert.deepEqual(magpieLanProvider.getAllModels(), []);
  });
});

test("an offline local gateway stays quiet instead of erroring on every startup", async () => {
  await withEnv({}, async () => {
    resetMagpieModels();
    const mock = mockFetch(() => {
      throw new TypeError("fetch failed");
    });
    const { context } = discoveryContext();

    try {
      await refreshMagpieModels(context);
    } finally {
      mock.restore();
    }

    assert.deepEqual(magpieLanProvider.getAllModels(), []);
  });
});

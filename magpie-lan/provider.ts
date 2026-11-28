/**
 * magpie-lan — a Magpie gateway (local or LAN) as a native Pi provider.
 *
 * Registered as a complete `Provider` rather than a legacy `ProviderConfig` so
 * `/login magpie-lan` can ask for the gateway address and the gateway key in one
 * flow. Native provider auth is the only supported hook for extra login fields:
 * the legacy API-key login is a fixed single secret prompt in Pi.
 *
 * The catalog is discovered from the gateway's `/v1/models` endpoint. Each
 * discovered model carries its own base URL because Magpie routes chat over four
 * different protocols:
 *   - Anthropic Messages   -> gatewayUrl        (SDK appends /v1/messages)
 *   - OpenAI Responses     -> gatewayUrl/v1
 *   - OpenAI Chat          -> gatewayUrl/v1
 *   - Google Generative AI -> gatewayUrl/v1beta
 *   - TypeSafe System One  -> gatewayUrl/v1     (POST /v1/systemone)
 * Credential auth never returns a base URL: Pi applies `auth.baseUrl` to the whole
 * model list, which would flatten those protocol-specific URLs.
 */

import type {
  Api,
  ApiKeyAuth,
  ClassifierApi,
  ClassifierModel,
  Credential,
  Model,
  Provider,
  RefreshModelsContext,
} from "@earendil-works/pi-ai";

export const PROVIDER_ID = "magpie-lan";

/** Stored with the credential so `/login` remembers the address it was entered with. */
export const BASE_URL_ENV = "MAGPIE_LAN_BASE_URL";
const FALLBACK_BASE_URL_ENV = "MAGPIE_BASE_URL";
const DEFAULT_BASE_URL = "http://127.0.0.1:3425/v1";

// Authenticate with a Magpie gateway key via /login magpie-lan (stored in Pi's
// auth.json) or MAGPIE_LAN_GATEWAY_KEY / MAGPIE_GATEWAY_KEY. This is not an upstream provider API key.
//
// A gateway on loopback needs no key: magpie listens on 127.0.0.1 and accepts any
// token there ("Loopback remains permissive: any token works"), and writes the
// literal token "magpie" into an agent's config itself (gateway.Token in
// internal/gateway/gateway.go). Pi, however, hides a provider whose auth cannot
// resolve, so a keyless local gateway must still resolve to that token:
// https://github.com/yetone/magpie/blob/main/docs/integrating.md
// https://github.com/yetone/magpie/blob/main/docs/reference.md
const LOCAL_GATEWAY_TOKEN = "magpie";

const GATEWAY_KEY_ENVS = [
  "MAGPIE_LAN_GATEWAY_KEY",
  "MAGPIE_GATEWAY_KEY",
  "MAGPIE_LAN_API_KEY",
  "MAGPIE_API_KEY",
] as const;

const DEFAULT_CONTEXT_WINDOW = 128_000;
const DEFAULT_MAX_TOKENS = 8_192;

const THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh", "max"] as const;
const NON_CHAT_TYPES = new Set(["image", "video", "audio", "embedding", "rerank"]);

// Follow Magpie's own Pi adapter and gateway's ThinksOnlyWhenAsked /
// AdaptiveThinking predicates, not a blanket assumption about Messages models:
// internal/agent/agents.go and internal/gateway/anthropic.go (dee5c9d).
const CLAUDE_MODEL = /(?:^|[/.:-])claude-/i;
const CLAUDE_VERSION = /(?:^|[^a-z0-9])(?:claude-)?(?:opus|sonnet|haiku|fable|mythos)-(\d{1,2})(?:[-.](\d{1,2}))?(?:[^0-9]|$)|claude-(\d+)(?:[-.](\d))?-(?:opus|sonnet|haiku)/i;
const GEMINI_MODEL = /(?:^|\/)(?:gemini|gemma)[-.]/i;
const DECISION_MODEL = /(?:^|\/)(?:jev(?:-|$)|decision-model)/i;

// ============================ Gateway address ============================

/**
 * Trim a configured gateway URL and reject anything that is not HTTP(S).
 * A trailing slash is dropped so `${baseUrl}/v1/models` stays well-formed.
 */
function normalizeGatewayUrl(raw: string | undefined): string | undefined {
  const trimmed = raw?.trim();
  if (!trimmed) return undefined;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return undefined;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
  return trimmed.replace(/\/+$/, "");
}

/** Login input must fail loudly instead of silently falling back to loopback. */
function parseGatewayUrl(raw: string): string {
  const normalized = normalizeGatewayUrl(raw);
  if (!normalized) {
    throw new Error(`Invalid Magpie gateway URL: "${raw}". Expected an http:// or https:// URL.`);
  }
  return normalized;
}

function envGatewayUrl(): string | undefined {
  return normalizeGatewayUrl(process.env[BASE_URL_ENV]) ?? normalizeGatewayUrl(process.env[FALLBACK_BASE_URL_ENV]);
}

/** Address stored by `/login magpie-lan`, kept alongside the gateway key. */
function credentialGatewayUrl(credential: Credential | undefined): string | undefined {
  if (credential?.type !== "api_key") return undefined;
  const stored = credential.env?.[BASE_URL_ENV];
  return typeof stored === "string" ? normalizeGatewayUrl(stored) : undefined;
}

export interface GatewayUrlContext {
  credential?: Credential;
  /** Composed provider base URL, which includes a models.json override. */
  baseUrl?: string;
}

/**
 * Effective gateway address, most specific first:
 *   1. the address entered with `/login magpie-lan`
 *   2. `MAGPIE_LAN_BASE_URL` / `MAGPIE_BASE_URL`
 *   3. a `models.json` base URL for this provider
 *   4. the loopback default
 *
 * A stored login wins over environment variables because it is the most recent
 * explicit choice, matching Pi's rule that a stored credential beats environment
 * configuration.
 */
export function resolveGatewayUrl(context: GatewayUrlContext = {}): string {
  return credentialGatewayUrl(context.credential)
    ?? envGatewayUrl()
    ?? normalizeGatewayUrl(context.baseUrl)
    ?? DEFAULT_BASE_URL;
}

function isLoopbackHostname(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  return host === "127.0.0.1" || host === "localhost" || host === "::1" || host.endsWith(".localhost");
}

function isLoopbackGateway(baseUrl: string): boolean {
  try {
    return isLoopbackHostname(new URL(baseUrl).hostname);
  } catch {
    return false;
  }
}

// Only a gateway on this machine lets any token in. A shared gateway (LAN
// sharing, MAGPIE_ADDR on an interface, another computer) needs a real gateway
// key, so this fallback must not apply there.
function localGatewayToken(baseUrl: string): string | undefined {
  return isLoopbackGateway(baseUrl) ? LOCAL_GATEWAY_TOKEN : undefined;
}

function resolveGatewayKey(baseUrl: string): string | undefined {
  for (const name of GATEWAY_KEY_ENVS) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }
  return localGatewayToken(baseUrl);
}

// ============================ Auth ============================

export const magpieGatewayAuth: ApiKeyAuth = {
  name: "Magpie gateway",

  /**
   * Ask for the gateway address, then the gateway key. The address is stored in
   * the credential's `env` map instead of auth.baseUrl (see the file header).
   */
  async login(interaction) {
    const fallback = resolveGatewayUrl();
    const entered = await interaction.prompt({
      type: "text",
      message: "Magpie gateway base URL",
      placeholder: fallback,
    });
    const baseUrl = parseGatewayUrl(entered.trim() || fallback);
    const suggestedToken = localGatewayToken(baseUrl);
    const enteredKey = await interaction.prompt({
      type: "secret",
      message: suggestedToken
        ? "Magpie gateway key (loopback accepts any token, press Enter for the local one)"
        : "Magpie gateway key",
      ...(suggestedToken ? { placeholder: suggestedToken } : {}),
    });
    const key = enteredKey.trim() || suggestedToken;
    if (!key) {
      throw new Error("A Magpie gateway beyond loopback needs a gateway key.");
    }
    return { type: "api_key", key, env: { [BASE_URL_ENV]: baseUrl } };
  },

  async check({ credential }) {
    if (credential?.key) return { type: "api_key", source: "stored gateway key" };
    if (resolveGatewayKey(resolveGatewayUrl({ credential }))) return { type: "api_key", source: "environment" };
    return undefined;
  },

  async resolve({ credential }) {
    const key = credential?.key?.trim() || resolveGatewayKey(resolveGatewayUrl({ credential }));
    if (!key) return undefined;
    return {
      auth: { apiKey: key },
      ...(credential?.env ? { env: credential.env } : {}),
      source: credential?.key ? "stored gateway key" : "environment",
    };
  },
};

// ============================ Discovery ============================

export type MagpieModel = Model<Api> | ClassifierModel<ClassifierApi>;

/** Live catalog; Pi persists a snapshot through `context.publish({ persist })`. */
let dynamicModels: MagpieModel[] = [];

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function positiveInteger(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : undefined;
}

function reasoningLevels(entry: Record<string, unknown>): string[] {
  const flat = entry.reasoning_levels;
  const levels = Array.isArray(flat) && flat.every((level) => typeof level === "string")
    ? flat
    : Array.isArray(entry.supported_reasoning_levels) ? entry.supported_reasoning_levels : [];
  return levels.flatMap((level) => {
    const effort = isRecord(level) ? level.effort : level;
    return typeof effort === "string" && effort.trim() ? [effort.trim().toLowerCase()] : [];
  });
}

function thinkingLevelMap(levels: string[], claudeOff: boolean): Model<Api>["thinkingLevelMap"] {
  // An absent/unknown effort list is not an exhaustive list of unsupported levels
  // (e.g. budget-based thinking). Let Pi's native adapter supply its defaults.
  if (!levels.some((level) => level === "none" || THINKING_LEVELS.some((known) => known !== "off" && known === level))) {
    return undefined;
  }
  const mapping: NonNullable<Model<Api>["thinkingLevelMap"]> = Object.fromEntries(THINKING_LEVELS.map((level) => [
    level,
    level === "off" ? (levels.includes("none") ? "none" : null) : levels.includes(level) ? level : null,
  ]));
  // Claude can take thinking.type=disabled even when none is not an effort.
  // Other Messages models (e.g. always-thinking GLM) must not inherit this.
  if (claudeOff && mapping.off === null) delete mapping.off;
  return mapping;
}

function toClassifierModel(entry: Record<string, unknown> & { id: string }, gatewayUrl: string): ClassifierModel<ClassifierApi> {
  return {
    type: "classifier",
    id: entry.id,
    name: typeof entry.display_name === "string" && entry.display_name.trim() ? entry.display_name : entry.id,
    provider: PROVIDER_ID,
    api: "typesafe-system-one",
    // TypeSafe System One transport appends /systemone to baseUrl.
    // Magpie serves POST /v1/systemone, so baseUrl is `${gatewayUrl}/v1`.
    baseUrl: `${gatewayUrl}/v1`,
    contextWindow: positiveInteger(entry.context_window)
      ?? positiveInteger(entry.context_length)
      ?? positiveInteger(entry.max_input_tokens)
      ?? 64_000,
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  };
}

function isDecisionModel(entry: Record<string, unknown>, endpoints: string[]): boolean {
  if (entry.kind === "decision" || entry.type === "classifier") return true;
  if (endpoints.some((ep) => ep.includes("/v1/systemone"))) return true;
  if (typeof entry.id === "string" && (DECISION_MODEL.test(entry.id) || entry.id.startsWith("group/jev"))) return true;
  return false;
}

function toChatModel(entry: Record<string, unknown> & { id: string }, gatewayUrl: string): Model<Api> {
  // Follow Magpie's /v1/models metadata, not model-name/vendor heuristics:
  // https://github.com/yetone/magpie/blob/main/docs/integrating.md
  // Protocol precedence: Responses, then Messages, then native Google Gemini, then Chat fallback.
  const endpoints = Array.isArray(entry.native_endpoints)
    ? entry.native_endpoints.filter((ep): ep is string => typeof ep === "string")
    : [];

  const isGemini = endpoints.some((ep) => ep.includes("/v1beta") || ep.includes("generateContent")) ||
    ((typeof entry.owned_by === "string" && ["google", "google-vertex", "gemini"].includes(entry.owned_by.toLowerCase())) ||
      GEMINI_MODEL.test(entry.id)) && !endpoints.includes("/v1/responses") && !endpoints.includes("/v1/messages");

  const api: Api = endpoints.includes("/v1/responses") ? "openai-responses"
    : endpoints.includes("/v1/messages") ? "anthropic-messages"
    : isGemini ? "google-generative-ai"
    : "openai-completions";

  const version = api === "anthropic-messages" ? CLAUDE_VERSION.exec(entry.id) : null;
  const claudeOff = api === "anthropic-messages" && (CLAUDE_MODEL.test(entry.id) || version !== null);
  const major = Number(version?.[3] ?? version?.[1] ?? 0);
  const minor = Number(version?.[4] ?? version?.[2] ?? 0);
  const adaptive = major > 4 || (major === 4 && minor >= 6);
  const levels = reasoningLevels(entry);
  const reasoning = typeof entry.reasoning === "boolean" ? entry.reasoning : levels.length > 0;
  const effortMap = reasoning ? thinkingLevelMap(levels, claudeOff) : undefined;
  const modalities = isRecord(entry.modalities) ? entry.modalities.input : undefined;
  const input: Model<Api>["input"] = Array.isArray(modalities)
    ? [...new Set(modalities.filter((value): value is "text" | "image" => value === "text" || value === "image"))]
    : [];
  const contextWindow = positiveInteger(entry.context_window)
    ?? positiveInteger(entry.context_length)
    ?? positiveInteger(entry.max_input_tokens)
    ?? DEFAULT_CONTEXT_WINDOW;

  // Base URL selection:
  // - Anthropic: gatewayUrl (Anthropic SDK appends /v1/messages)
  // - Gemini: `${gatewayUrl}/v1beta` (Google GenAI SDK appends /models/{model}:streamGenerateContent)
  // - OpenAI: `${gatewayUrl}/v1` (OpenAI SDK appends /responses or /chat/completions)
  const baseUrl = api === "anthropic-messages" ? gatewayUrl
    : api === "google-generative-ai" ? `${gatewayUrl}/v1beta`
    : `${gatewayUrl}/v1`;

  return {
    type: "chat",
    id: entry.id,
    name: typeof entry.display_name === "string" && entry.display_name.trim() ? entry.display_name : entry.id,
    provider: PROVIDER_ID,
    api,
    baseUrl,
    reasoning,
    ...(effortMap ? { thinkingLevelMap: effortMap } : {}),
    // Only recognized Claude versions use Magpie's adaptive policy. Effort
    // names alone do not prove support; opaque aliases need modelOverrides.
    ...(adaptive ? { compat: { forceAdaptiveThinking: true } } : {}),
    input: input.length > 0 ? input : ["text"],
    contextWindow,
    maxTokens: Math.min(positiveInteger(entry.max_output_tokens) ?? DEFAULT_MAX_TOKENS, contextWindow),
    // Magpie does not publish prices here. Zero means unknown, not free;
    // modelOverrides in models.json can provide verified prices and capabilities.
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
  };
}

/** Gateway URL without a trailing slash or `/v1`, used to build endpoint roots. */
function gatewayRoot(context: GatewayUrlContext): string {
  return resolveGatewayUrl(context).replace(/\/+$/, "").replace(/\/v1$/, "");
}

/**
 * Keep only cached models that belong to the current gateway. Rebuilding from IDs
 * would silently turn native Messages/Responses/Gemini/System One models back into
 * Chat and discard capabilities, while keeping models from another host would send
 * the next request, and the gateway key, to that other host.
 */
function restoreCachedModels(stored: RefreshModelsContext["stored"], gatewayRootUrl: string): MagpieModel[] {
  return (stored?.models ?? [])
    .filter((model) => model.provider === PROVIDER_ID || model.provider === "magpie")
    .filter((model) => {
      const type = model.type ?? "chat";
      if (type === "classifier") {
        return model.api === "typesafe-system-one" && model.baseUrl.replace(/\/+$/, "") === `${gatewayRootUrl}/v1`;
      }
      if (type === "chat") {
        const expectedUrl = model.api === "anthropic-messages" ? gatewayRootUrl
          : model.api === "google-generative-ai" ? `${gatewayRootUrl}/v1beta`
          : model.api === "openai-responses" || model.api === "openai-completions" ? `${gatewayRootUrl}/v1` : undefined;
        return Boolean(expectedUrl && model.baseUrl.replace(/\/+$/, "") === expectedUrl);
      }
      return false;
    })
    .map((model) => ({ ...model, provider: PROVIDER_ID }) as MagpieModel);
}

/**
 * Restore the stored snapshot, then (when network access is allowed) replace it
 * with a fresh `/v1/models` fetch. Publication is generation-checked by Pi, so a
 * stale refresh cannot overwrite a newer catalog.
 */
export async function refreshMagpieModels(context: RefreshModelsContext): Promise<void> {
  const gatewayUrl = gatewayRoot({ credential: context.credential, baseUrl: context.baseUrl });
  const cached = restoreCachedModels(context.stored, gatewayUrl);
  await context.publish({
    update: () => {
      dynamicModels = cached;
    },
  });
  if (!context.allowNetwork || context.signal.aborted) return;

  const storedKey = context.credential?.type === "api_key" ? context.credential.key?.trim() : undefined;
  const key = storedKey || resolveGatewayKey(gatewayUrl);
  if (!key) return;
  // A local gateway on its own token may simply not be running: magpie being off
  // is the normal state for anyone who keeps this provider registered, and it must
  // not turn every startup into "Availability refresh" error noise.
  const localOnly = !storedKey && key === LOCAL_GATEWAY_TOKEN;

  // Magpie accepts a gateway key in Bearer, x-api-key, or ?key=; avoid URL/log leakage.
  // Send X-Magpie-Deciders to include System One decision models, and X-Magpie-Prices for prices.
  let catalog: unknown;
  try {
    const response = await fetch(`${gatewayUrl}/v1/models`, {
      headers: {
        Authorization: `Bearer ${key}`,
        "X-Magpie-Deciders": "1",
        "X-Magpie-Prices": "1",
      },
      signal: context.signal,
    });
    if (!response.ok) {
      if (cached.length > 0) return;
      throw new Error(`Magpie LAN model discovery failed (HTTP ${response.status})`);
    }
    catalog = await response.json();
  } catch (error) {
    if (context.signal.aborted || cached.length > 0 || localOnly) return;
    throw error;
  }
  if (!isRecord(catalog) || !Array.isArray(catalog.data)) {
    if (cached.length > 0) return;
    throw new Error("Magpie LAN model discovery returned an invalid /v1/models response");
  }

  const discovered = new Map<string, MagpieModel>();
  for (const entry of catalog.data) {
    if (!isRecord(entry) || typeof entry.id !== "string" || !entry.id.trim()) continue;
    if ((typeof entry.type === "string" && NON_CHAT_TYPES.has(entry.type)) || discovered.has(entry.id)) continue;
    const endpoints = Array.isArray(entry.native_endpoints)
      ? entry.native_endpoints.filter((ep): ep is string => typeof ep === "string")
      : [];
    if (isDecisionModel(entry, endpoints)) {
      discovered.set(entry.id, toClassifierModel({ ...entry, id: entry.id }, gatewayUrl));
    } else {
      discovered.set(entry.id, toChatModel({ ...entry, id: entry.id }, gatewayUrl));
    }
  }
  if (context.signal.aborted) return;
  const models = [...discovered.values()];
  await context.publish({
    persist: { checkedAt: Date.now(), models },
    update: () => {
      dynamicModels = models;
    },
  });
}

// ============================ Provider ============================

async function loadTypesafeSystemOneClassifier() {
  // Use the host's public provider collection so Pi can map the module in both
  // npm and bundled installations. No machine-specific fallback path is needed.
  const { builtinProviders } = await import("@earendil-works/pi-ai/providers/all");
  const provider = builtinProviders().find((candidate) => candidate.id === "typesafe");
  if (!provider?.classify) {
    throw new Error("This Pi version does not provide the TypeSafe System One classifier");
  }
  return { classify: provider.classify };
}

function getMagpieChatModels(): Model<Api>[] {
  return dynamicModels.filter((model): model is Model<Api> => (model.type ?? "chat") === "chat");
}

function getMagpieAllModels(): MagpieModel[] {
  return dynamicModels;
}

/**
 * Pi AI pieces injected by `native.ts`. Kept as a parameter so this module, and
 * its tests, need no runtime dependency on `@earendil-works/pi-ai`, which Pi
 * provides as a peer at runtime.
 */
export interface MagpieProviderRuntime {
  /** `createProvider` from `@earendil-works/pi-ai`. */
  createProvider(options: any): any;
  /** `model.api` -> stream implementation, so mixed-protocol models dispatch correctly. */
  chatApis: {
    "openai-completions": unknown;
    "openai-responses": unknown;
    "anthropic-messages": unknown;
    "google-generative-ai": unknown;
  };
}

export function createMagpieProvider(runtime: MagpieProviderRuntime): Provider {
  const base = runtime.createProvider({
    id: PROVIDER_ID,
    name: PROVIDER_ID,
    auth: { apiKey: magpieGatewayAuth },
    models: [],
    api: runtime.chatApis,
    classifiers: {
      "typesafe-system-one": {
        classify: async (model: unknown, context: unknown, options?: unknown) => {
          const impl = await loadTypesafeSystemOneClassifier();
          return impl.classify(model as any, context as any, options as any);
        },
      },
    },
  });
  return {
    ...base,
    // The catalog is restored from the persisted snapshot first, so it is available
    // before the first refresh completes and survives an offline gateway.
    getModels: getMagpieChatModels,
    getAllModels: getMagpieAllModels,
    refreshModels: refreshMagpieModels,
  } as Provider;
}

/** Test seam: drop the in-memory catalog between fixtures. */
export function resetMagpieModels(): void {
  dynamicModels = [];
}

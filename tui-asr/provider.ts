/**
 * DashScope provider registration for tui-asr.
 *
 * Pi ships no DashScope provider, and streaming ASR is not one of Pi's model types:
 * dictation talks to DashScope's WebSocket API directly and only needs a credential.
 * A model-less registration keeps `/login dashscope` (and the stored api key in
 * Pi's auth.json) available without claiming any models.
 *
 * `models` is deliberately omitted: Pi merges re-registrations and replaces the
 * model list only when `models` is present, so another entry (image-generate)
 * can register its DashScope image models without this entry overwriting them.
 */

import type { ExtensionAPI, ProviderConfig } from "@earendil-works/pi-coding-agent";

export const DASHSCOPE_PROVIDER_ID = "dashscope";
export const DASHSCOPE_PROVIDER_NAME = "Aliyun DashScope (阿里百炼)";

/** Auth-only registration: name and credential handling, no models, no base URL. */
export const dashscopeAsrProvider: ProviderConfig = {
  name: DASHSCOPE_PROVIDER_NAME,
};

export function registerDashscopeAsrProvider(pi: ExtensionAPI): void {
  pi.registerProvider(DASHSCOPE_PROVIDER_ID, dashscopeAsrProvider);
}

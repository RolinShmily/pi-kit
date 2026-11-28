/**
 * Native provider wiring for magpie-lan.
 *
 * This is the only module in the extension with runtime imports from
 * `@earendil-works/pi-ai`; Pi provides that package as a peer. Provider logic,
 * auth and discovery live in `provider.ts`, which stays dependency-free so its
 * tests can run without installed packages.
 */

import { createProvider } from "@earendil-works/pi-ai";
import {
  anthropicMessagesApi,
  googleGenerativeAIApi,
  openAICompletionsApi,
  openAIResponsesApi,
} from "@earendil-works/pi-ai/compat";
import { createMagpieProvider } from "./provider.ts";

export const magpieLanProvider = createMagpieProvider({
  createProvider,
  chatApis: {
    "openai-completions": openAICompletionsApi(),
    "openai-responses": openAIResponsesApi(),
    "anthropic-messages": anthropicMessagesApi(),
    "google-generative-ai": googleGenerativeAIApi(),
  },
});

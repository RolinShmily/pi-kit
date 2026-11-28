/**
 * magpie-lan — registers a Magpie gateway as a native Pi provider.
 *
 * Native (`Provider`) registration is required for the login flow: `/login
 * magpie-lan` asks for the gateway address and the gateway key, then stores both
 * in one credential. See `provider.ts` for the address precedence.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { magpieLanProvider } from "./native.ts";

export { magpieLanProvider } from "./native.ts";
export {
  BASE_URL_ENV,
  PROVIDER_ID,
  createMagpieProvider,
  magpieGatewayAuth,
  refreshMagpieModels,
  resetMagpieModels,
  resolveGatewayUrl,
  type MagpieModel,
  type MagpieProviderRuntime,
} from "./provider.ts";

export default function magpieLan(pi: ExtensionAPI): void {
  pi.registerProvider(magpieLanProvider);
}

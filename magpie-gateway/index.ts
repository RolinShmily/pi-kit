/**
 * magpie-gateway — registers a Magpie gateway as a native Pi provider.
 *
 * Native (`Provider`) registration is required for the login flow: `/login
 * magpie-gateway` asks for the gateway address and the gateway key, then stores
 * both in one credential. See `provider.ts` for the address precedence and for
 * the rule that the address is a bare gateway root.
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { magpieGatewayProvider } from "./native.ts";
import { PROVIDER_ID, gatewayAddressProblem, gatewayConfigProblem } from "./provider.ts";

export { magpieGatewayProvider } from "./native.ts";
export {
  GATEWAY_KEY_ENV,
  GATEWAY_URL_ENV,
  PROVIDER_ID,
  createMagpieGatewayProvider,
  gatewayAddressProblem,
  gatewayConfigProblem,
  magpieGatewayAuth,
  refreshMagpieModels,
  resetMagpieModels,
  resolveGatewayUrl,
  type MagpieModel,
  type MagpieGatewayProviderRuntime,
} from "./provider.ts";

export default function magpieGateway(pi: ExtensionAPI): void {
  pi.registerProvider(magpieGatewayProvider);

  // Two failures would otherwise be invisible: an address that already carries a
  // protocol version is wrong with or without a key, and a gateway beyond loopback
  // needs its own key while Pi hides a provider whose auth cannot resolve. Both
  // would only show up as an empty model list.
  pi.on("session_start", async (_event, ctx) => {
    const warning = gatewayAddressProblem()
      ?? (await ctx.modelRegistry.getProviderAuth(PROVIDER_ID) ? undefined : gatewayConfigProblem());
    if (warning) ctx.ui.notify(warning, "warning");
  });
}

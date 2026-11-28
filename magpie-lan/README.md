# magpie-lan

Registers a [Magpie](https://github.com/yetone/magpie) gateway as the `magpie-lan` provider through Pi's native model registry. The gateway can run on this machine or be shared over the LAN.

## Install

```sh
pi install npm:@rol1n/pi-kit
```

Included and loaded by default in `@rol1n/pi-kit`. See [resource selection](../README.md#resource-selection) to disable this entry or load only selected extensions.

## Login

Run `/login magpie-lan`. The flow asks for the gateway address first, then the gateway key, and stores both in one credential:

```
Magpie gateway base URL  http://127.0.0.1:3425/v1   ← current address, Enter keeps it
Magpie gateway key       ****                        ← loopback: Enter uses the local token
```

Pi writes the result to `auth.json` as an `api_key` credential whose `env` map carries `MAGPIE_LAN_BASE_URL`. This entry uses a native `Provider` because Pi's legacy provider config only supports a single API-key prompt; the address field needs native auth.

A gateway on this machine needs no key at all: magpie accepts any token on loopback and writes the literal token `magpie` itself, so the provider resolves that token and is usable before any `/login`. A gateway beyond loopback needs a real gateway key, and Magpie must itself listen on that interface (`MAGPIE_ADDR`, sharing enabled).

## Gateway address precedence

| Priority | Source |
|---|---|
| 1 | the address stored by `/login magpie-lan` (`MAGPIE_LAN_BASE_URL` in the credential) |
| 2 | `MAGPIE_LAN_BASE_URL`, then `MAGPIE_BASE_URL` |
| 3 | a `models.json` `baseUrl` for `providers["magpie-lan"]` |
| 4 | `http://127.0.0.1:3425/v1` |

A stored login outranks environment variables because it is the most recent explicit choice, mirroring Pi's rule that a stored credential beats environment configuration. Run `/login magpie-lan` again to change the address.

Gateway keys resolve in this order: stored credential, `MAGPIE_LAN_GATEWAY_KEY`, `MAGPIE_GATEWAY_KEY`, `MAGPIE_LAN_API_KEY`, `MAGPIE_API_KEY`, then the loopback token.

Do not set a `models.json` `baseUrl` for this provider when it serves mixed protocols: Pi applies a provider-level base URL to every model, which collapses the per-protocol endpoints below into one. Use `/login` or the environment variables instead.

## Model discovery

No model list is hardcoded. On startup the provider calls `GET {baseUrl}/v1/models` (with `X-Magpie-Deciders` and `X-Magpie-Prices`), publishes the snapshot to Pi's model store, and restores it on the next start so an offline gateway still shows models. A stored snapshot whose base URLs do not match the current gateway is discarded, so a gateway key is never sent to a previously configured host.

Discovered entries follow the gateway's own metadata rather than model-name heuristics:

| Gateway entry | Registered as | Model base URL |
|---|---|---|
| `/v1/messages` in `native_endpoints` | `anthropic-messages` chat model | gateway root |
| `/v1/responses` in `native_endpoints` | `openai-responses` chat model | `{root}/v1` |
| `/v1beta` or `generateContent` | `google-generative-ai` chat model | `{root}/v1beta` |
| `kind: decision`, `/v1/systemone`, or `jev*` | `typesafe-system-one` classifier model | `{root}/v1` |
| Anything else | `openai-completions` chat model | `{root}/v1` |

Chat models stream through Pi's own API implementations, dispatched by `model.api`; classifier models use the host Pi's TypeSafe System One implementation (`@earendil-works/pi-ai/providers/all`), and a Pi build without it reports a clear error instead of silently dropping the models.

## Credentials

The gateway key is not an upstream provider key: it authenticates against Magpie, which holds the real provider credentials. Store it with `/login magpie-lan` when Pi is running interactively, or export one of the `MAGPIE_*` variables above.

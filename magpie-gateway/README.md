# magpie-gateway

Registers a [Magpie](https://github.com/yetone/magpie) gateway as the `magpie-gateway` provider through Pi's native model registry. The gateway can run on this machine, be shared over the LAN, or be reached through a MagicDNS name.

## Install

```sh
pi install npm:@rol1n/pi-kit
```

Included and loaded by default in `@rol1n/pi-kit`. See [resource selection](../README.md#resource-selection) to disable this entry or load only selected extensions.

## Login

Run `/login magpie-gateway`. The flow asks for the gateway address first, then the gateway key, and stores both in one credential:

```
Magpie gateway address   http://127.0.0.1:3425      ← current address, Enter keeps it
Magpie gateway key       ****                        ← loopback: Enter uses the local token
```

Pi writes the result to `auth.json` as an `api_key` credential whose `env` map carries `MAGPIE_GATEWAY_URL`. This entry uses a native `Provider` because Pi's legacy provider config only supports a single API-key prompt; the address field needs native auth.

A gateway on this machine needs no key at all: magpie accepts any token on loopback and writes the literal token `magpie` itself, so the provider resolves that token and is usable before any `/login`. A gateway beyond loopback needs a real gateway key, and Magpie must itself listen on that interface (`MAGPIE_ADDR`, sharing enabled).

## The address is a gateway root

This provider is the gateway, not a chat endpoint, so the address is the bare root: every endpoint appends its own version segment (`{root}/v1/models`, `{root}/v1/chat/completions`, `{root}/v1beta/…`, `{root}/v1/messages`). A trailing slash is tolerated; a `/v1` or `/v1beta` suffix is not, because it would double the segment (`{root}/v1/v1/models`). It is reported at login, at startup, and during discovery — never silently rewritten.

Host names are allowed exactly like literal addresses: a LAN or MagicDNS name is passed to Pi's HTTP stack unchanged, and this extension never resolves it itself. Two things then matter, and both are about the address rather than the host name:

- **A name is not loopback.** Only `127.0.0.1`, `localhost`, and `::1` get the keyless local token; a tailnet or LAN name — even one that resolves to this very machine — needs Magpie's own gateway key, because the gateway sees a non-loopback source address. Without a key Pi hides the provider, so the startup warning names the missing key instead of leaving an empty model list.
- **The name must resolve for this process.** MagicDNS lives on Tailscale's resolver, which is not necessarily the first `/etc/resolv.conf` nameserver, so clients that read `resolv.conf` directly can fail while `getent hosts <name>` succeeds. When the address is a host name and no key is set, the warning prints the exact `getent hosts` check to run.

## Gateway address precedence

| Priority | Source |
|---|---|
| 1 | the address stored by `/login magpie-gateway` (`MAGPIE_GATEWAY_URL` in the credential) |
| 2 | `MAGPIE_GATEWAY_URL` |
| 3 | a `models.json` `baseUrl` for `providers["magpie-gateway"]` |
| 4 | `http://127.0.0.1:3425` |

A stored login outranks the environment variable because it is the most recent explicit choice, mirroring Pi's rule that a stored credential beats environment configuration. Run `/login magpie-gateway` again to change the address.

A gateway key comes from the stored credential, then `MAGPIE_GATEWAY_KEY`, then the loopback token.

Do not set a `models.json` `baseUrl` for this provider when it serves mixed protocols: Pi applies a provider-level base URL to every model, which collapses the per-protocol endpoints below into one. Use `/login` or `MAGPIE_GATEWAY_URL` instead.

## Model discovery

No model list is hardcoded. On startup the provider calls `GET {root}/v1/models` (with `X-Magpie-Deciders` and `X-Magpie-Prices`), publishes the snapshot to Pi's model store, and restores it on the next start so an offline gateway still shows models. A stored snapshot whose base URLs do not match the current gateway is discarded, so a gateway key is never sent to a previously configured host. A non-loopback address with no key at all fails with the address named, rather than publishing an empty catalog.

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

The gateway key is not an upstream provider key: it authenticates against Magpie, which holds the real provider credentials. Store it with `/login magpie-gateway` when Pi is running interactively, or export `MAGPIE_GATEWAY_KEY`.

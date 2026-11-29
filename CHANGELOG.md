# Changelog

All notable changes to the `@rol1n/pi-kit` package will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.1] - 2026-11-29

### Changed
- `magpie-lan` is renamed to `magpie-gateway` (`magpie-gateway/index.ts`), because the entry is a gateway client rather than a LAN-only provider. The provider id, `/login` command, credential key, and `models.json` provider key all become `magpie-gateway`, so an existing credential no longer applies: run `/login magpie-gateway` once and point your `packages` setting at the new entry. The old provider id and the legacy `magpie` provider snapshots are no longer read.
- `magpie-gateway`: the gateway address is the bare root, with no protocol version. The default is `http://127.0.0.1:3425`; `/login`, `MAGPIE_GATEWAY_URL`, and a `models.json` base URL all take that shape, and every endpoint appends its own version (`/v1/models`, `/v1/chat/completions`, `/v1beta/…`, `/v1/messages`).
- Environment variables are now `MAGPIE_GATEWAY_URL` and `MAGPIE_GATEWAY_KEY`. `MAGPIE_LAN_BASE_URL`, `MAGPIE_BASE_URL`, `MAGPIE_LAN_GATEWAY_KEY`, `MAGPIE_LAN_API_KEY`, and `MAGPIE_API_KEY` are no longer read; the stored credential uses `MAGPIE_GATEWAY_URL` in its `env` map.

### Fixed
- `magpie-gateway`: a `/v1` or `/v1beta` suffix in the address is reported instead of silently stripped, at login, at startup, and during discovery, since a doubled version segment can only end in a 404.
- `magpie-gateway`: a non-loopback gateway address without a key no longer fails silently. The login prompt and startup warning say that a LAN, tailnet, or reverse-proxy address needs Magpie's own gateway key (the literal `magpie` token only works on loopback), and when the address is a host name they print the `getent hosts` check, because MagicDNS resolves through Tailscale's resolver rather than the first `/etc/resolv.conf` nameserver. Discovery with such an address now reports that gap instead of publishing an empty catalog.

## [0.3.0] - 2026-11-28

### Added
- `magpie-lan` extension (`magpie-lan/index.ts`), split out of `custom-providers`: it registers the Magpie gateway provider and its `/v1/models` discovery, including System One classifier models.
- `/login magpie-lan` now asks for the gateway address as well as the gateway key, and stores both in one credential. A LAN or remote gateway no longer requires environment variables.

### Changed
- Layout: extensions stay flat at the package root, and bundled resources now load with the extension that ships them. The six prompt templates moved from `prompts/` to `prompt-snipaste/prompts/`, and the `worktree-studio` skill moved from `skills/` to `multi-harness/skills/`.
- Prompt templates and skills are no longer manifest resources: `prompt-snipaste` contributes its templates, and `multi-harness` plus `subagent` contribute the same skill path through Pi's `resources_discover`. `pi.prompts` and `pi.skills` are now empty, so an extension allowlist also loads exactly the templates and skill of the entries it lists, and `prompts` / `skills` settings filters no longer affect bundled resources. **Filter settings must be updated**: entries that named `prompts/diagnose-report.md` or `skills/worktree-studio/SKILL.md` can drop those keys, because the resources follow the extension.
- `screenshot` was renamed to `windows-screenshot` (`windows-screenshot/index.ts`) to state that it only does something on Windows or WSL. The `/screenshot` command is unchanged.
- Documentation: `README.md` / `README_zh.md` are now a short landing page (what it is / what you need / how to use) with one allowlist example. Filter syntax, denylist examples, resource pairings, entry paths, and environment variables live in `docs/`; per-extension behavior stays in each `<name>/README.md`.
- `magpie-lan` is registered as a native `Provider` instead of a legacy provider config: chat models stream through Pi's own API implementations dispatched by `model.api`, models are read from the provider's own catalog, and auth carries the gateway address. Effective address order: stored `/login` address, `MAGPIE_LAN_BASE_URL`/`MAGPIE_BASE_URL`, `models.json` base URL, loopback default.
- `magpie-lan` never returns a base URL from credential auth: Pi would apply it to every model and flatten Magpie's per-protocol endpoints (Anthropic root, Gemini `/v1beta`, OpenAI `/v1`, System One `/v1`).
- DashScope provider registration now belongs to the entries that use it. `image-generate` registers the `dashscope` provider with its image models and the `dashscope-images` API; `tui-asr` registers the same provider id without models or a base URL, so `/login dashscope` still resolves for dictation. Pi merges the two registrations, so loading either entry alone works and neither overwrites the other's models.
- `tui-asr` now carries its own ASR models and DashScope WebSocket handler under `tui-asr/asr/`; `image-generate` carries the DashScope/OpenRouter image handlers under `image-generate/handlers/`.
- `npm run check` now also guards the bundled resource roots, requires a `README.md` per extension, and fails if `extensions/`, `prompts/`, or `skills/` reappear as parallel top-level resource roots.
- Root READMEs describe provider registration as per-entry instead of the shared `custom-providers` module.
- Added `docs/` (architecture, development, design, reference), `CONTRIBUTING.md`, and `AGENTS.md` maintenance hooks; `docs` is included in the published files.


### Removed
- `custom-providers` extension entry. It no longer exists in `pi.extensions` or `files`; update filter settings that reference `custom-providers/index.ts`.
- `bigmodel` provider and the DashScope chat models (`qwen3.8-max`, `qwen3.8-flash`). The kit ships no chat model list now; use `models.json` for those models.
- The empty `custom-providers/classifier` module.

## [0.2.5] - 2026-11-17

### Fixed
- `custom-providers` / `magpie-lan`: a gateway on this machine no longer asks for an API key. Magpie's gateway listens on loopback and accepts any token there (`gateway.Token` is the literal `magpie`, which magpie itself writes into an agent's config), but Pi hides a provider whose auth cannot resolve, so the provider now falls back to that local token instead of requiring `MAGPIE_*_GATEWAY_KEY` or `/login magpie-lan`. Model discovery also runs over loopback without a key. A gateway beyond loopback (`MAGPIE_LAN_BASE_URL` on the LAN, sharing on) still needs a real gateway key; a stored `/login` credential still takes precedence over the local token.

## [0.2.4] - 2026-11-10

### Changed
- Renamed `magpie` provider to `magpie-lan` in `custom-providers`.
- Updated model refresh mechanism to only pull models over the network when an API key is provided (via environment variables or `/login magpie-lan`), preventing continuous refresh failures and API key prompts in the model selector.

## [0.2.3] - 2026-11-10

### Removed
- Removed the `shuaiapi` provider from `custom-providers`.

## [0.2.2] - 2026-11-09

### Changed
- Releases are now driven only by `v*` tag pushes: the tag publishes to npm and `CHANGELOG.md` for that version becomes the GitHub Release body.

## [0.2.1] - 2026-11-09

### Removed
- The `frontend-tech-preset` prompt template (`prompts/frontend-tech-preset.md`); the `prompts/` directory now ships 6 templates and the README command lists match.

## [0.2.0] - 2026-11-03

### Added
- Native extension update changelog support for Pi 1.5.0 (`CHANGELOG.md`).
- Terminal `blocked` status reporting in `ask-u-questions` so supported terminals (via OSC 7501) display that Pi is waiting for user input during single-choice and multi-choice prompts.

### Changed
- Validated compatibility with Pi 1.5.0 and `@earendil-works/pi-schema` parameter validation across all tools.

## [0.1.3] - 2026-11-03

### Added
- Unified package bundle with selectable extensions, independent prompt templates, and skills (`worktree-studio`).
- Safe compaction and source provenance recall in `memory-log`.
- Custom providers (`magpie`, `shuaiapi`, `bigmodel`, `dashscope`).
- Multi-harness and subagent split terminal pane execution.
- Prompt-snipaste, screenshot, ASR speech-to-text, and Windows mouse wheel fix.

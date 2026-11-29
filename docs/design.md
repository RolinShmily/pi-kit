# Design

## Why extensions are flat at the package root

Every feature is a flat directory (`tui-asr/`, `magpie-gateway/`, …) declared explicitly in `pi.extensions`. This keeps each feature's entry, README, tests, and provider registration in one place, and matches how Pi resolves explicit manifest paths.

A single `extensions/` wrapper directory was tried and rejected: it centralizes discovery but separates an extension's bundled prompt templates and skills from the extension a user is configuring, which makes "what comes with this feature" harder to answer. Pi accepts both layouts; ownership clarity won.

Rejected alternatives:

- One `extensions/` directory — better root tidiness, worse resource ownership.
- Auto-discovery without a manifest — cannot be validated in CI and silently changes what ships.
- Separate npm packages per extension — duplicate peer handling, version churn, and multiple installs for one logical choice.

## Why bundled resources load with their extension

Prompt templates and skills are contributed through Pi's `resources_discover` event instead of manifest resource roots (`pi.prompts`, `pi.skills`). That makes them an extension feature rather than a parallel resource tree:

- An extension allowlist is self-contained: listing `prompt-snipaste/index.ts` yields its six templates, and listing `multi-harness/index.ts` or `subagent/index.ts` yields the `worktree-studio` skill.
- A denylist stays consistent: removing `prompt-snipaste` removes its templates, and removing both delegation entries removes the skill.
- `worktree-studio` is advertised from both delegation entries because either runtime can drive it. Pi de-duplicates identical contributed paths, so loading both still yields one skill.

The tradeoff is granularity: `prompts` and `skills` settings filters only narrow manifest roots, so a single bundled template cannot be disabled without disabling its extension. That is intentional here — the six templates are the selector's own library, and the skill is the delegation runtime's own workflow.

Rejected alternatives:

- Manifest resource roots with per-type filters — the original layout; it forced users to mirror extension choices in `prompts` and `skills`, which is exactly the dependency bookkeeping this design removes.
- Co-locating each template with the extension that needs it — four of six templates are generic, and three resources are shared by two delegation extensions.
- Embedding resource text in TypeScript and writing temporary files at startup — loses Markdown editing and adds runtime file I/O.

## Why providers are owned per entry

`custom-providers` used to register every provider in one shared module. It was removed because a single module forces every provider into one filter path: users could not keep Magpie's gateway while dropping DashScope, and loading any two features re-registered the union.

Provider registration now belongs to the entry that uses it, and relies on Pi's merge-on-re-register contract (defined fields overwrite; the model list is replaced only when `models` is present):

- `image-generate` registers `dashscope` with the image model and the `dashscope-images` implementation.
- `tui-asr` registers the same provider id with a name only, so `/login dashscope` resolves for dictation without claiming models or a base URL.
- `magpie-gateway` registers its own provider.

Shipping no chat model catalog is intentional: the kit stays provider-neutral for chat, and `models.json` remains the supported place for user-owned chat catalogs.

## Why `magpie-gateway` is a native provider

Pi's legacy `ProviderConfig` supports only a single API-key login prompt. Letting `/login magpie-gateway` ask for the gateway address requires native auth (`createProvider` + `Provider.auth.apiKey.login`), which can prompt twice and return one credential.

Two constraints shaped the implementation:

- **Auth never returns `baseUrl`.** Pi applies `auth.baseUrl` to every model of the provider, which would flatten Magpie's four protocol endpoints (Anthropic root, OpenAI `/v1`, Gemini `/v1beta`, System One `/v1`). The address itself is always the bare gateway root; a version segment there is reported instead of being rewritten, since each endpoint appends its own.. The address is stored in the credential's `env` map (`MAGPIE_GATEWAY_URL`) and used only for discovery; each discovered model carries its own absolute base URL.
- **Address precedence is credential → environment → `models.json` → loopback.** A stored login is the most recent explicit choice, mirroring Pi's rule that stored credentials beat environment configuration. `models.json` `baseUrl` is not recommended for this provider for the same flattening reason.

Cached snapshots are validated against the current gateway before reuse, so a changed gateway never sends the new key to the old host.

## Zero-install tests

CI runs `npm run check` and `npm test` without `npm install`. That forces two rules:

- Testable modules use type-only imports of host packages, which Node erases.
- Runtime host imports live in a thin module (`magpie-gateway/native.ts`) that tests never import; tests inject the host pieces instead.

The benefit is a fast, offline, dependency-free test run. The cost is that host-integration wiring (manifest loading, provider registration, login prompts) is verified with an SDK smoke run rather than inside `npm test`.

## Tests are colocated

Bundled resource wiring is tested separately from the host: `<extension>/resources.test.ts` calls the factory with a stub `pi.on`, asserts the returned paths, and checks the Markdown front matter still exists.


Tests live beside their sources (`image-generate/provider.test.ts`) instead of a top-level `tests/` tree. The package ships whole extension directories, and the `files` exclusions (`!**/*.{test,spec}.*`) already keep tests out of the tarball; a parallel tree would duplicate the module layout and require its own path maintenance.

## Explicit manifest with a check script

`package.json` is hand-maintained and `scripts/check-package.mjs` validates it. The script never rewrites the manifest; it fails the build when directories, `pi.extensions`, `files`, or bundled resource roots disagree. This keeps the published package inspectable and prevents a new directory from silently shipping or silently missing.

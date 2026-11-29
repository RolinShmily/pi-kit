# Architecture

## Package shape

`@rol1n/pi-kit` is one npm package that Pi loads as a set of resources declared in `package.json`:

| Resource | Location | How Pi loads it |
| --- | --- | --- |
| Extensions | `<name>/index.ts` (flat, package root) | `pi.extensions` (explicit list of 15) |
| Prompt templates | `prompt-snipaste/prompts/*.md` | `prompt-snipaste` returns `promptPaths` from `resources_discover` |
| Skills | `multi-harness/skills/<name>/SKILL.md` | `multi-harness` and `subagent` return `skillPaths` from `resources_discover` |
| Themes | none | `pi.themes: []` |

`pi.prompts` and `pi.skills` stay empty on purpose. Prompt templates and skills follow the extension that ships them: white-listing `prompt-snipaste/index.ts` is enough to get its six templates, and white-listing either delegation entry is enough to get the `worktree-studio` skill. Pi de-duplicates identical contributed paths, so loading both delegation entries still yields one skill.

Settings filters narrow this manifest; they never expose resources the manifest does not declare. `scripts/check-package.mjs` asserts:

- `pi.extensions` matches every root directory containing `index.ts`, exactly once;
- each extension directory has a `README.md` and appears in the `files` allowlist;
- retired parallel resource roots (`extensions/`, `prompts/`, `skills/`) do not exist;
- the bundled prompt and skill roots exist and match the manifest.

## Extension model

Each extension is a self-contained flat directory with one `index.ts` default export. There is no shared runtime module between extensions; the only cross-extension import is `multi-harness/index.ts` reusing `subagent/mux.ts`, because both drive the same tmux/Zellij/process backends.

An extension owns everything it needs:

- commands, shortcuts, tools, event handlers;
- its model-provider registration, including credentials and discovery;
- where applicable, the prompt templates or skill it ships with (`prompt-snipaste/prompts`, `multi-harness/skills`), contributed through `resources_discover`;
- its tests (`*.test.ts` beside the sources) and its `README.md`.

Consequences of that ownership:

- Disabling an entry removes exactly that feature and its provider slice.
- Loading an entry never registers another entry's tool or command.
- `image-generate` and `tui-asr` both touch the `dashscope` provider id, but only through Pi's merge-on-re-register semantics (below).
- Bundled prompt templates and skills cannot be filtered separately from their extension: `prompts` / `skills` settings narrow manifest roots, and the kit no longer declares any.

## Provider registration

Pi keys providers by id and merges re-registrations: defined fields overwrite, `undefined` fields keep the previous value, and the model list is replaced only when `models` is present.

| Extension | Provider | Registers |
| --- | --- | --- |
| `image-generate` | `dashscope` | image model `qwen-image-3.0-pro` with a per-model base URL, plus the `dashscope-images` implementation |
| `tui-asr` | `dashscope` | name only, so `/login dashscope` resolves for dictation; no models, no base URL, no `api` |
| `magpie-gateway` | `magpie-gateway` | a native `Provider`: auth, discovery, mixed-API chat streaming, System One classifier |

`magpie-gateway` is a native provider because the legacy provider config cannot add login fields: Pi's API-key login is a single fixed secret prompt. Native auth asks for the gateway address, then the key, and stores both in one credential. The address is a gateway root: `normalizeGatewayUrl` drops a trailing slash or `/v1`, so stored, environment, and `models.json` addresses all mean the same thing before any endpoint path is appended.

## Data flow

```text
Pi start / /reload
  └─ load manifest resources (15 extensions; prompts and skills come from them)
      ├─ extension factories register tools, commands, providers, handlers
      ├─ `resources_discover` adds each extension's bundled prompts and skills
      └─ provider registrations merge by id
  └─ model catalog refresh
      ├─ magpie-gateway: restore persisted snapshot, then GET {root}/v1/models
      └─ dashscope: static image model + credential check
session
  ├─ auth resolved per request (stored credential, then provider/env)
  ├─ chat streams dispatched by model.api (anthropic-messages, openai-*, google-generative-ai)
  └─ tool calls routed to the owning extension
```

Discovered Magpie models carry absolute base URLs (`{root}`, `{root}/v1`, `{root}/v1beta`) because one gateway serves four protocols. Credential auth deliberately never returns a base URL: Pi applies `auth.baseUrl` to every model of the provider, which would collapse those endpoints into one.

## Boundaries

- Host packages are peers (`@earendil-works/pi-ai`, `pi-agent-core`, `pi-coding-agent`, `pi-tui`, `typebox`); the repository has no runtime dependencies and no bundled third-party code.
- Bundled resource wiring lives in `<extension>/resources.ts` with type-only host imports, so it is unit-testable without installed packages.
- Runtime imports of `@earendil-works/pi-ai` are isolated in `magpie-gateway/native.ts` so provider logic and its tests run without installed packages. The CI job never runs `npm install`, so every test must follow this rule.
- Platform-specific behavior (Windows ConPTY wheel handling, WSL screenshot paths, `sox` recording) is guarded at runtime and documented in the owning extension's README.

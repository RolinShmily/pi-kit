# Contributing

## Before you start

- Pi installed with `pi` on `PATH`; Node.js >= 22.19.
- No `npm install` is required: the package has no runtime dependencies and tests run through Node's `--experimental-strip-types`.
- Read [AGENTS.md](AGENTS.md) for the maintenance hooks this repository expects after a change.

## Verify

```sh
npm run check                        # manifest, directories, bundled roots, layout guards
npm test                             # offline tests
npm pack --dry-run --ignore-scripts  # published contents
```

All three must pass before a pull request. `npm run check` also guards the layout: 15 flat extension directories, `prompt-snipaste/prompts/` for templates, `multi-harness/skills/` for skills.

## Change conventions

- One fact lives in one place: extension behavior goes to `<extension>/README.md`, cross-cutting settings syntax to [docs/reference.md](docs/reference.md).
- Prompt templates and skills are contributed by their extension through `resources_discover`; keep `pi.prompts` and `pi.skills` empty and keep the `<extension>/resources.ts` wiring and its test in sync.
- `README.md` and `README_zh.md` stay in sync; both describe what the package is, what it needs, and how to use it.
- Record user-visible changes in the `## [Unreleased]` section of [CHANGELOG.md](CHANGELOG.md); the format is described in [docs/development.md](docs/development.md#changelog). Releases are tag-driven, so never bump versions in a feature pull request.
- Files are UTF-8 with LF endings; docs and code comments are English.
- Do not add runtime dependencies. Host packages stay in `peerDependencies` with `"*"`.
- Do not commit generated artifacts (`*.tgz`, `node_modules/`, `.env*`).

## Where things go

| Change | Location |
| --- | --- |
| New extension | `<name>/index.ts` + `<name>/README.md`, declared in `pi.extensions` and `files` |
| New prompt template | `prompt-snipaste/prompts/<name>.md` plus its `resources.test.ts` file list |
| New skill | `multi-harness/skills/<name>/SKILL.md` plus the `resources.test.ts` checks |
| Extension tests | `<name>/*.test.ts` beside the sources |
| Cross-cutting documentation | `docs/` (architecture, development, design, reference) |

## Reporting

Use the repository issue tracker: <https://github.com/RolinShmily/pi-kit/issues>. Include the Pi version (`pi --version`), the extension entry involved, and the relevant settings filter. Never paste API keys or `auth.json` contents.

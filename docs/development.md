# Development

## Prerequisites

- Pi installed and available as `pi` on `PATH` (extension peers are supplied by the host).
- Node.js >= 22.19, npm.
- No `npm install` step: the package has no runtime dependencies, and tests run with type-only imports plus Node's `--experimental-strip-types`.

## Layout

```text
pi-kit/
├── <extension>/                     # 15 flat directories: index.ts, README.md, modules, *.test.ts
│   ├── prompt-snipaste/prompts/     # bundled templates, contributed by resources_discover
│   └── multi-harness/skills/        # bundled skill, contributed by multi-harness and subagent
├── scripts/                         # check-package.mjs, changelog tooling and their tests
├── docs/                            # architecture, development, design, reference
├── .github/workflows/publish.yml    # tags v*
├── AGENTS.md  CHANGELOG.md  CONTRIBUTING.md  LICENSE
├── README.md  README_zh.md
└── package.json                     # single source of manifest, version and published files
```

## Verify

```sh
npm run check                        # manifest <-> directories, README presence, layout guards
npm test                             # node --experimental-strip-types --test ... (offline)
npm pack --dry-run --ignore-scripts  # inspect the published tarball
```

`npm run check` fails when:

- `pi.extensions` and the root extension directories disagree;
- an extension directory lacks `README.md` or is missing from `files`;
- `prompt-snipaste/prompts` or `multi-harness/skills` is missing, or an extension no longer calls its `register*Resources(pi)` wiring;
- `pi.prompts` or `pi.skills` is non-empty (bundled resources must come from extensions, not the manifest);
- a parallel resource root (`extensions/`, `prompts/`, `skills/`) reappears at the top level.

`npm test` globs tests in `image-generate/`, `magpie-gateway/`, `tui-asr/`, `memory-log/{hooks,ledger}`, `multi-harness/`, `prompt-snipaste/`, `subagent/`, and `scripts/`. Tests must not import host packages at runtime; see [design](design.md#zero-install-tests).

## Add an extension

1. Create `<name>/index.ts` with a default export `(pi: ExtensionAPI) => void`.
2. Add `<name>/README.md` covering commands, parameters, configuration, and paired resources.
3. Declare `./<name>/index.ts` in `package.json` `pi.extensions` and add `<name>` to `files`.
4. Add a `*.test.ts` for logic that runs without the host, and extend `scripts.test` when the directory is not already globbed.
5. Update the extension table in `README.md` / `README_zh.md` and in [reference](reference.md#extensions).
6. Run `npm run check`, `npm test`, and `npm pack --dry-run --ignore-scripts`.

## Add a prompt template or skill

- Prompt: `prompt-snipaste/prompts/<name>.md` with `name`, `description`, `placement`, `order` front matter. It becomes `/<name>` automatically and is listed in the README prompt line.
- Skill: `multi-harness/skills/<name>/SKILL.md` with `name` and `description` front matter. It is advertised to the model and read on demand.

No manifest edit is needed: `prompt-snipaste/resources.ts` and `multi-harness/resources.ts` return these directories from `resources_discover`, and `subagent/resources.ts` advertises the same skill path. Keep `pi.prompts` and `pi.skills` empty, update `<extension>/resources.test.ts` when the file set changes, and adjust `scripts/check-package.mjs` only if a bundled root moves.

## Conventions

- Files are LF, two-space indent, English comments and docs; `README_zh.md` mirrors `README.md`.
- One fact lives in one place: extension behavior belongs to `<name>/README.md`, cross-cutting settings syntax to [reference](reference.md).
- Do not add runtime dependencies. Host packages stay in `peerDependencies` with `"*"`.

## Changelog

`CHANGELOG.md` follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and Semantic Versioning.

- Accumulate user-visible changes under `## [Unreleased]`, one bullet per change, grouped by the standard headings (`Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, `Security`).
- Write for the reader of a release note: name the extension or resource, then the behavior change. Internal refactors without user-visible effect do not need an entry.
- On release, insert `## [x.y.z] - YYYY-MM-DD` above `[Unreleased]`, leave `[Unreleased]` empty, and make `version` in `package.json` match the heading exactly.
- Never rewrite or renumber released sections. Corrections belong in a new version or in the unreleased sections.
- `.github/workflows/publish.yml` extracts the section with `scripts/changelog-section.mjs <version>`; a missing or empty section fails the release job.
- Pi shows this file to users after a package update (`pi.changelogPath` defaults to `CHANGELOG.md`), so keep entries meaningful at the feature level.

## Release

Tag pushes are the only release trigger.

1. Bump `version` in `package.json` and add the matching `## [x.y.z]` section to `CHANGELOG.md` following [Changelog](#changelog).
2. `git tag -a vX.Y.Z -m vX.Y.Z && git push origin vX.Y.Z`
3. `.github/workflows/publish.yml` validates the manifest, requires the tag to match the version, runs `npm test`, then publishes `@rol1n/pi-kit` with npm provenance (existing versions are skipped) and creates a GitHub Release.
4. Release notes come from `scripts/changelog-section.mjs <version>`; the job fails when the section is missing or empty.

`workflow_dispatch` publishes without creating a new tag. A manual local release uses `npm publish --access public`.

# Maintenance hooks

| Trigger | Sync actions |
| --- | --- |
| Feature added or behavior changed | Unreleased section of `CHANGELOG.md`; the owning `<extension>/README.md`; `docs/architecture.md` or `docs/design.md`; matching `<extension>/*.test.ts`. Touch the root README only when the headline counts or the install/usage flow change |
| Command, parameter, or configuration changed | Owning `<extension>/README.md`; `docs/reference.md` |
| Extension added, renamed, or removed | `package.json` `pi.extensions` + `files`; `<extension>/README.md`; `docs/reference.md#extensions`; the root README headline counts; then `npm run check` |
| Provider registration or auth changed | `docs/architecture.md` provider table; `docs/design.md` rationale; `docs/reference.md` environment variables; provider tests |
| Bundled prompt template or skill added, moved, or renamed | `<extension>/resources.ts` wiring and `<extension>/resources.test.ts`; `docs/reference.md` prompt/skill tables and pairings; the owning extension README; keep `pi.prompts` / `pi.skills` empty and the `scripts/check-package.mjs` guards green |
| Build, test, or release flow changed | `docs/development.md`; `.github/workflows/`; this file |
| Dependency or third-party code changed | `peerDependencies` in `package.json`; `docs/architecture.md` boundaries; add a notices file only if code is vendored |
| Version release (tag) | Archive the `CHANGELOG.md` section per [the changelog convention](docs/development.md#changelog); release notes come from `scripts/changelog-section.mjs <version>` |

## Notes

- Tests are colocated with sources (`<extension>/*.test.ts`), not in a `tests/` tree; the `files` exclusions keep them out of the published tarball.
- No `THIRD_PARTY_NOTICES`: all dependencies are host-provided peers and no third-party code is vendored.
- Prompt templates and skills are contributed at runtime by `prompt-snipaste`, `multi-harness`, and `subagent` through `resources_discover`; `prompts` / `skills` settings filters do not apply to them, only the extension filter does.
- The root README is a landing page (`what it is` / `what you need` / `how to use` / doc links). Keep it short; add detail to `docs/` or the owning `<extension>/README.md` instead of growing it.

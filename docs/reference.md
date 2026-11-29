# Reference

## Resource selection

Pi loads every resource a package declares unless settings narrow it. Replace the string entry in `packages[]` with the object form in `~/.pi/agent/settings.json` (personal) or `.pi/settings.json` (project):

```json
{
  "packages": [
    {
      "source": "npm:@rol1n/pi-kit",
      "extensions": ["memory-log/index.ts", "subagent/index.ts"]
    }
  ]
}
```

- `source` belongs inside `packages[]`, not at the top level.
- Paths are relative to the installed package root (the same paths as `pi.extensions` in `package.json`), not the `@rol1n/pi-kit:...` startup labels.
- Prompt templates and the skill are not manifest resources. They are contributed by their extension through `resources_discover`, so they follow the extension filter and need no separate entries.

| Setting | Effect |
| :--- | :--- |
| `"extensions"` omitted | Load all 15 entrypoints |
| `"extensions": []` | Load no entrypoints |
| `["!tui-asr/**"]` | Exclude glob matches |
| `["memory-log/index.ts"]` | Load only the matches |
| `["-tui-asr/index.ts"]` | Exclude one exact path |
| `["+memory-log/index.ts"]` | Include one exact allowed path |

Resource roots:

| Resource | Root | Loaded through |
| --- | --- | --- |
| Extensions | `<name>/index.ts` at the package root | `pi.extensions` |
| Prompt templates | `prompt-snipaste/prompts/*.md` | `prompt-snipaste` → `resources_discover.promptPaths` |
| Skills | `multi-harness/skills/<name>/SKILL.md` | `multi-harness` and `subagent` → `resources_discover.skillPaths` |

`pi.prompts` and `pi.skills` are empty, and their settings filters have no effect on bundled resources.

Run `/reload` or restart Pi after editing. `pi config` toggles discovered resources interactively.

### Denylist examples (recommended)

Because every declared resource loads by default, the smallest useful config excludes only what you do not use. Omit the resource types you do not want to filter.

```json
{
  "packages": [
    {
      "source": "npm:@rol1n/pi-kit",
      "extensions": ["!tui-asr/**", "!windows-screenshot/**", "!windows-wheel-fix/**", "!oai-subquota/**"]
    }
  ]
}
```

Excluding both delegation entries also removes the `worktree-studio` skill, because both entries contribute it:

```json
{
  "packages": [
    {
      "source": "npm:@rol1n/pi-kit",
      "extensions": ["!subagent/**", "!multi-harness/**"]
    }
  ]
}
```

The two delegation templates ship with `prompt-snipaste`, so they remain until that entry is excluded too, which drops all six templates. A single bundled template cannot be disabled on its own.

Denylists follow new releases automatically. Use an allowlist when a configuration must stay reproducible and newly added extensions should remain off.

### Allowlist examples

An extension-only allowlist is self-contained. This loads memory, prompt composition with all six templates, and delegation with the skill:

```json
{
  "packages": [
    {
      "source": "npm:@rol1n/pi-kit",
      "extensions": [
        "memory-log/index.ts",
        "ask-u-questions/index.ts",
        "prompt-snipaste/index.ts",
        "multi-harness/index.ts"
      ]
    }
  ]
}
```

To use the templates or the skill without loading the extension that ships them, add the paths through the top-level settings:

```json
{
  "prompts": ["/absolute/path/to/pi-kit/prompt-snipaste/prompts"],
  "skills": ["/absolute/path/to/pi-kit/multi-harness/skills/worktree-studio/SKILL.md"]
}
```

## Extensions

| Extension | Entry | Commands and tools | Bundled resources (relative to the extension directory) |
| --- | --- | --- | --- |
| ask-u-questions | `ask-u-questions/index.ts` | tool `ask_user_question` | — |
| continue-signal | `continue-signal/index.ts` | `/continue`, `Alt+C` | — |
| image-generate | `image-generate/index.ts` | `/image-generate`, tool `image_generate` | — |
| magpie-gateway | `magpie-gateway/index.ts` | provider `magpie-gateway`, `/login magpie-gateway` | — |
| memory-log | `memory-log/index.ts` | `/mem-log` | — |
| model-vision | `model-vision/index.ts` | tool `model_vision` | — |
| multi-harness | `multi-harness/index.ts` | tool `multi_harness` | `skills/worktree-studio/` |
| oai-subquota | `oai-subquota/index.ts` | `/oai-subquota` | — |
| prompt-snipaste | `prompt-snipaste/index.ts` | `/snipaste`, `Alt+S` | `prompts/*.md` |
| subagent | `subagent/index.ts` | `/subagent`, tool `subagent` | — |
| srp-theme | `srp-theme/index.ts` | `/srp-theme` | — |
| tui-asr | `tui-asr/index.ts` | `/asr`, `Alt+M`, `Alt+N` | — |
| web-reach | `web-reach/index.ts` | tools `web_search`, `web_fetch` | — |
| windows-screenshot | `windows-screenshot/index.ts` | `/screenshot` | — |
| windows-wheel-fix | `windows-wheel-fix/index.ts` | — (passive) | — |

Commands, parameters, and provider setup are documented in each extension's own README.

## Bundled prompt templates

Ships with `prompt-snipaste`; loading that entry is what makes them available.

| Command | File | Also needs |
| --- | --- | --- |
| `/ask-questions` | `prompt-snipaste/prompts/ask-questions.md` | `ask-u-questions` (`ask_user_question`) |
| `/session-kickoff` | `prompt-snipaste/prompts/session-kickoff.md` | — |
| `/diagnose-report` | `prompt-snipaste/prompts/diagnose-report.md` | — |
| `/verify-not-assume` | `prompt-snipaste/prompts/verify-not-assume.md` | — |
| `/delegate-exploration` | `prompt-snipaste/prompts/delegate-exploration.md` | `subagent` or `multi-harness` |
| `/orchestrator-mode` | `prompt-snipaste/prompts/orchestrator-mode.md` | `subagent` or `multi-harness` |

## Bundled skill

| Skill | File | Ships with |
| --- | --- | --- |
| `worktree-studio` | `multi-harness/skills/worktree-studio/SKILL.md` | `multi-harness` and `subagent` (same path, de-duplicated by Pi) |

It also needs Git and a delegation runtime. Invoke it with `/skill:worktree-studio <task>`.

## Resource pairings

| Extension | Ships | Pairs with | Why |
| --- | --- | --- | --- |
| `prompt-snipaste` | 6 templates | a delegation entry for three of them | those templates reference delegation tools |
| `multi-harness`, `subagent` | `worktree-studio` skill | — | either runtime can drive the skill |
| `ask-u-questions` | — | `/ask-questions` | the template instructs the agent to call `ask_user_question` |
| `image-generate`, `model-vision`, `tui-asr`, `magpie-gateway`, `oai-subquota` | — | provider login or API key | model-backed |
| others | — | — | self-contained |

## Environment variables

Most credentials come from `/login <provider>` and are stored in `~/.pi/agent/auth.json`. These variables are read directly by extensions:

| Variable | Used by | Effect |
| --- | --- | --- |
| `MAGPIE_GATEWAY_URL` | magpie-gateway | gateway root when no `/login` credential stores one; host names are allowed, a trailing slash is normalized away, and a `/v1` suffix is rejected because the version belongs to the endpoint |
| `MAGPIE_GATEWAY_KEY` | magpie-gateway | gateway key; only loopback gateways fall back to the literal `magpie`, so a LAN or MagicDNS address needs a real key |
| `DASHSCOPE_IMAGE_URL` | image-generate | DashScope image API base URL override |
| `DASHSCOPE_API_KEY`, `ALIYUN_API_KEY` | image-generate, tui-asr | DashScope provider key fallback |
| `OPENROUTER_API_KEY` | image-generate | OpenRouter key fallback |
| `PI_MULTI_HARNESS_BACKEND`, `PI_MULTI_HARNESS_DIR` | multi-harness | worker backend and working directory overrides |

`WSL_DISTRO_NAME` / `WSLENV` are read by `windows-screenshot` only to detect WSL. `PI_SUBAGENT_*`, `PI_MULTI_HARNESS_WORKER`, and `OM_*` variables are internal plumbing for spawned workers, not user configuration.

## package.json manifest

| Key | Value |
| --- | --- |
| `pi.extensions` | `./<name>/index.ts` for all 15 extensions |
| `pi.prompts` | `[]` — `prompt-snipaste` contributes its templates at runtime |
| `pi.skills` | `[]` — `multi-harness` and `subagent` contribute the skill at runtime |
| `pi.themes` | `[]` |
| `pi.changelogPath` | unset; Pi reads `CHANGELOG.md` from the package root and shows new sections after an update |
| `files` | READMEs, CHANGELOG, `scripts/check-package.mjs`, and every extension directory |
| `peerDependencies` | Pi host packages and `typebox`, all `"*"`; no `dependencies` |

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run check` | Validate manifest ↔ directories, README presence, bundled roots, layout guards |
| `npm test` | Offline tests via `node --experimental-strip-types --test` |
| `npm pack --dry-run --ignore-scripts` | Inspect the published tarball |
| `node scripts/changelog-section.mjs <version>` | Print a CHANGELOG section for release notes |

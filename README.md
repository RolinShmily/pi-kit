# pi-kit

> Extensions, prompt templates, and skills for the [Pi Coding Agent](https://pi.dev), shipped as one npm package. Install `@rol1n/pi-kit`, then choose what loads.

<p align="left">
  <b>English</b> •
  <a href="README_zh.md"><b>中文说明</b></a>
</p>

[![npm version](https://img.shields.io/npm/v/@rol1n/pi-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@rol1n/pi-kit)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

## What it is

One package with **15 extensions, 6 prompt templates, and the `worktree-studio` skill**: dialogs, memory, image generation, gateway and voice providers, parallel delegation, prompt composition, web extraction, and terminal fixes.

Everything loads by default. Prompt templates and the skill load with the extension that ships them (`prompt-snipaste`, `multi-harness`, `subagent`), so an extension allowlist is self-contained. The full list with entry paths, commands, and bundled resources is in the [reference](docs/reference.md#extensions).

## What you need

- Pi with the `pi` executable on `PATH` (Node.js >= 22.19 is only needed for this repository's tests).
- A provider login or API key for model-backed entries: `image-generate`, `model-vision`, `tui-asr`, `magpie-gateway`, `oai-subquota`.
- Optional tooling: `sox` for `tui-asr`, Windows or WSL for `windows-screenshot`, tmux/Zellij for split panes.

## How to use

```sh
pi install npm:@rol1n/pi-kit
pi update npm:@rol1n/pi-kit
```

### Resource selection

Edit `~/.pi/agent/settings.json` (personal) or `.pi/settings.json` (project); `source` belongs inside `packages[]`. To load only part of the kit, list extension entrypoints — their templates and skill come along:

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

Prefix a path with `!` to exclude it instead, or omit the object to keep everything. Run `/reload` or use `pi config` after editing. Filter syntax, denylist examples, resource pairings, and per-entry paths: [reference](docs/reference.md#resource-selection).

## Documentation

- [Architecture](docs/architecture.md)
- [Development](docs/development.md)
- [Design](docs/design.md)
- [Reference](docs/reference.md)
- [Changelog](CHANGELOG.md) — notable changes per release

Each extension's commands, parameters, and configuration are documented in its own `<name>/README.md`.

## License

[MIT](LICENSE)

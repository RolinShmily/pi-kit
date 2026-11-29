# pi-kit

> 面向 [Pi Coding Agent](https://pi.dev) 的扩展、提示词模板与技能合集，以单个 npm 包分发。安装 `@rol1n/pi-kit`，再通过配置选择加载哪些内容。

<p align="left">
  <a href="README.md"><b>English</b></a> •
  <b>中文说明</b>
</p>

[![npm version](https://img.shields.io/npm/v/@rol1n/pi-kit?style=flat-square&logo=npm)](https://www.npmjs.com/package/@rol1n/pi-kit)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

## 是什么

一个包内含 **15 个扩展、6 个提示词模板和 `worktree-studio` 技能**：交互提问、观察记忆、图片生成、网关与语音服务商、并发委派、提示词组合、网页提取，以及终端修复。

资源默认全部加载。模板与技能随所属扩展（`prompt-snipaste`、`multi-harness`、`subagent`）一起生效，因此只列扩展的白名单即可自洽。完整清单（入口路径、命令、附带资源）见[参考手册](docs/reference.md#extensions)。

## 需要什么

- 已安装 Pi，`pi` 可执行文件在 `PATH` 中（Node.js >= 22.19 仅运行本仓库测试时需要）。
- 依赖模型的入口需要服务商登录或 API Key：`image-generate`、`model-vision`、`tui-asr`、`magpie-gateway`、`oai-subquota`。
- 可选工具：`tui-asr` 需要 `sox`，`windows-screenshot` 需要 Windows 或 WSL，分屏需要 tmux / Zellij。

## 怎么用

```sh
pi install npm:@rol1n/pi-kit
pi update npm:@rol1n/pi-kit
```

### 资源筛选

编辑 `~/.pi/agent/settings.json`（全局）或 `.pi/settings.json`（项目），`source` 属于 `packages[]` 内字段。只加载部分内容时，列出扩展入口即可——模板与技能会自动跟随：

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

在路径前加 `!` 表示排除，省略整个对象则保持全量加载。修改后运行 `/reload` 或使用 `pi config`。筛选语法、黑名单示例、资源搭配与各入口路径见[参考手册](docs/reference.md#resource-selection)。

## 文档

- [架构](docs/architecture.md)
- [开发](docs/development.md)
- [设计](docs/design.md)
- [参考](docs/reference.md)
- [更新日志](CHANGELOG.md) —— 每个版本的重要变更

每个扩展的命令、参数与配置写在自己的 `<name>/README.md`。

## 许可证

[MIT](LICENSE)

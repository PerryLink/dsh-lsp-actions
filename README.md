# dsh-lsp-actions

**让 agent 在真实语言服务器上写代码、改代码——诊断、格式化、补全、代码动作、符号、签名、内联提示与重命名一步到位。**

[简体中文](README.md) · [English](README-en.md) · [快速上手](#快速上手) · [配置](#配置) · [FAQ](#faq)

[![npm](https://img.shields.io/npm/v/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-lsp-actions/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-lsp-actions/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE) [![npm downloads](https://img.shields.io/npm/dm/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-lsp-actions?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-lsp-actions?ref=badge)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0`（已对齐 `0.4.1-alpha.1` PTC 默认模式：5 个只读 `lsp_*` 工具标注 `isConcurrencySafe`）· Node `^24.22.3 || >=26.13.1` · Apache-2.0 · 最近核验 `dsh-v0.4.1-alpha.1`（2026-12-29）· 社区插件，与 DeepSeek 官方无关
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**31,366**（2026-08-15 至 2026-12-21，[官方 API 核验](https://api.npmjs.org/downloads/point/2026-08-15:2026-12-21/dsh-lsp-actions)；npm 官方口径，含 CI/镜像/爬虫）
<!-- /automd:npm-downloads -->

![dsh-lsp-actions 真实工具结果卡片](docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png)

*真实截图（2026-12-13，DSH `dsh-v0.3.0-rc.1`）：Web UI 渲染 `lsp_diagnostics` 经真实 stdio 语言服务器往返返回的诊断结果（1 条 Error、1 条 Warning、1 条 Information），同一轮还执行了只读 `lsp_code_action` 与 `lsp_completion`。*


### 装完后第一句试试

> 调用 `lsp_diagnostics` 检查 `src/index.ts` 的实时语言服务器诊断结果，并用 `lsp_symbols` 列出该文件的导出符号。

## 简介

`dsh-lsp-actions` 是面向 DeepSeek Harness 的 LSP 动作面插件。官方 `ctx.lsp` seam 负责跳转与导航，本插件补齐完整的读写动作闭环（8 个 `lsp_*` 工具），并附带冻结版本的编辑器 action 协议（`lsp.actions.*` / `lsp-actions/v1`），让 VS Code 等外部编辑器直接将其作为 IDE 后端使用；自 `0.6.0` 起新增零副作用 `PATH`/`PATHEXT` 语言服务器自动探测（`src/path-probe.ts`）。

默认仅注册 5 个只读工具，零网络请求；所有写入面工具须显式开启 `enableWriteTools: true`，并与官方 `write`/`edit` 共用同一条 `fs/write-intent` 沙箱与审批通道。

## 快速上手

### 1. 安装

```sh
dsh plugin --profile web add dsh-lsp-actions
```

### 2. 配置至少一个语言服务器

默认 `servers: {}` 不启动任何进程。在 profile patch 中声明本机已安装的语言服务器（例如 `typescript-language-server`）：

```yaml
- insert:
    - id: dsh-lsp-actions
      name: dsh-lsp-actions
      config:
        servers:
          typescript:
            command: typescript-language-server
            args: ["--stdio"]
            extensionToLanguage:
              ".ts": typescript
              ".tsx": typescriptreact
```

### 3. 在会话中验证诊断

重启目标 profile 后，直接让 agent 检查任意源码文件：

> 调用 `lsp_diagnostics` 检查 `src/index.ts` 当前的类型与语法诊断。


### 从 DSH Desktop 市场安装

所有 PerryLink 插件均可在 DSH Desktop 内置市场中浏览：**市场 → 来源 → 添加来源 → 粘贴** `https://perrylink-dsh-catalog.perrylink.workers.dev/catalog-source.json` **→ 选中**。安装仍需通过市场的 npm 身份校验与你的确认。

## 核心能力

- **8 个完整 LSP 动作工具**：默认注册 5 个只读工具（`lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints`、`lsp_completion`）；开启 `enableWriteTools: true` 后再注册 3 个写入面工具（`lsp_format`、`lsp_rename`、`lsp_code_action`）。
- **优先复用官方 `ctx.lsp` seam**：通过 `ActionRunner` provider 接口逐次调用解析宿主 `ctx.lsp`，未挂载 seam 时自动回退到内置 stdio 语言服务器客户端。
- **确定性多工程路由**：按 `fileGlobs` → 最近祖先目录 `projectMarkers` → `extensionToLanguage` 三级规则分发文件，同一 monorepo 内的 Node 与 Deno 工程可各自命中对应语言服务器。
- **沙箱与冲突保护**：`lsp_format`、`lsp_rename` 与应用编辑的 `lsp_code_action` 均经过 `fs/write-intent` waterfall 与沙箱策略；文件在读后被修改、编辑重叠或越出工作区时以 `LSP_ACTION_CONFLICT` 拒绝，绝不静默覆盖。
- **冻结版编辑器 Action 协议（`lsp-actions/v1`）**：开启 `editor.enabled: true` 后在 headless 后端通过 JSON-RPC stdio 暴露 `lsp.actions.list`、`lsp.actions.run`、`lsp.events`，附带 12 个稳定错误码与 `examples/vscode/` 纯 UI 示例扩展。

## 工作原理

![dsh-lsp-actions 工作流](docs/assets/dsh-lsp-actions-flow-v5-light.svg)

每次工具或编辑器协议调用都先验证工作区边界与权限，再由 `ActionRunner` 优先路由到 `ctx.lsp` seam；若无可用 seam，则由内置 stdio 客户端按需懒启动对应语言服务器，并在结果条数、字符数、文档字节数和超时预算内完成渲染。写入操作在第一笔落盘前预检所有目标文件版本与权限，经过 `fs/write-intent` 链后执行。

## 命令、工具与界面

| 表面 | 类型 | 默认启用 | 说明 |
|---|---|---|---|
| `lsp_diagnostics` | Read Tool | 是 | 获取文件当前诊断列表（错误、警告、信息及来源） |
| `lsp_symbols` | Read Tool | 是 | 查询文档符号或工作区符号 |
| `lsp_signature` | Read Tool | 是 | 获取指定位置的函数签名提示 |
| `lsp_inlay_hints` | Read Tool | 是 | 获取指定范围的类型与参数内联提示 |
| `lsp_completion` | Read Tool | 是 | 获取光标位置的候选补全项 |
| `lsp_format` | Write Tool | 否（需 `enableWriteTools: true`） | 格式化文档并经 `fs/write-intent` 安全落盘 |
| `lsp_rename` | Write Tool | 否（需 `enableWriteTools: true`） | 跨文件重命名符号，落盘前预检全部待改文件 |
| `lsp_code_action` | Read/Write Tool | 否（需 `enableWriteTools: true`） | 列出或应用语言服务器提供的快速修复与重构动作 |
| `lsp.actions.*` / `lsp.events` | JSON-RPC Protocol | 否（需 `editor.enabled: true`） | 面向外部编辑器（如 `examples/vscode/`）的冻结版 `lsp-actions/v1` 协议 |

## 配置

以下列出最常用的 9 个配置键；完整 16 个键及 `LspServerEntry` 路由细节见 [docs/configuration.md](docs/configuration.md)。

| 键 | 默认值 | 含义 |
|---|---|---|
| `servers` | `{}` | 命名的语言服务器；空表不激活任何内置服务器 |
| `editor.enabled` | `false` | 通过 JSON-RPC stdio 提供编辑器 action 协议（仅限 headless 后端） |
| `enableWriteTools` | `false` | 额外注册写入面工具（`lsp_format`、`lsp_rename`、`lsp_code_action`）；不影响 `editor.enabled` |
| `maxDiagnostics` | `200` | 每次结果的诊断条数上限 |
| `maxResultChars` | `16000` | 渲染结果上限（字符数） |
| `maxDocumentBytes` | `4000000` | 文档读取上限（字节数） |
| `timeoutMs` | `60000` | 每次调用的超时预算（毫秒），由官方 timeout 策略执行 |
| `warnOnSeamOverlap` | `true` | 同时挂载 `ctx.lsp` seam 与本地 `servers` 时在加载期提示重叠进程风险 |
| `disableOwnClient` | `false` | 永不启动内置语言服务器，仅使用 `ctx.lsp` seam |

## 安全边界、权限与已知限制

- **声明权限**：`fs:read`、`fs:write`、`subprocess:spawn`、`network:none`。插件不发起任何网络请求，隐私声明见 [PRIVACY.md](PRIVACY.md)。
- **只读会话与升级审批**：在 `read-only` 会话中，写入动作在任何语言服务器往返前即以 `LSP_ACTION_READ_ONLY` 拒绝；需要放宽沙箱权限时通过官方 `approveEscalation` 询问用户，无应答方时 fail-closed 返回 `LSP_ACTION_APPROVAL_UNAVAILABLE`。
- **防覆盖预检**：读后文件变更、编辑区间重叠或越出工作区均返回 `LSP_ACTION_CONFLICT`；`lsp_rename` 在第一笔写入前校验所有受影响文件。
- **不绑定语言服务器二进制**：需在宿主机 `PATH` 中预先安装所需语言服务器（如 `typescript-language-server`、`pyright-langserver`、`rust-analyzer`、`deno`）。

## 兼容性

| 维度 | 要求 |
|---|---|
| DeepSeek Harness | `>=0.3.0-rc.4 <0.4.0-0 \|\| >=0.4.0-rc.1 <0.5.0-0`（历史验证覆盖 `0.1.2-rc.1` 至 `0.4.0-rc.1`） |
| Node.js | `^24.22.3 || >=26.13.1` |
| 依赖插件 | `@deepseek-ai/dsh-fs`、`@deepseek-ai/dsh-llm`、`@deepseek-ai/dsh-sandbox`、`@deepseek-ai/dsh-subprocess`、`@deepseek-ai/dsh-tools` |
| 生命周期 | 事务式 profile-bundle 安装，重启宿主生效，支持 `dispose` 清理子进程 |

## 扩展与进阶

- **多工程 Monorepo 路由**：在 `servers` 条目中配置 `projectMarkers`（如 `package.json` vs `deno.json`），无需手写路径规则即可让同一扩展名命中不同语言服务器，详见 [docs/configuration.md](docs/configuration.md)。
- **VS Code 集成示例**：`examples/vscode/` 提供一个纯 UI 的 VS Code 扩展，通过 `lsp.actions.*` 协议直接调用本插件作为后端。
- **资源回收调优**：单个服务器条目的 `idleTimeoutMs` 默认为 `0`（常驻）；设为正数毫秒即可在空闲后自动回收语言服务器进程。

## FAQ

### 默认 `servers: {}` 时会怎样？会静默失效吗？

不会静默。5 个只读工具仍会注册，但当既无匹配 `servers` 条目又无 `ctx.lsp` seam provider 时，调用会以 `LSP_ACTION_UNAVAILABLE` 明确失败。seam 是逐次调用解析的，后挂载 seam 无需重载。

### 写文件会不会绕过沙箱与审批？

不会。只有开启 `enableWriteTools: true` 后才注册写入面工具，且所有写盘均走 `fs/write-intent` waterfall、沙箱策略与官方 `approveEscalation` 审批链，无审批应答方时 fail-closed。

### 文件在我读完之后被改了，会被覆盖吗？

不会。磁盘版本变化、编辑区间重叠或路径越界都会触发 `LSP_ACTION_CONFLICT`；`lsp_rename` 会在第一笔写入前预检全部待改文件。

### 会和其他插件抢工具名、事件或 slot 吗？

不会。全部工具均带 `lsp_` 命名空间，不提供共享服务键、不注册前端 slot 或 `webServer` 路由；唯一共享事件 `fs/write-intent` 一律通过 `next()` 委托，绝不短路链条。

## 生态与互操作

- 与官方 `ctx.lsp` seam 无缝衔接，并可通过 `warnOnSeamOverlap` / `disableOwnClient` 明确分工。
- 与 [dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind)、[dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck) 组合使用时，可在批量重构与重命名前后自动保留检查点与核查记录。
- 完整 99 个插件列表见 [docs/family.md](docs/family.md)。

## 开发与许可证

唯一主仓库：[PerryLink/dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions)（[Gitee 镜像](https://gitee.com/perrylink/dsh-lsp-actions)），问题反馈请提交至 [Issues](https://github.com/PerryLink/dsh-lsp-actions/issues)。

```sh
pnpm run check
pnpm run check:readmes
```

许可证：[Apache-2.0](LICENSE)。

<!-- automd:footer -->
<!-- /automd:footer -->

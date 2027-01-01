<div align="center">

# dsh-lsp-actions

**面向 DeepSeek Harness 的完整 LSP 动作面插件：8 个读写语言服务器工具、确定性多项目路由、`lsp-actions/v1` 编辑器协议与零副作用 PATH 探测**

当前版本 `v0.6.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

**简体中文** · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="dsh-lsp-actions 只读并发 lsp_diagnostics 与 lsp_symbols 工具卡片实拍" width="100%">
  <br><sub>真实 DSH Web UI 截屏：<code>lsp_diagnostics</code> 与 <code>lsp_symbols</code> 只读工具卡片（已展开入参/出参）</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="dsh-lsp-actions lsp_rename 审批升级卡片" width="100%">
      <br><sub><code>enableWriteTools: true</code> 下 <code>lsp_rename</code> 触发宿主 <code>approveEscalation</code> 审批卡片（展示权限模式、理由与 Reject / Allow once）</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="dsh-lsp-actions examples/vscode BackendClient 与 lsp-actions/v1 stdio JSON-RPC 往返实拍" width="100%">
      <br><sub>真实 <code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> stdio JSON-RPC 往返与 <code>lsp_inlay_hints</code> / <code>lsp_signature</code> 返回</sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> 兼容性：DSH `>=0.4.0-rc.1 <0.5.0-0`（已对齐 `0.4.1-alpha.2` PTC 默认模式：5 个只读 `lsp_*` 工具标注 `isConcurrencySafe`） · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · 社区插件，与 DeepSeek 官方无关
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累计下载量：**31,366**（2026-08-15 至 2026-12-21，npm 官方口径）
<!-- /automd:npm-downloads -->

## 痛点与定位

官方 `ctx.lsp` 接缝覆盖了代码跳转与导航，但 Agent 在真实代码库中改代码时，还需要实时诊断、符号大纲、签名提示、内联类型、补全，以及在受控审批下执行格式化、跨文件重命名与代码修复。`dsh-lsp-actions` 在不与官方接缝冲突的前提下补齐完整 LSP 动作闭环（优先复用 `ctx.lsp`，缺失时自动回退本地 stdio 语言服务器），并提供冻结版 `lsp-actions/v1` JSON-RPC 编辑器协议（附 `examples/vscode/` 示例）与 `0.6.0` 新增的零副作用 `PATH`/`PATHEXT` 语言服务器自动探测（`src/path-probe.ts`）。

- **默认只读、写入受控审批**：默认仅注册 5 个并发安全只读工具（`lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints`、`lsp_completion`，均标注 `isConcurrencySafe`），零外网请求；3 个写入工具（`lsp_format`、`lsp_rename`、`lsp_code_action`）须显式开启 `enableWriteTools: true`，并与官方 `write`/`edit` 共用 `fs/write-intent` 沙箱与 `approveEscalation` 审批链。
- **编辑安全与冲突防护**：所有 LSP `WorkspaceEdit` 落盘前均校验 `start <= end`、行尾 `CRLF` 一致性与文档版本快照，并发修改冲突时返回 `LSP_ACTION_CONFLICT` 拒绝静默覆盖。
- **确定性多项目路由与 IDE 后端**：按 `fileGlobs` → `projectMarkers` → `extensionToLanguage` 确定性路由多语言服务器；开启 `editor.enabled: true` 后暴露 `lsp.actions.list`、`lsp.actions.run`、`lsp.events`，可直接作为外部编辑器后端。

## 架构与数据流

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="dsh-lsp-actions 路由、只读诊断与受控写入审批流架构图" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **多项目确定性路由与回退**：根据目标文件按 `fileGlobs` → `projectMarkers` → `extensionToLanguage` 选择语言服务器，优先对接官方 `ctx.lsp`（可用 `disableOwnClient` 强制关闭自管客户端），否则按需拉起本地 stdio 语言服务器，并用 `src/path-probe.ts` 探测本机可执行文件。
2. **只读查询与输出限流**：5 个只读工具并发执行，结果受 `maxDiagnostics`、`maxResultChars`、`maxDocumentBytes` 与 `timeoutMs` 约束，避免超大文件拖垮上下文。
3. **写入审批与编辑器协议**：开启 `enableWriteTools: true` 后，格式化、重命名与代码动作的 `WorkspaceEdit` 经 `fs/write-intent` 沙箱校验与 `approveEscalation` 审批后落盘；外部 IDE 可通过 `lsp-actions/v1` stdio JSON-RPC 接入同一动作面。

## 3 分钟上手

### 1. 安装插件

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. 配置至少一个语言服务器

默认 `servers: {}` 不会启动任何子进程。在 profile patch 中声明本机已安装的语言服务器（例如 `typescript-language-server`）：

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

### 3. 在会话中验证诊断与符号

重启 profile 后，让 Agent 调用 `lsp_diagnostics` 检查 `src/index.ts` 的实时诊断结果，并用 `lsp_symbols` 列出该文件的导出符号。

## 配置

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `servers` | `{}` | 语言服务器映射表（命令、参数、`fileGlobs`、`projectMarkers`、`extensionToLanguage`）。 |
| `editor.enabled` | `false` | 是否启用冻结版 `lsp-actions/v1` stdio JSON-RPC 编辑器协议。 |
| `enableWriteTools` | `false` | 是否注册 `lsp_format`、`lsp_rename`、`lsp_code_action` 三个写入工具。 |
| `maxDiagnostics` | `200` | 单次 `lsp_diagnostics` 返回的最大诊断条目数。 |
| `maxResultChars` | `16000` | 单次工具返回文本的硬字符上限，防止上下文膨胀。 |
| `maxDocumentBytes` | `4000000` | 允许送入语言服务器的单文件最大字节数（约 4 MB）。 |
| `timeoutMs` | `60000` | 单次 LSP 请求超时时间（毫秒）。 |
| `warnOnSeamOverlap` | `true` | 当自配服务器与官方 `ctx.lsp` 接缝重叠时输出告警。 |
| `disableOwnClient` | `false` | 禁用插件内置 stdio 客户端，仅通过官方 `ctx.lsp` 接缝工作。 |

## 工具面与安全边界

- **5 个默认只读工具（`isConcurrencySafe`）**：`lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints`、`lsp_completion`。
- **3 个可选写入工具（需 `enableWriteTools: true`）**：`lsp_format`、`lsp_rename`、`lsp_code_action`；全部走 `fs/write-intent` 沙箱与 `approveEscalation`，带 `CRLF` 安全与 `LSP_ACTION_CONFLICT` 校验。
- **权限与网络边界**：仅使用本地文件读取/受控写入与本机语言服务器子进程，零默认网络请求；`src/path-probe.ts` 执行零副作用 `PATH`/`PATHEXT` 探测，不主动执行未知二进制。

## 延伸阅读与许可证

- 编辑器协议与示例：[examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- 许可证：本项目基于 [Apache License 2.0](LICENSE) 开源。

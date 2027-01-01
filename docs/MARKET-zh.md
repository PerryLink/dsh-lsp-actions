# LSP 动作（dsh-lsp-actions）

让 DeepSeek Harness 直接依托真实语言服务器写代码、查诊断、重构与修复：默认 5 个并发安全只读工具 + 3 个按需开启的受控写入工具，以及 `lsp-actions/v1` 编辑器后端协议。

## 信任与资源边界

| 维度 | 当前规格 |
| :--- | :--- |
| 模型工具占用 | 默认仅注册 **5 个并发安全只读工具**（`isConcurrencySafe`）；3 个写入工具需显式开启 `enableWriteTools: true` |
| 零默认子进程 | 默认 `servers: {}` 不拉起任何语言服务器；优先复用官方 `ctx.lsp`，缺失时按配置回退本地 stdio 服务器 |
| 写入安全防线 | 所有 `WorkspaceEdit` 经 `fs/write-intent` 沙箱与 `approveEscalation` 审批，带 `CRLF` 与 `LSP_ACTION_CONFLICT` 冲突防护 |
| 权限与网络边界 | 仅本地文件读取/受控写入与本机语言服务器子进程，**零外网请求**，零副作用 `PATH` 探测 |
| 适用范围 | 多语言多项目仓库（按 `fileGlobs` → `projectMarkers` → `extensionToLanguage` 确定性路由） |

![dsh-lsp-actions 工具调用卡片预览](docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png)

## 为什么在真实代码库里需要完整 LSP 动作面

- **从“猜类型”升级为“看真实编译器诊断”**：通过 `lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints` 与 `lsp_completion` 实时获取类型检查与符号结构，并用 `maxDiagnostics`（200）和 `maxResultChars`（16000）硬上限防止超大文件撑爆上下文。
- **跨文件重构受控可审计**：显式开启 `enableWriteTools: true` 后解锁 `lsp_format`、`lsp_rename` 与 `lsp_code_action`；落盘前逐一校验范围 `start <= end`、行尾 `CRLF` 一致性与文档版本快照，发现并发修改即返回 `LSP_ACTION_CONFLICT` 拒绝静默覆盖。
- **可直连外部 IDE**：开启 `editor.enabled: true` 后暴露冻结版 `lsp-actions/v1` stdio JSON-RPC 协议（`lsp.actions.list` / `run` / `lsp.events`），让 VS Code 等外部编辑器复用同一套语言服务器后端。

![dsh-lsp-actions 路由、只读诊断与受控写入审批流架构](docs/assets/dsh-lsp-actions-flow-v5-light.svg)

## 快速安装

### 方式一：DSH 官方市场（推荐）

在 DeepSeek Harness 打开 **Discover（插件市场）**，搜索 `dsh-lsp-actions` 或 `LSP 动作`，点击 **Install** 并按提示重启宿主生效。

### 方式二：CLI 命令安装

```bash
dsh plugin --profile web add dsh-lsp-actions
```

## 最小配置示例

在 profile patch 中声明本机已安装的语言服务器（例如 `typescript-language-server`）：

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

重启后，在会话中即可让 Agent 调用 `lsp_diagnostics` 检查目标文件的实时报错，或调用 `lsp_symbols` 查看导出符号。

## 工具面一览

- **5 个默认只读工具（`isConcurrencySafe`）**：`lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints`、`lsp_completion`。
- **3 个可选写入工具（需 `enableWriteTools: true`）**：`lsp_format`、`lsp_rename`、`lsp_code_action`。

## 常用配置项

| 配置键 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `servers` | `{}` | 语言服务器映射表（命令、参数、`fileGlobs`、`projectMarkers`、`extensionToLanguage`） |
| `enableWriteTools` | `false` | 是否启用格式化、重命名与代码修复 3 个写入工具 |
| `editor.enabled` | `false` | 是否启用 `lsp-actions/v1` stdio JSON-RPC 编辑器协议 |
| `maxDiagnostics` | `200` | 单次 `lsp_diagnostics` 返回的最大诊断条数 |
| `maxResultChars` | `16000` | 单次工具返回文本的硬字符上限 |
| `maxDocumentBytes` | `4000000` | 允许送入语言服务器的单文件最大字节数（约 4 MB） |
| `timeoutMs` | `60000` | 单次 LSP 请求超时时间（毫秒） |
| `disableOwnClient` | `false` | 禁用内置 stdio 客户端，仅复用官方 `ctx.lsp` |

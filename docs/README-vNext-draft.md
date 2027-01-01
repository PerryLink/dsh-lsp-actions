<!--
  README vNext 草案（不覆盖根 README.md，避免触发 11 语 README 同步门禁）
  定稿并同步各语言版本后再替换根目录 README.md。
  注：发布前可按需补全 Shields 徽章与仓库绝对链接。
-->

# dsh-lsp-actions

**安全可控的 DeepSeek Harness 语言服务器（LSP）工具桥接插件：默认 5 个只读工具零配置即用，3 个写入重构工具经沙箱与审批放行。**

`v0.6.1` · `Apache-2.0` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `31,366 npm downloads`

![dsh-lsp-actions hero](docs/assets/dsh-lsp-actions-hero-zh-light.webp)

---

## 为什么是 dsh-lsp-actions？

单靠正则搜索和整文件读取改代码，Agent 很容易遗漏跨文件引用、误判类型签名或破坏代码格式。直接放任 Agent 启动任意语言服务器并写盘，又会引入进程失控与无审批篡改风险。

**dsh-lsp-actions** 在“语义级代码理解”与“最小权限安全边界”之间划出清晰防线：

- **默认只读 + 并发安全**：开箱暴露 5 个只读工具（`lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints`、`lsp_completion`），全部标记 `isConcurrencySafe`，高频查询不阻塞。
- **写入重构显式开启 + 沙箱审批**：`lsp_format`、`lsp_rename`、`lsp_code_action` 仅在 `enableWriteTools: true` 时启用，所有变更经 `fs/write-intent` 沙箱与 `approveEscalation` 审批，并内置 `start <= end`、`CRLF` 换行保护与 `LSP_ACTION_CONFLICT` 冲突检测。
- **零进程静默默认 + 复用官方宿主**：默认 `servers: {}` 不拉起任何子进程；优先复用宿主官方 `ctx.lsp`，配合零副作用的 `PATH`/`PATHEXT` 探测，按 `fileGlobs -> projectMarkers -> extensionToLanguage` 确定性路由。
- **冻结协议 IDE 后端**：开启 `editor.enabled: true` 即可通过冻结的 `lsp-actions/v1` stdio JSON-RPC 协议对接 VS Code 等外部编辑器（内置 `examples/vscode/` 示例）。
- **零外网请求 + 严格资源上限**：无任何出站网络调用；内置 `maxDiagnostics: 200`、`maxResultChars: 16000`、`maxDocumentBytes: 4000000` 与 `timeoutMs: 60000` 保护。

---

## 架构与路由流程

![dsh-lsp-actions flow](docs/assets/dsh-lsp-actions-flow-v5-light.svg)

1. **确定性语言路由**：按 `fileGlobs` → `projectMarkers` → `extensionToLanguage` 依次匹配目标语言服务器。
2. **宿主优先复用**：优先接入 DSH 已有 `ctx.lsp` 实例；若配置了自定义 `servers`，再按需拉起并纳入生命周期托管。
3. **只读直返 / 写入审批**：只读工具在字节与字符上限内并发返回；写入工具先校验文本区间与换行符，再经 `fs/write-intent` 与 `approveEscalation` 落盘。

---

## 60 秒快速上手

### 1. 安装插件

```bash
dsh plugin install @perrylink/dsh-lsp-actions
```

### 2. 只读语义诊断（零额外进程配置）

安装后若宿主已提供 `ctx.lsp`，5 个只读工具可直接工作；如需挂载本地语言服务器（例如 `typescript-language-server`），在 `plugins.config["@perrylink/dsh-lsp-actions"]` 中显式声明：

```json
{
  "servers": {
    "typescript": {
      "command": "typescript-language-server",
      "args": ["--stdio"],
      "extensionToLanguage": {
        ".ts": "typescript",
        ".tsx": "typescriptreact"
      }
    }
  }
}
```

### 3. 按需开启受控写入工具

```json
{
  "enableWriteTools": true,
  "limits": {
    "maxDiagnostics": 200,
    "maxResultChars": 16000,
    "timeoutMs": 60000
  }
}
```

---

## 工具清单与权限边界

| 工具名 | 权限类别 | 开启条件 | 核心能力与保护机制 |
| :--- | :--- | :--- | :--- |
| `lsp_diagnostics` | 只读 · 并发安全 | 默认开启 | 获取文件/工作区诊断（上限 `200` 条） |
| `lsp_symbols` | 只读 · 并发安全 | 默认开启 | 文档大纲与工作区符号检索 |
| `lsp_signature` | 只读 · 并发安全 | 默认开启 | 函数参数签名与重载提示 |
| `lsp_inlay_hints` | 只读 · 并发安全 | 默认开启 | 类型推导与参数名内联提示 |
| `lsp_completion` | 只读 · 并发安全 | 默认开启 | 语义补全候选列表（上限 `16000` 字符） |
| `lsp_format` | 写入 · 需审批 | `enableWriteTools: true` | 走 `fs/write-intent` 沙箱，保护 `CRLF` |
| `lsp_rename` | 写入 · 需审批 | `enableWriteTools: true` | 跨文件语义重命名，带 `LSP_ACTION_CONFLICT` 校验 |
| `lsp_code_action` | 写入 · 需审批 | `enableWriteTools: true` | 快速修复与重构动作，校验 `start <= end` 区间 |

---

## 效果预览

![dsh-lsp-actions demo](docs/assets/dsh-lsp-actions-demo.gif)

工具卡片展示：

![dsh-lsp-actions tool card](docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png)

---

## 本地开发与门禁验证

```bash
pnpm install
pnpm run check
```

`pnpm run check` 会依次执行 lint、TypeScript 构建与类型检查、单元测试、覆盖率校验、多语言 README 同步检查与构建产物校验。

---

## 相关文档

- 中文插件市场介绍：[docs/MARKET-zh.md](docs/MARKET-zh.md)
- English Marketplace Listing：[docs/MARKET-en.md](docs/MARKET-en.md)
- VS Code 集成示例：[examples/vscode/](examples/vscode/)
- 分镜截屏清单：[docs/SCREENSHOT-STORYBOARD.md](docs/SCREENSHOT-STORYBOARD.md)
- 开源协议：[LICENSE](LICENSE)（Apache-2.0）

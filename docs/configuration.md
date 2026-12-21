# dsh-lsp-actions 完整配置参考

本页列出 `dsh-lsp-actions` 的全部 16 个配置键与 `servers` 条目路由规则，主 `README.md` 仅展示最常用的 9 个键。

## 全部配置键（16 个）

| 键 | 默认值 | 含义 |
|---|---|---|
| `servers` | `{}` | 命名的语言服务器映射；空表不激活任何内置服务器 |
| `editor.enabled` | `false` | 通过 JSON-RPC stdio 提供编辑器 action 协议（仅限 headless 后端） |
| `editor.requestTimeoutMs` | `60000` | 编辑器协议每次运行的超时预算（毫秒） |
| `editor.diagnosticsCacheMaxFiles` | `64` | 有界 LRU 诊断缓存大小（按文件数） |
| `enableWriteTools` | `false` | 额外注册写入面工具（`lsp_format`、`lsp_rename`、`lsp_code_action`）；不影响 `editor.enabled` 控制的编辑器协议 |
| `maxDiagnostics` | `200` | 每次结果的诊断条数上限 |
| `maxCompletionItems` | `20` | 每次结果的补全项上限 |
| `maxCodeActions` | `50` | 每次结果的代码动作上限 |
| `maxSymbols` | `100` | 符号结果上限 |
| `maxSignatures` | `10` | 签名提示上限 |
| `maxInlayHints` | `200` | 内联提示上限 |
| `maxResultChars` | `16000` | 渲染结果上限（字符数） |
| `maxDocumentBytes` | `4000000` | 文档读取上限（字节数） |
| `timeoutMs` | `60000` | 每次调用的超时预算（毫秒），由官方 timeout 策略执行 |
| `warnOnSeamOverlap` | `true` | 挂载官方 `ctx.lsp` seam 且本插件也配置了 `servers` 时在加载期警告重叠风险；已明确分工时可设为 `false` |
| `disableOwnClient` | `false` | 永不启动本插件自带语言服务器，只使用 `ctx.lsp` seam；旧 seam 无法服务动作工具时返回 `LSP_ACTION_UNAVAILABLE` |

## `servers` 条目与确定性路由

每个 `servers` 条目都是一个 `LspServerEntry`：`command`（可执行文件，加载期在 `PATH` 上解析）与 `extensionToLanguage`（如 `".ts"` → `typescript`）为必填；可选字段包括 `fileGlobs`、`projectMarkers`、`args`、`env`、`initializationOptions`、`configuration`、`formattingOptions`、`maxMessageBytes`、`maxStderrBytes`、`killGraceMs`、`shutdownTimeoutMs`、`diagnosticsSettleMs`、`diagnosticsDebounceMs` 与 `idleTimeoutMs`（`0` 表示常驻，设为正数可在空闲后自动回收进程）。

内置 stdio 客户端按以下优先级确定性路由每个文件：

1. 某条目的 `fileGlobs` 匹配该路径；
2. 从文件所在目录向上走到工作区根，最近的、含有某个条目 `projectMarkers` 所列工程配置文件的目录，且该条目同时映射该文件的扩展名；
3. 按配置顺序，`extensionToLanguage` 映射该扩展名的第一个条目。

```yaml
servers:
  typescript:
    command: typescript-language-server
    args: ["--stdio"]
    extensionToLanguage: { ".ts": typescript, ".tsx": typescriptreact }
    projectMarkers: ["package.json", "tsconfig.json"]
  deno:
    command: deno
    args: ["lsp"]
    extensionToLanguage: { ".ts": typescript, ".tsx": typescriptreact }
    projectMarkers: ["deno.json", "deno.jsonc"]
```

工程标记仅在该扩展名已被若干服务器映射的前提下做区分，向上查找永不越过工作区根；采用 `projectMarkers` 时请移除宽泛的 `fileGlobs`（如 `**/*.ts`），以免被第 1 步提前截走。挂载的 `ctx.lsp` seam provider 自行决定路由。

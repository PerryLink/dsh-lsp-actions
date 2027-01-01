# dsh-lsp-actions 分镜截屏清单（Screenshot Storyboard）

用于补充 GitHub README 与插件市场详情页的高信息密度实拍图，建议统一使用 16:9（`1600×900` 或 `1920×1080`）、清晰等宽字体与高对比度主题，并复用已有素材。

## 现有素材复用盘点

- `docs/assets/dsh-lsp-actions-hero-zh-light.webp` / `dark.webp`（中英文浅/深色 Hero 图，可直接用于首屏）
- `docs/assets/dsh-lsp-actions-flow-v5-light.svg` / `dark.svg`（路由与写入审批架构图，可直接用于架构屏）
- `docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png`（DSH 工具卡片截图）
- `docs/assets/dsh-lsp-actions-demo.gif` / `dsh-lsp-actions-demo.png`（基础演示动图与静态封面）

## 建议补拍的 3 张高价值分镜

### 分镜 1：只读诊断 + 符号定位闭环（零写盘风险）
- **目标文件**：`docs/assets/dsh-lsp-actions-readonly-diag.png`
- **画面内容**：DSH 对话界面中 Agent 并发调用 `lsp_diagnostics` 与 `lsp_symbols`，在 TypeScript 项目中秒级定位类型错误与符号定义行号，界面显示返回体已按 `maxDiagnostics` / `maxResultChars` 规范截断。
- **核心传达**：展示比 `grep` 更精准的语义级定位能力，同时突出默认只读的零风险体验。

### 分镜 2：跨文件 `lsp_rename` 经 `fs/write-intent` 审批放行
- **目标文件**：`docs/assets/dsh-lsp-actions-rename-approval.png`
- **画面内容**：开启 `enableWriteTools: true` 后，Agent 发起 `lsp_rename` 重构一个被 3 个文件引用的符号，画面定格在 DSH `approveEscalation` 审批卡片（展示受影响文件列表与 Diff 预览）。
- **核心传达**：把“受控写入、先审后写、冲突保护”做成最具说服力的视觉锚点。

### 分镜 3：`lsp-actions/v1` 对接 VS Code 编辑器后端
- **目标文件**：`docs/assets/dsh-lsp-actions-vscode-bridge.png`
- **画面内容**：左侧为 VS Code 运行 `examples/vscode/` 扩展并显示 `lsp-actions/v1` stdio 连接就绪；右侧为 DSH 终端实时收到该工作区的 `lsp_inlay_hints` 或 `lsp_signature` 结果。
- **核心传达**：展示“直接借力开发者本机 IDE 语义引擎”的独特差异化能力。

<div align="center">

# dsh-lsp-actions

**面向 DeepSeek Harness 的完整 LSP 動作面外掛：8 個讀寫語言伺服器工具、確定性多專案路由、`lsp-actions/v1` 編輯器協定與零副作用 PATH 探測**

目前版本 `v0.6.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · **繁體中文** · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="dsh-lsp-actions 唯讀併發 lsp_diagnostics 與 lsp_symbols 工具卡片實拍" width="100%">
  <br><sub>真實 DSH Web UI 截圖：<code>lsp_diagnostics</code> 與 <code>lsp_symbols</code> 唯讀工具卡片（已展開入參/出參）</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="dsh-lsp-actions lsp_rename 審批升級卡片" width="100%">
      <br><sub><code>enableWriteTools: true</code> 下 <code>lsp_rename</code> 觸發宿主 <code>approveEscalation</code> 審批卡片（展示權限模式、理由與 Reject / Allow once）</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="dsh-lsp-actions examples/vscode BackendClient 與 lsp-actions/v1 stdio JSON-RPC 往返實拍" width="100%">
      <br><sub>真實 <code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> stdio JSON-RPC 往返與 <code>lsp_inlay_hints</code> / <code>lsp_signature</code> 返回</sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> 相容性：DSH `>=0.4.0-rc.1 <0.5.0-0`（已對齊 `0.4.1-alpha.1` PTC 預設模式：5 個唯讀 `lsp_*` 工具標註 `isConcurrencySafe`） · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · 社群外掛，與 DeepSeek 官方無關
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累計下載量：**31,366**（2026-08-15 至 2026-12-21，npm 官方口徑）
<!-- /automd:npm-downloads -->

## 痛點與定位

官方 `ctx.lsp` 接縫已涵蓋程式碼跳轉與導覽，但 Agent 在真實專案中修改程式碼時，仍需要即時診斷、符號大綱、簽名提示、內聯型別、補全，以及在受控審批下執行格式化、跨檔案重新命名與程式碼修復。`dsh-lsp-actions` 在不與官方接縫衝突的前提下補齊完整 LSP 動作閉環（優先複用 `ctx.lsp`，缺失時自動回退本機 stdio 語言伺服器），並提供凍結版 `lsp-actions/v1` JSON-RPC 編輯器協定（附 `examples/vscode/` 範例）與 `0.6.0` 新增的零副作用 `PATH`/`PATHEXT` 自動探測（`src/path-probe.ts`）。

- **預設唯讀、寫入受控審批**：預設僅註冊 5 個並行安全唯讀工具（`lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints`、`lsp_completion`，皆標註 `isConcurrencySafe`），零外網請求；3 個寫入工具（`lsp_format`、`lsp_rename`、`lsp_code_action`）須顯式啟用 `enableWriteTools: true`，並與官方 `write`/`edit` 共用 `fs/write-intent` 沙箱與 `approveEscalation` 審批鏈。
- **編輯安全與衝突防護**：所有 LSP `WorkspaceEdit` 落盤前皆驗證 `start <= end`、`CRLF` 換行一致性與文件版本，衝突時回傳 `LSP_ACTION_CONFLICT` 拒絕靜默覆寫。
- **確定性多專案路由與 IDE 後端**：依 `fileGlobs` → `projectMarkers` → `extensionToLanguage` 路由多語言伺服器；開啟 `editor.enabled: true` 後暴露 `lsp.actions.list`、`lsp.actions.run`、`lsp.events`，可直接作為外部編輯器後端。

## 架構與資料流

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="dsh-lsp-actions 路由、唯讀診斷與受控寫入審批流架構圖" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **多專案確定性路由與回退**：依 `fileGlobs` → `projectMarkers` → `extensionToLanguage` 選擇語言伺服器，優先對接官方 `ctx.lsp`（可用 `disableOwnClient` 停用自管用戶端），否則按需啟動本機 stdio 語言伺服器並搭配 `src/path-probe.ts` 探測可執行檔。
2. **唯讀查詢與輸出限流**：5 個唯讀工具並行執行，受 `maxDiagnostics`、`maxResultChars`、`maxDocumentBytes` 與 `timeoutMs` 保護，避免超大輸出撐爆上下文。
3. **寫入審批與編輯器協定**：開啟 `enableWriteTools: true` 後，格式化、重新命名與程式碼動作的 `WorkspaceEdit` 經 `fs/write-intent` 與 `approveEscalation` 後寫入磁碟；外部 IDE 可透過 `lsp-actions/v1` stdio JSON-RPC 接入同一動作面。

## 3 分鐘上手

### 1. 安裝外掛

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. 設定至少一個語言伺服器

預設 `servers: {}` 不會啟動任何子行程。在 profile patch 中宣告本機已安裝的語言伺服器（例如 `typescript-language-server`）：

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

### 3. 在會話中驗證診斷與符號

重新啟動 profile 後，讓 Agent 呼叫 `lsp_diagnostics` 檢查 `src/index.ts` 的即時診斷結果，並以 `lsp_symbols` 列出匯出符號。

## 設定

| 設定項 | 預設值 | 說明 |
| --- | --- | --- |
| `servers` | `{}` | 語言伺服器對映表（指令、參數、`fileGlobs`、`projectMarkers`、`extensionToLanguage`）。 |
| `editor.enabled` | `false` | 是否啟用凍結版 `lsp-actions/v1` stdio JSON-RPC 編輯器協定。 |
| `enableWriteTools` | `false` | 是否註冊 `lsp_format`、`lsp_rename`、`lsp_code_action` 三個寫入工具。 |
| `maxDiagnostics` | `200` | 單次 `lsp_diagnostics` 回傳的最大診斷條目數。 |
| `maxResultChars` | `16000` | 單次工具回傳文字的硬字元上限，防止上下文膨脹。 |
| `maxDocumentBytes` | `4000000` | 允許送入語言伺服器的單檔最大位元組數（約 4 MB）。 |
| `timeoutMs` | `60000` | 單次 LSP 請求逾時時間（毫秒）。 |
| `warnOnSeamOverlap` | `true` | 當自配伺服器與官方 `ctx.lsp` 接縫重疊時輸出警告。 |
| `disableOwnClient` | `false` | 停用外掛內建 stdio 用戶端，僅透過官方 `ctx.lsp` 運作。 |

## 工具面與安全邊界

- **5 個預設唯讀工具（`isConcurrencySafe`）**：`lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints`、`lsp_completion`。
- **3 個可選寫入工具（需 `enableWriteTools: true`）**：`lsp_format`、`lsp_rename`、`lsp_code_action`；全部經過 `fs/write-intent` 沙箱與 `approveEscalation`，具 `CRLF` 安全與 `LSP_ACTION_CONFLICT` 檢查。
- **權限與網路邊界**：僅使用本機檔案讀寫與本機語言伺服器子行程，零預設網路請求；`src/path-probe.ts` 執行零副作用 `PATH`/`PATHEXT` 探測，不主動執行未知二進位檔。

## 延伸閱讀與授權條款

- 編輯器協定與範例：[examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- 授權條款：本專案依據 [Apache License 2.0](LICENSE) 開源。

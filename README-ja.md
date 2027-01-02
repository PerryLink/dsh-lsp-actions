<div align="center">

# dsh-lsp-actions

**DeepSeek Harness 向けの完全な LSP アクション面プラグイン：8 つの読み書き言語サーバーツール・決定論的マルチプロジェクトルーティング・`lsp-actions/v1` エディタープロトコル・副作用ゼロの PATH 検出**

現在のバージョン `v0.6.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · **日本語** · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="dsh-lsp-actions 読み取り専用 lsp_diagnostics と lsp_symbols ツールカード" width="100%">
  <br><sub>実機 DSH Web UI：<code>lsp_diagnostics</code>・<code>lsp_symbols</code> 読み取り専用ツールカード（IN/OUT 展開済み）</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="dsh-lsp-actions lsp_rename の approveEscalation 承認カード" width="100%">
      <br><sub><code>lsp_rename</code> の <code>approveEscalation</code> 承認カード（権限モード・理由・Reject / Allow once）</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="dsh-lsp-actions examples/vscode BackendClient と lsp-actions/v1 stdio JSON-RPC 往復" width="100%">
      <br><sub><code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> stdio JSON-RPC 往復と <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> 互換性: DSH `>=0.4.0-rc.1 <0.5.0-0`（`0.4.1-alpha.2` 標準 PTC モード対応：読み取り専用 `lsp_*` ツール 5 種に `isConcurrencySafe` を付与） · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · コミュニティプラグイン（DeepSeek 公式とは無関係）
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 累計ダウンロード数: **31,366**（2026-08-15〜2026-12-21、npm 公式統計）
<!-- /automd:npm-downloads -->

## 課題と位置づけ

公式 `ctx.lsp` シームはコードナビゲーションを担いますが、実コードベースでの編集にはリアルタイム診断、シンボル一覧、シグネチャヘルプ、インレイヒント、補完、さらに承認付きのフォーマット・ファイル横断リネーム・コードアクションが不可欠です。`dsh-lsp-actions` は `ctx.lsp` と競合せず完全な LSP アクションループを補完し（必要時は stdio 言語サーバーへ自動フォールバック）、凍結版 `lsp-actions/v1` JSON-RPC エディタープロトコル（`examples/vscode/` 付き）と `0.6.0` 追加の副作用ゼロ `PATH`/`PATHEXT` 自動検出（`src/path-probe.ts`）を提供します。

- **既定は読み取り専用・書き込みは承認ゲート経由**：既定では並列安全な読み取り専用ツール 5 種（`lsp_diagnostics`・`lsp_symbols`・`lsp_signature`・`lsp_inlay_hints`・`lsp_completion`、すべて `isConcurrencySafe`）のみを登録し外部通信ゼロ。書き込みツール 3 種（`lsp_format`・`lsp_rename`・`lsp_code_action`）は `enableWriteTools: true` が必須で、`fs/write-intent` サンドボックスと `approveEscalation` を共有します。
- **編集整合性と競合保護**：すべての `WorkspaceEdit` は `start <= end`・CRLF 改行保持・ドキュメントバージョンを検証し、並行変更時は `LSP_ACTION_CONFLICT` で安全に拒否します。
- **決定論的ルーティングと IDE バックエンド**：`fileGlobs` → `projectMarkers` → `extensionToLanguage` の順で言語サーバーを決定論的に選択。`editor.enabled: true` で `lsp.actions.list`・`lsp.actions.run`・`lsp.events` を公開します。

## アーキテクチャとデータフロー

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="dsh-lsp-actions のルーティング・読み取り専用診断・承認付き書き込み構成図" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **決定論的ルーティングとフォールバック**：`fileGlobs` → `projectMarkers` → `extensionToLanguage` でサーバーを特定し、利用可能なら `ctx.lsp` に委譲（`disableOwnClient: true` で強制可）、それ以外は `src/path-probe.ts` を活用してローカル stdio 言語サーバーを起動します。
2. **有界な読み取り専用クエリ**：5 種の読み取り専用ツールは `maxDiagnostics`・`maxResultChars`・`maxDocumentBytes`・`timeoutMs` の上限下で並列実行されます。
3. **承認付き書き込みとエディタープロトコル**：`enableWriteTools: true` 時の `WorkspaceEdit` は `fs/write-intent` と `approveEscalation` を通過して書き込まれ、外部 IDE は `lsp-actions/v1` stdio JSON-RPC で同じバックエンドを共有できます。

## 3 分クイックスタート

### 1. プラグインをインストール

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. 言語サーバーを 1 つ以上設定

既定の `servers: {}` ではサブプロセスを起動しません。profile patch にローカルの言語サーバー（例：`typescript-language-server`）を宣言します。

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

### 3. セッションで診断とシンボルを確認

プロファイル再起動後、`lsp_diagnostics` で `src/index.ts` の診断結果を取得し、`lsp_symbols` でエクスポートシンボルを確認してください。

## 設定と構成

| キー | デフォルト | 説明 |
| --- | --- | --- |
| `servers` | `{}` | 言語サーバー定義マップ（`command`、`args`、`fileGlobs`、`projectMarkers`、`extensionToLanguage`）。 |
| `editor.enabled` | `false` | 凍結版 `lsp-actions/v1` stdio JSON-RPC エディタープロトコルを有効化します。 |
| `enableWriteTools` | `false` | 書き込みツール 3 種（`lsp_format`、`lsp_rename`、`lsp_code_action`）を登録します。 |
| `maxDiagnostics` | `200` | 1 回の `lsp_diagnostics` で返す最大診断件数。 |
| `maxResultChars` | `16000` | コンテキスト肥大化を防ぐ 1 応答あたりの最大文字数。 |
| `maxDocumentBytes` | `4000000` | 言語サーバーへ送る単一ファイルの最大バイト数（約 4 MB）。 |
| `timeoutMs` | `60000` | 単一 LSP リクエストのタイムアウト（ミリ秒）。 |
| `warnOnSeamOverlap` | `true` | 設定したサーバーが公式 `ctx.lsp` と重複する場合に警告を出します。 |
| `disableOwnClient` | `false` | 内蔵 stdio クライアントを無効化し、`ctx.lsp` のみを使用します。 |

## ツール面と安全境界

- **既定の読み取り専用ツール 5 種（`isConcurrencySafe`）**：`lsp_diagnostics`、`lsp_symbols`、`lsp_signature`、`lsp_inlay_hints`、`lsp_completion`。
- **任意書き込みツール 3 種（`enableWriteTools: true` 必須）**：`lsp_format`、`lsp_rename`、`lsp_code_action`（`fs/write-intent`・`approveEscalation`・CRLF 保護・`LSP_ACTION_CONFLICT` 付き）。
- **権限とネットワーク境界**：ローカルファイルとローカル言語サーバー子プロセスのみを使用し、既定で外部通信ゼロ。`src/path-probe.ts` は未知のバイナリを実行せずに `PATH`/`PATHEXT` を検査します。

## 関連ドキュメントとライセンス

- エディタープロトコルとサンプル：[examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- ライセンス：[Apache License 2.0](LICENSE) の下で公開されています。

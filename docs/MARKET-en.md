# LSP Actions (`dsh-lsp-actions`)

Full language-server action surface for DeepSeek Harness: 5 concurrency-safe read-only LSP tools by default, 3 opt-in approval-gated write tools, and the `lsp-actions/v1` IDE backend protocol.

## Trust & Resource Footprint

| Dimension | Specification |
| :--- | :--- |
| Model tool overhead | **5 read-only tools** by default (`isConcurrencySafe`); 3 write tools stay off unless `enableWriteTools: true` |
| Zero default processes | `servers: {}` spawns nothing on install; reuses official `ctx.lsp` first before falling back to local stdio servers |
| Write safety | Every `WorkspaceEdit` passes `fs/write-intent` sandbox + `approveEscalation` with `CRLF` and `LSP_ACTION_CONFLICT` checks |
| Permissions & network | Local file access and configured local language servers only—**zero outbound network requests**, side-effect-free `PATH` probing |
| Routing | Deterministic multi-project routing (`fileGlobs` → `projectMarkers` → `extensionToLanguage`) |

![dsh-lsp-actions tool card preview](docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png)

## Why Full LSP Actions Matter in Real Codebases

- **Real compiler diagnostics instead of guessing**: Query live diagnostics, document symbols, signature help, inlay hints, and completions with hard caps (`maxDiagnostics: 200`, `maxResultChars: 16000`) to protect context windows.
- **Controlled, conflict-safe refactoring**: Opt into `lsp_format`, `lsp_rename`, and `lsp_code_action` via `enableWriteTools: true`. Before touching disk, every edit checks `start <= end`, `CRLF` consistency, and document version snapshots—returning `LSP_ACTION_CONFLICT` on concurrent changes instead of silently overwriting.
- **IDE backend ready**: Enable `editor.enabled: true` to expose the frozen `lsp-actions/v1` stdio JSON-RPC protocol (`lsp.actions.list`, `lsp.actions.run`, `lsp.events`) for external editors like VS Code.

![dsh-lsp-actions routing, diagnostics, and approval-gated write architecture](docs/assets/dsh-lsp-actions-flow-v5-light.svg)

## Quick Install

### Option 1: DSH Official Market (Recommended)

Open **Discover** in DeepSeek Harness, search for `dsh-lsp-actions` or `LSP Actions`, click **Install**, and restart the host when prompted.

### Option 2: CLI

```bash
dsh plugin --profile web add dsh-lsp-actions
```

## Minimal Configuration

Declare at least one locally installed language server (such as `typescript-language-server`) in your profile patch:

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

Restart the profile and ask your agent to run `lsp_diagnostics` or `lsp_symbols` on a source file.

## Tool Surface

- **5 default read-only tools (`isConcurrencySafe`)**: `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`.
- **3 opt-in write tools (`enableWriteTools: true`)**: `lsp_format`, `lsp_rename`, `lsp_code_action`.

## Core Configuration

| Key | Default | Description |
| :--- | :--- | :--- |
| `servers` | `{}` | Language server definitions (command, args, `fileGlobs`, `projectMarkers`, `extensionToLanguage`) |
| `enableWriteTools` | `false` | Enable `lsp_format`, `lsp_rename`, and `lsp_code_action` |
| `editor.enabled` | `false` | Expose frozen `lsp-actions/v1` stdio JSON-RPC editor protocol |
| `maxDiagnostics` | `200` | Maximum diagnostics returned per `lsp_diagnostics` call |
| `maxResultChars` | `16000` | Hard character cap on tool responses |
| `maxDocumentBytes` | `4000000` | Max file size (~4 MB) sent to language servers |
| `timeoutMs` | `60000` | Per-request LSP timeout (ms) |
| `disableOwnClient` | `false` | Disable built-in stdio client and rely exclusively on official `ctx.lsp` |

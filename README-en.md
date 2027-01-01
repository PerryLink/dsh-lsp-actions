<div align="center">

# dsh-lsp-actions

**Complete LSP action surface for DeepSeek Harness: 8 read/write language-server tools, deterministic multi-project routing, `lsp-actions/v1` editor protocol, and zero-side-effect PATH probing**

Current version `v0.6.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · **English** · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="dsh-lsp-actions read-only lsp_diagnostics and lsp_symbols tool cards real capture" width="100%">
  <br><sub>Real DSH Web UI capture: read-only <code>lsp_diagnostics</code> and <code>lsp_symbols</code> tool cards with IN/OUT expanded</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="dsh-lsp-actions lsp_rename approveEscalation card" width="100%">
      <br><sub><code>lsp_rename</code> triggering host <code>approveEscalation</code> card (requested mode, justification, and Reject / Allow once)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="dsh-lsp-actions examples/vscode BackendClient and lsp-actions/v1 stdio JSON-RPC bridge" width="100%">
      <br><sub>Real <code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> stdio JSON-RPC round trip with <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> Compatibility: DSH `>=0.4.0-rc.1 <0.5.0-0` (aligned with `0.4.1-alpha.1` default PTC mode: 5 read-only `lsp_*` tools marked `isConcurrencySafe`) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · Community plugin, not affiliated with DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Cumulative npm downloads: **31,366** (2026-08-15 to 2026-12-21, official npm stats)
<!-- /automd:npm-downloads -->

## Problem & Positioning

While the official `ctx.lsp` seam handles code navigation, editing real codebases reliably also requires live diagnostics, document symbols, signature help, inlay hints, completions, and approval-gated formatting, cross-file renames, and code actions. `dsh-lsp-actions` complements `ctx.lsp` without conflict (falling back to a managed stdio language server when needed), adds the frozen `lsp-actions/v1` JSON-RPC editor protocol (with `examples/vscode/`), and—since `0.6.0`—includes zero-side-effect `PATH`/`PATHEXT` language server auto-probing (`src/path-probe.ts`).

- **Read-only by default, approval-gated writes**: Registers 5 concurrency-safe read-only tools by default (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`, all `isConcurrencySafe`) with zero network egress; the 3 write tools (`lsp_format`, `lsp_rename`, `lsp_code_action`) require `enableWriteTools: true` and share the `fs/write-intent` sandbox and `approveEscalation` gate with built-in `write`/`edit`.
- **Edit integrity & conflict protection**: Every `WorkspaceEdit` is validated for `start <= end`, CRLF line-ending preservation, and document version alignment, failing safely with `LSP_ACTION_CONFLICT` on concurrent edits.
- **Deterministic multi-project routing & IDE backend**: Routes files via `fileGlobs` → `projectMarkers` → `extensionToLanguage`; enabling `editor.enabled: true` exposes `lsp.actions.list`, `lsp.actions.run`, and `lsp.events` for external editors.

## Architecture & Data Flow

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="dsh-lsp-actions routing, read-only diagnostics, and gated write approval architecture diagram" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **Deterministic routing & fallback**: Matches each file via `fileGlobs` → `projectMarkers` → `extensionToLanguage`, delegating to `ctx.lsp` when available (or exclusively when `disableOwnClient: true`) and spawning local stdio servers on demand with `src/path-probe.ts` discovery.
2. **Bounded read-only queries**: The 5 read-only tools run concurrently within `maxDiagnostics`, `maxResultChars`, `maxDocumentBytes`, and `timeoutMs` guardrails to protect model context.
3. **Gated writes & editor protocol**: With `enableWriteTools: true`, `WorkspaceEdit` patches from format/rename/code actions pass `fs/write-intent` and `approveEscalation` before touching disk; external IDEs share the same backend over `lsp-actions/v1` stdio JSON-RPC.

## Quick Start in 3 Minutes

### 1. Install the plugin

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Configure at least one language server

With default `servers: {}`, no subprocesses are spawned. Declare a locally installed language server (such as `typescript-language-server`) in your profile patch:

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

### 3. Verify diagnostics and symbols in a session

Restart the profile and ask the agent to run `lsp_diagnostics` on `src/index.ts` and list exported symbols with `lsp_symbols`.

## Configuration

| Key | Default | Description |
| --- | --- | --- |
| `servers` | `{}` | Language server map (`command`, `args`, `fileGlobs`, `projectMarkers`, `extensionToLanguage`). |
| `editor.enabled` | `false` | Enables the frozen `lsp-actions/v1` stdio JSON-RPC editor protocol. |
| `enableWriteTools` | `false` | Registers the 3 write tools: `lsp_format`, `lsp_rename`, and `lsp_code_action`. |
| `maxDiagnostics` | `200` | Maximum diagnostics returned per `lsp_diagnostics` call. |
| `maxResultChars` | `16000` | Hard character limit per tool response to prevent context bloat. |
| `maxDocumentBytes` | `4000000` | Maximum file size in bytes sent to a language server (~4 MB). |
| `timeoutMs` | `60000` | Per-request LSP timeout in milliseconds. |
| `warnOnSeamOverlap` | `true` | Emits a warning when configured servers overlap with official `ctx.lsp`. |
| `disableOwnClient` | `false` | Disables the bundled stdio client and relies strictly on `ctx.lsp`. |

## Tool Surface & Safety Boundaries

- **5 default read-only tools (`isConcurrencySafe`)**: `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`.
- **3 opt-in write tools (`enableWriteTools: true`)**: `lsp_format`, `lsp_rename`, `lsp_code_action`, routed through `fs/write-intent` and `approveEscalation` with CRLF-safe edits and `LSP_ACTION_CONFLICT` guards.
- **Permissions & network**: Local filesystem reads/gated writes and local language-server subprocesses only, with zero default network egress; `src/path-probe.ts` inspects `PATH`/`PATHEXT` without spawning unknown binaries.

## Further Reading & License

- Editor protocol & example: [examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- License: Released under the [Apache License 2.0](LICENSE).

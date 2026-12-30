# dsh-lsp-actions

**Let your agent write and fix code against real language servers — diagnostics, formatting, completion, code actions, symbols, signature help, inlay hints, and rename in one action surface.**

[简体中文](README.md) · [English](README-en.md) · [Quick Start](#quick-start) · [Configuration](#configuration) · [FAQ](#faq)

[![npm](https://img.shields.io/npm/v/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-lsp-actions/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-lsp-actions/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE) [![npm downloads](https://img.shields.io/npm/dm/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-lsp-actions?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-lsp-actions?ref=badge)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verified `0.1.2-rc.1` through `0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Community plugin, unaffiliated with DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm total downloads: **31,366** (2026-08-15 to 2026-12-21, [official API](https://api.npmjs.org/downloads/point/2026-08-15:2026-12-21/dsh-lsp-actions); raw npm count incl. CI/mirrors/bots)
<!-- /automd:npm-downloads -->

![dsh-lsp-actions real tool-result card](docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png)

*Real screenshot (2026-12-13, DSH `dsh-v0.3.0-rc.1`): Web UI rendering `lsp_diagnostics` results returned by a real stdio language server (1 Error, 1 Warning, 1 Information), alongside read-only `lsp_code_action` and `lsp_completion` calls in the same turn.*

## Overview

`dsh-lsp-actions` provides the LSP action surface for DeepSeek Harness. While the official `ctx.lsp` seam handles navigation, this plugin completes the action loop with eight `lsp_*` tools plus a frozen JSON-RPC editor action protocol (`lsp.actions.*` / `lsp-actions/v1`) so editors like VS Code can treat it as an IDE backend; since `0.6.0`, it also supports zero-side-effect `PATH`/`PATHEXT` language server auto-discovery (`src/path-probe.ts`).

By default only five read-only tools are registered and the plugin makes zero network requests. Write-capable tools are opt-in behind `enableWriteTools: true` and share the exact `fs/write-intent` sandbox and approval pipeline used by official `write` and `edit`.

## Quick Start

### 1. Install

```sh
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Configure at Least One Language Server

The default `servers: {}` spawns nothing. Add a language server already installed on your `PATH` (for example `typescript-language-server`) in your profile patch:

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

### 3. Verify Diagnostics in a Session

Restart the profile and ask the agent to inspect a source file:

> Run `lsp_diagnostics` on `src/index.ts` and list any errors or warnings.

## Core Capabilities

- **Eight LSP Action Tools**: Five read-only tools registered by default (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`) and three write-capable tools gated behind `enableWriteTools: true` (`lsp_format`, `lsp_rename`, `lsp_code_action`).
- **Official `ctx.lsp` Seam First**: Resolves `ctx.lsp` per invocation via the `ActionRunner` provider interface and falls back to the built-in stdio language-server client when no seam provider handles the file.
- **Deterministic Multi-Project Routing**: Matches files in order by `fileGlobs` → nearest ancestor `projectMarkers` → `extensionToLanguage`, letting Node and Deno apps in the same monorepo route `.ts` files to their respective servers without fragile path rules.
- **Sandbox & Conflict Protection**: All writes pass through `fs/write-intent` and the active sandbox policy; stale disk reads, overlapping edits, or out-of-workspace paths fail with `LSP_ACTION_CONFLICT` instead of silently overwriting files.
- **Frozen Editor Action Protocol (`lsp-actions/v1`)**: When `editor.enabled: true` on a headless backend, exposes `lsp.actions.list`, `lsp.actions.run`, and `lsp.events` over JSON-RPC stdio with 12 stable error codes and a UI-only VS Code extension under `examples/vscode/`.

## How It Works

![dsh-lsp-actions workflow](docs/assets/dsh-lsp-actions-flow-v5-light.svg)

Each tool or editor-protocol call validates workspace boundaries and sandbox permissions first, then asks `ActionRunner` to dispatch to `ctx.lsp` or lazily spawn the matching built-in stdio language server. Outputs are bounded by item count, character limit, document byte limit, and timeout budget. Before any write hits disk, all affected files are pre-checked for conflicts and routed through `fs/write-intent`.

## Commands, Tools, and UI

| Surface | Kind | Default | Purpose |
|---|---|---|---|
| `lsp_diagnostics` | Read Tool | Enabled | Fetch current diagnostics (severity, range, message, source) for a file |
| `lsp_symbols` | Read Tool | Enabled | Query document or workspace symbols |
| `lsp_signature` | Read Tool | Enabled | Fetch function signature help at a position |
| `lsp_inlay_hints` | Read Tool | Enabled | Fetch type and parameter inlay hints for a range |
| `lsp_completion` | Read Tool | Enabled | Fetch completion candidates at a cursor position |
| `lsp_format` | Write Tool | Opt-in (`enableWriteTools: true`) | Format a document and write via `fs/write-intent` |
| `lsp_rename` | Write Tool | Opt-in (`enableWriteTools: true`) | Rename a symbol across files with pre-write conflict checks |
| `lsp_code_action` | Read/Write Tool | Opt-in (`enableWriteTools: true`) | List or apply quick fixes and refactorings from the language server |
| `lsp.actions.*` / `lsp.events` | JSON-RPC Protocol | Opt-in (`editor.enabled: true`) | Frozen `lsp-actions/v1` protocol for external editors such as `examples/vscode/` |

## Configuration

The nine most common keys are listed below; see [docs/configuration.md](docs/configuration.md) for all 16 keys and `LspServerEntry` routing details.

| Key | Default | Meaning |
|---|---|---|
| `servers` | `{}` | Named language servers; empty map spawns no built-in servers |
| `editor.enabled` | `false` | Serve the JSON-RPC stdio editor action protocol (headless backends only) |
| `enableWriteTools` | `false` | Register write-capable tools (`lsp_format`, `lsp_rename`, `lsp_code_action`); does not affect `editor.enabled` |
| `maxDiagnostics` | `200` | Maximum diagnostics returned per call |
| `maxResultChars` | `16000` | Maximum rendered characters per result |
| `maxDocumentBytes` | `4000000` | Maximum file size read in bytes |
| `timeoutMs` | `60000` | Per-call timeout budget in milliseconds enforced by the host timeout policy |
| `warnOnSeamOverlap` | `true` | Warn at load time when both `ctx.lsp` and local `servers` are configured |
| `disableOwnClient` | `false` | Never spawn built-in servers; rely exclusively on `ctx.lsp` |

## Security Boundaries, Permissions, and Limitations

- **Declared Permissions**: `fs:read`, `fs:write`, `subprocess:spawn`, `network:none`. The plugin makes zero network calls; see [PRIVACY.md](PRIVACY.md).
- **Read-Only & Escalation Guardrails**: Write tools fail immediately with `LSP_ACTION_READ_ONLY` in read-only sessions before contacting any language server; broader permissions require `approveEscalation` and fail closed with `LSP_ACTION_APPROVAL_UNAVAILABLE` when no approver is present.
- **Conflict Pre-Check**: Disk changes after read, overlapping edits, or paths outside the workspace fail loudly with `LSP_ACTION_CONFLICT`; `lsp_rename` validates every target file before the first write.
- **No Bundled Server Binaries**: Language servers (such as `typescript-language-server`, `pyright-langserver`, `rust-analyzer`, or `deno`) must be installed on your host `PATH`.

## Compatibility

| Dimension | Requirement |
|---|---|
| DeepSeek Harness | `>=0.4.0-rc.1 <0.5.0-0` (verified `0.1.2-rc.1` through `0.4.0-rc.1`) |
| Node.js | `>=24.9.0 <25 || >=26.13.1` |
| Peer Dependencies | `@deepseek-ai/dsh-fs`, `@deepseek-ai/dsh-llm`, `@deepseek-ai/dsh-sandbox`, `@deepseek-ai/dsh-subprocess`, `@deepseek-ai/dsh-tools` |
| Lifecycle | Transactional profile-bundle install, activates on host restart, supports `dispose` subprocess cleanup |

## Extensions and Advanced Usage

- **Monorepo Routing with `projectMarkers`**: Pair `extensionToLanguage` with `projectMarkers` (such as `package.json` vs. `deno.json`) so multiple runtimes share `.ts` files cleanly; see [docs/configuration.md](docs/configuration.md).
- **VS Code Example Client**: `examples/vscode/` ships a UI-only VS Code extension speaking `lsp.actions.*` directly to this plugin.
- **Idle Process Reclamation**: Set a positive `idleTimeoutMs` on any `servers` entry to reap idle language-server processes automatically (default `0` keeps them warm).

## FAQ

### What happens with the default `servers: {}`? Does it fail silently?

No. The five read-only tools still register, and any call with neither a matching server entry nor a `ctx.lsp` seam provider fails loudly with `LSP_ACTION_UNAVAILABLE`. Because the seam is resolved per call, mounting `ctx.lsp` later works without reloading.

### Can write tools bypass the sandbox or approval prompts?

No. Write tools only register when `enableWriteTools: true` and always go through the `fs/write-intent` waterfall, sandbox policy, and `approveEscalation`, failing closed when no approver exists.

### Will a file modified after reading get overwritten?

No. Disk drift, overlapping edits, or out-of-workspace targets trigger `LSP_ACTION_CONFLICT`, and `lsp_rename` pre-checks every affected file before the first write.

### Does it collide with other plugins' tools, events, or UI slots?

No. Every tool is namespaced under `lsp_`, no service keys, client slots, or `webServer` routes are registered, and the shared `fs/write-intent` listener always delegates via `next()`.

## Ecosystem and Interoperability

- Interoperates cleanly with the official `ctx.lsp` seam (`warnOnSeamOverlap` and `disableOwnClient` control overlap behavior).
- Pairs well with [dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind) and [dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck) for safe refactors and verification.
- See all 99 plugins in the family at [docs/family.md](docs/family.md).

## Development and License

Canonical repository: [PerryLink/dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions) ([Gitee mirror](https://gitee.com/perrylink/dsh-lsp-actions)). Report issues at [Issues](https://github.com/PerryLink/dsh-lsp-actions/issues).

```sh
pnpm run check
pnpm run check:readmes
```

License: [Apache-2.0](LICENSE).

<!-- automd:footer -->
<!-- /automd:footer -->

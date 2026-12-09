# DSH LSP Actions — VS Code integration example

This extension is the UI half of `dsh-lsp-actions`. The plugin backend serves every LSP capability over the editor action protocol (JSON-RPC); the extension only renders diagnostics, quick fixes and the connect/disconnect commands.

## Install from the release

1. Download `dsh-lsp-actions-vscode-0.3.0.vsix` from the [v0.5.26 release asset](https://github.com/PerryLink/dsh-lsp-actions/releases/download/v0.5.26/dsh-lsp-actions-vscode-0.3.0.vsix).
2. `code --install-extension dsh-lsp-actions-vscode-0.3.0.vsix`
3. Start the backend in `examples/vscode/backend` and run **DSH: Connect to the editor backend**.

The extension is not published to the Visual Studio Marketplace yet; the VSIX is the supported distribution channel.

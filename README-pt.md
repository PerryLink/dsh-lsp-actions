<div align="center">

# dsh-lsp-actions

**Superfície completa de ações LSP para o DeepSeek Harness: 8 ferramentas de leitura/gravação sobre servidores de linguagem, roteamento determinístico multiprojero, protocolo de editor `lsp-actions/v1` e sondagem PATH sem efeitos colaterais**

Versão atual `v0.6.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · **Português** · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="Cartões reais de lsp_diagnostics e lsp_symbols na DSH Web UI" width="100%">
  <br><sub>Captura real da DSH Web UI: cartões somente leitura <code>lsp_diagnostics</code> e <code>lsp_symbols</code> com IN/OUT expandidos</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="Cartão approveEscalation para lsp_rename" width="100%">
      <br><sub>Cartão <code>approveEscalation</code> de <code>lsp_rename</code> (modo solicitado, justificativa e Reject / Allow once)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="Ponte stdio JSON-RPC lsp-actions/v1 com examples/vscode BackendClient" width="100%">
      <br><sub>Comunicação real <code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> e retornos <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> Compatibilidade: DSH `>=0.4.0-rc.1 <0.5.0-0` (alinhado ao modo PTC padrão da `0.4.1-alpha.2`: 5 ferramentas `lsp_*` somente leitura marcadas com `isConcurrencySafe`) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · Plugin comunitário, sem vínculo oficial com a DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **31,366** (2026-08-15 a 2026-12-21, estatísticas oficiais do npm)
<!-- /automd:npm-downloads -->

## Problema e posicionamento

Embora a interface oficial `ctx.lsp` cubra a navegação de código, alterar repositórios reais com segurança exige diagnósticos em tempo real, símbolos, ajuda de assinatura, inlay hints, autocompletar e ações de escrita controladas como formatação, renomeação entre arquivos e code actions. O `dsh-lsp-actions` complementa o `ctx.lsp` sem conflitos (com fallback automático para servidores de linguagem stdio locais), inclui o protocolo JSON-RPC congelado `lsp-actions/v1` (`examples/vscode/`) e, desde a `0.6.0`, traz sondagem `PATH`/`PATHEXT` sem efeitos colaterais (`src/path-probe.ts`).

- **Somente leitura por padrão, gravação sob aprovação**: Registra por padrão 5 ferramentas concorrentes somente leitura (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`, todas `isConcurrencySafe`) com zero tráfego de rede; as 3 ferramentas de escrita (`lsp_format`, `lsp_rename`, `lsp_code_action`) exigem `enableWriteTools: true` e compartilham o sandbox `fs/write-intent` e `approveEscalation`.
- **Integridade de edição e proteção contra conflitos**: Todo `WorkspaceEdit` valida `start <= end`, quebras de linha CRLF e versão do documento, retornando `LSP_ACTION_CONFLICT` em edições concorrentes.
- **Roteamento determinístico e backend IDE**: Roteia arquivos via `fileGlobs` → `projectMarkers` → `extensionToLanguage`; com `editor.enabled: true` expõe `lsp.actions.list`, `lsp.actions.run` e `lsp.events` para editores externos.

## Arquitetura e fluxo de dados

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="Diagrama de roteamento, diagnósticos somente leitura e aprovação de escrita do dsh-lsp-actions" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **Roteamento determinístico e fallback**: Seleciona o servidor por `fileGlobs` → `projectMarkers` → `extensionToLanguage`, delegando ao `ctx.lsp` quando disponível (`disableOwnClient: true` para forçar) ou iniciando servidores stdio locais com descoberta por `src/path-probe.ts`.
2. **Consultas somente leitura delimitadas**: As 5 ferramentas somente leitura rodam em paralelo dentro dos limites `maxDiagnostics`, `maxResultChars`, `maxDocumentBytes` e `timeoutMs`.
3. **Escrita aprovada e protocolo de editor**: Com `enableWriteTools: true`, patches `WorkspaceEdit` passam por `fs/write-intent` e `approveEscalation`; IDEs externos compartilham o mesmo backend via `lsp-actions/v1` stdio JSON-RPC.

## Início rápido em 3 minutos

### 1. Instalar o plugin

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Configurar pelo menos um servidor de linguagem

Com `servers: {}` padrão nenhum subprocesso é iniciado. Declare um servidor local instalado (ex.: `typescript-language-server`) no patch do perfil:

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

### 3. Verificar diagnósticos e símbolos em uma sessão

Reinicie o perfil e peça ao agente para executar `lsp_diagnostics` em `src/index.ts` e listar símbolos exportados com `lsp_symbols`.

## Configuração

| Chave | Padrão | Descrição |
| --- | --- | --- |
| `servers` | `{}` | Mapa de servidores de linguagem (`command`, `args`, `fileGlobs`, `projectMarkers`, `extensionToLanguage`). |
| `editor.enabled` | `false` | Ativa o protocolo de editor stdio JSON-RPC congelado `lsp-actions/v1`. |
| `enableWriteTools` | `false` | Registra as 3 ferramentas de escrita: `lsp_format`, `lsp_rename` e `lsp_code_action`. |
| `maxDiagnostics` | `200` | Máximo de diagnósticos retornados por chamada a `lsp_diagnostics`. |
| `maxResultChars` | `16000` | Limite rígido de caracteres por resposta para evitar inflar o contexto. |
| `maxDocumentBytes` | `4000000` | Tamanho máximo de arquivo enviado ao servidor de linguagem (~4 MB). |
| `timeoutMs` | `60000` | Tempo limite por requisição LSP (em milissegundos). |
| `warnOnSeamOverlap` | `true` | Emite aviso quando servidores configurados se sobrepõem ao `ctx.lsp`. |
| `disableOwnClient` | `false` | Desativa o cliente stdio embutido e depende apenas do `ctx.lsp`. |

## Superfície de ferramentas e limites de segurança

- **5 ferramentas somente leitura padrão (`isConcurrencySafe`)**: `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`.
- **3 ferramentas de escrita opcionais (`enableWriteTools: true`)**: `lsp_format`, `lsp_rename`, `lsp_code_action` (via `fs/write-intent` e `approveEscalation`, com segurança CRLF e `LSP_ACTION_CONFLICT`).
- **Permissões e rede**: Apenas leitura/escrita local controlada e subprocessos locais de servidores de linguagem, zero tráfego de rede padrão; `src/path-probe.ts` inspeciona `PATH`/`PATHEXT` sem executar binários desconhecidos.

## Leitura complementar e licença

- Protocolo de editor e exemplo: [examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- Licença: Distribuído sob a [Apache License 2.0](LICENSE).

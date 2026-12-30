# dsh-lsp-actions

**Permita que seu agente escreva e corrija código contra servidores de linguagem reais — diagnósticos, formatação, completação, ações de código, símbolos, ajuda de assinatura, dicas inline e renomeação em uma única superfície de ação.**

[简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md) · [Início rápido](#início-rápido) · [Configuração](#configuração) · [Perguntas frequentes](#perguntas-frequentes)

[![npm](https://img.shields.io/npm/v/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-lsp-actions/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-lsp-actions/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE) [![npm downloads](https://img.shields.io/npm/dm/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-lsp-actions?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-lsp-actions?ref=badge)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verificado `0.1.2-rc.1` a `0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Plugin comunitário, sem afiliação com a DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Downloads acumulados no npm: **31,366** (2026-08-15 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-15:2026-12-21/dsh-lsp-actions); contagem bruta do npm incl. CI/espelhos/bots)
<!-- /automd:npm-downloads -->

![dsh-lsp-actions real tool-result card](docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png)

*Captura real (2026-12-13, DSH `dsh-v0.3.0-rc.1`): Web UI renderizando resultados de `lsp_diagnostics` retornados por um servidor de linguagem stdio real (1 Error, 1 Warning, 1 Information), junto com chamadas somente leitura de `lsp_code_action` e `lsp_completion` no mesmo turno.*

## Visão geral

`dsh-lsp-actions` fornece a superfície de ações LSP para o DeepSeek Harness. Enquanto a costura oficial `ctx.lsp` cuida da navegação, este plugin completa o ciclo de ações com oito ferramentas `lsp_*` mais um protocolo JSON-RPC congelado de ações de editor (`lsp.actions.*` / `lsp-actions/v1`) para que editores como o VS Code o utilizem como backend IDE; desde `0.6.0`, inclui autodescoberta sem efeitos colaterais em `PATH`/`PATHEXT` (`src/path-probe.ts`).

Por padrão, apenas cinco ferramentas somente leitura são registradas e o plugin faz zero requisições de rede. Ferramentas com escrita são opt-in via `enableWriteTools: true` e compartilham exatamente o mesmo sandbox `fs/write-intent` e pipeline de aprovação usados por `write` e `edit` oficiais.

## Início rápido

### 1. Instalar

```sh
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Configurar pelo menos um servidor de linguagem

O padrão `servers: {}` não inicia nenhum servidor. Adicione um servidor de linguagem já instalado no seu `PATH` (por exemplo `typescript-language-server`) no patch do perfil:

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

### 3. Verificar diagnósticos em uma sessão

Reinicie o perfil e peça ao agente para inspecionar um arquivo-fonte:

> Run `lsp_diagnostics` on `src/index.ts` and list any errors or warnings.

## Recursos principais

- **Oito ferramentas de ação LSP**: Cinco ferramentas somente leitura registradas por padrão (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`) e três ferramentas com escrita habilitadas por `enableWriteTools: true` (`lsp_format`, `lsp_rename`, `lsp_code_action`).
- **Prioridade à costura oficial `ctx.lsp`**: Resolve `ctx.lsp` a cada invocação via interface de provedor `ActionRunner` e recorre ao cliente stdio embutido quando nenhum provedor da costura atende o arquivo.
- **Roteamento determinístico em multiprojets**: Combina arquivos na ordem `fileGlobs` → `projectMarkers` do ancestral mais próximo → `extensionToLanguage`, permitindo que apps Node e Deno no mesmo monorepo roteiem arquivos `.ts` para seus respectivos servidores sem regras frágeis de caminho.
- **Proteção de sandbox e conflitos**: Todas as escritas passam por `fs/write-intent` e pela política ativa de sandbox; leituras desatualizadas em disco, edições sobrepostas ou caminhos fora do workspace falham com `LSP_ACTION_CONFLICT` em vez de sobrescrever silenciosamente.
- **Protocolo congelado de ações de editor (`lsp-actions/v1`)**: Com `editor.enabled: true` em um backend headless, expõe `lsp.actions.list`, `lsp.actions.run` e `lsp.events` via JSON-RPC stdio com 12 códigos de erro estáveis e uma extensão VS Code somente UI em `examples/vscode/`.

## Como funciona

![dsh-lsp-actions workflow](docs/assets/dsh-lsp-actions-flow-v5-light.svg)

Cada chamada de ferramenta ou protocolo de editor valida primeiro os limites do workspace e as permissões de sandbox, depois pede ao `ActionRunner` para despachar para `ctx.lsp` ou iniciar sob demanda o servidor stdio embutido correspondente. As saídas são limitadas por quantidade de itens, limite de caracteres, bytes do documento e tempo limite. Antes de qualquer escrita no disco, todos os arquivos afetados são pré-verificados contra conflitos e roteados por `fs/write-intent`.

## Comandos, ferramentas e interface

| Superfície | Tipo | Padrão | Finalidade |
|---|---|---|---|
| `lsp_diagnostics` | Ferramenta leitura | Ativada | Busca diagnósticos atuais (severidade, intervalo, mensagem, origem) de um arquivo |
| `lsp_symbols` | Ferramenta leitura | Ativada | Consulta símbolos de documento ou workspace |
| `lsp_signature` | Ferramenta leitura | Ativada | Busca ajuda de assinatura de função em uma posição |
| `lsp_inlay_hints` | Ferramenta leitura | Ativada | Busca dicas inline de tipos e parâmetros em um intervalo |
| `lsp_completion` | Ferramenta leitura | Ativada | Busca candidatos de completação na posição do cursor |
| `lsp_format` | Ferramenta escrita | Opt-in (`enableWriteTools: true`) | Formata um documento e grava via `fs/write-intent` |
| `lsp_rename` | Ferramenta escrita | Opt-in (`enableWriteTools: true`) | Renomeia um símbolo entre arquivos com pré-checagem de conflitos |
| `lsp_code_action` | Leitura/escrita | Opt-in (`enableWriteTools: true`) | Lista ou aplica correções rápidas e refatorações do servidor de linguagem |
| `lsp.actions.*` / `lsp.events` | Protocolo JSON-RPC | Opt-in (`editor.enabled: true`) | Protocolo congelado `lsp-actions/v1` para editores externos como `examples/vscode/` |

## Configuração

As nove chaves mais comuns estão listadas abaixo; veja [docs/configuration.md](docs/configuration.md) para todas as 16 chaves e detalhes de roteamento de `LspServerEntry`.

| Chave | Padrão | Significado |
|---|---|---|
| `servers` | `{}` | Servidores de linguagem nomeados; mapa vazio não inicia servidores embutidos |
| `editor.enabled` | `false` | Serve o protocolo JSON-RPC stdio de ações de editor (somente backends headless) |
| `enableWriteTools` | `false` | Registra ferramentas com escrita (`lsp_format`, `lsp_rename`, `lsp_code_action`); não afeta `editor.enabled` |
| `maxDiagnostics` | `200` | Máximo de diagnósticos retornados por chamada |
| `maxResultChars` | `16000` | Máximo de caracteres renderizados por resultado |
| `maxDocumentBytes` | `4000000` | Tamanho máximo de arquivo lido em bytes |
| `timeoutMs` | `60000` | Orçamento de timeout por chamada em ms aplicado pela política do host |
| `warnOnSeamOverlap` | `true` | Avisa ao carregar quando `ctx.lsp` e `servers` locais estão configurados |
| `disableOwnClient` | `false` | Nunca inicia servidores embutidos; depende exclusivamente de `ctx.lsp` |

## Limites de segurança, permissões e limitações

- **Permissões declaradas**: `fs:read`, `fs:write`, `subprocess:spawn`, `network:none`. O plugin faz zero chamadas de rede; veja [PRIVACY.md](PRIVACY.md).
- **Barreiras de somente leitura e escalonamento**: Ferramentas de escrita falham imediatamente com `LSP_ACTION_READ_ONLY` em sessões somente leitura antes de contatar qualquer servidor; permissões ampliadas exigem `approveEscalation` e falham fechado com `LSP_ACTION_APPROVAL_UNAVAILABLE` quando não há aprovador.
- **Pré-checagem de conflitos**: Alterações no disco após leitura, edições sobrepostas ou caminhos fora do workspace falham explicitamente com `LSP_ACTION_CONFLICT`; `lsp_rename` valida cada arquivo-alvo antes da primeira escrita.
- **Sem binários de servidor embutidos**: Servidores de linguagem (como `typescript-language-server`, `pyright-langserver`, `rust-analyzer` ou `deno`) devem estar instalados no `PATH` do host.

## Compatibilidade

| Dimensão | Requisito |
|---|---|
| DeepSeek Harness | `>=0.4.0-rc.1 <0.5.0-0` (verificado `0.1.2-rc.1` a `0.4.0-rc.1`) |
| Node.js | `>=24.9.0 <25 || >=26.13.1` |
| Dependências peer | `@deepseek-ai/dsh-fs`, `@deepseek-ai/dsh-llm`, `@deepseek-ai/dsh-sandbox`, `@deepseek-ai/dsh-subprocess`, `@deepseek-ai/dsh-tools` |
| Ciclo de vida | Instalação transacional de bundle de perfil, ativa ao reiniciar o host, suporta limpeza de subprocessos `dispose` |

## Extensões e uso avançado

- **Roteamento em monorepo com `projectMarkers`**: Combine `extensionToLanguage` com `projectMarkers` (como `package.json` vs. `deno.json`) para vários runtimes compartilharem arquivos `.ts` sem conflito; veja [docs/configuration.md](docs/configuration.md).
- **Cliente de exemplo para VS Code**: `examples/vscode/` inclui uma extensão VS Code somente UI falando `lsp.actions.*` diretamente com este plugin.
- **Reaproveitamento de processos ociosos**: Defina um `idleTimeoutMs` positivo em qualquer entrada de `servers` para encerrar processos ociosos automaticamente (padrão `0` mantém aquecidos).

## Perguntas frequentes

### O que acontece com o padrão `servers: {}`? Ele falha silenciosamente?

Não. As cinco ferramentas somente leitura continuam registradas, e qualquer chamada sem entrada de servidor correspondente nem provedor `ctx.lsp` falha explicitamente com `LSP_ACTION_UNAVAILABLE`. Como a costura é resolvida por chamada, montar `ctx.lsp` depois funciona sem recarregar.

### Ferramentas de escrita podem contornar o sandbox ou prompts de aprovação?

Não. Ferramentas de escrita só são registradas com `enableWriteTools: true` e sempre passam pela cascata `fs/write-intent`, política de sandbox e `approveEscalation`, falhando fechado quando não há aprovador.

### Um arquivo modificado após a leitura pode ser sobrescrito?

Não. Alterações no disco, edições sobrepostas ou destinos fora do workspace disparam `LSP_ACTION_CONFLICT`, e `lsp_rename` pré-verifica cada arquivo afetado antes da primeira escrita.

### Ele entra em conflito com ferramentas, eventos ou slots de UI de outros plugins?

Não. Toda ferramenta tem o prefixo `lsp_`, nenhuma chave de serviço, slot de cliente ou rota `webServer` é registrada, e o listener compartilhado `fs/write-intent` sempre delega via `next()`.

## Ecossistema e interoperabilidade

- Interopera de forma limpa com a costura oficial `ctx.lsp` (`warnOnSeamOverlap` e `disableOwnClient` controlam o comportamento de sobreposição).
- Combina bem com [dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind) e [dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck) para refatorações seguras e verificação.
- Veja todos os 99 plugins da família em [docs/family.md](docs/family.md).

## Desenvolvimento e licença

Repositório canônico: [PerryLink/dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions) ([espelho Gitee](https://gitee.com/perrylink/dsh-lsp-actions)). Reporte problemas em [Issues](https://github.com/PerryLink/dsh-lsp-actions/issues).

```sh
pnpm run check
pnpm run check:readmes
```

Licença: [Apache-2.0](LICENSE).

<!-- automd:footer -->
<!-- /automd:footer -->

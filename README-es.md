<div align="center">

# dsh-lsp-actions

**Superficie completa de acciones LSP para DeepSeek Harness: 8 herramientas de lectura/escritura sobre servidores de lenguaje, enrutamiento determinista multiproyecto, protocolo de editor `lsp-actions/v1` y detección PATH sin efectos secundarios**

Versión actual `v0.6.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · **Español** · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="Tarjetas reales de lsp_diagnostics y lsp_symbols en DSH Web UI" width="100%">
  <br><sub>Captura real de DSH Web UI: tarjetas de solo lectura <code>lsp_diagnostics</code> y <code>lsp_symbols</code> con IN/OUT expandidos</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="Tarjeta approveEscalation de lsp_rename" width="100%">
      <br><sub>Tarjeta <code>approveEscalation</code> de <code>lsp_rename</code> (modo solicitado, justificación y Reject / Allow once)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="Puente stdio JSON-RPC lsp-actions/v1 con examples/vscode BackendClient" width="100%">
      <br><sub>Ida y vuelta real <code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> y salidas <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> Compatibilidad: DSH `>=0.4.0-rc.1 <0.5.0-0` (alineado con el modo PTC predeterminado de `0.4.1-alpha.1`: 5 herramientas `lsp_*` de solo lectura marcadas con `isConcurrencySafe`) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · Plugin comunitario, no afiliado a DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **31,366** (2026-08-15 a 2026-12-21, estadísticas oficiales de npm)
<!-- /automd:npm-downloads -->

## Problema y posicionamiento

Aunque la interfaz oficial `ctx.lsp` cubre la navegación de código, editar bases de código reales con fiabilidad exige diagnósticos en vivo, símbolos, ayuda de firmas, pistas en línea, autocompletado y acciones de escritura controladas como formateo, renombrado entre archivos y correcciones rápidas. `dsh-lsp-actions` complementa `ctx.lsp` sin conflictos (con respaldo automático a servidores de lenguaje stdio locales), añade el protocolo JSON-RPC congelado `lsp-actions/v1` (`examples/vscode/`) y, desde `0.6.0`, incluye autodetección `PATH`/`PATHEXT` sin efectos secundarios (`src/path-probe.ts`).

- **Solo lectura por defecto, escritura bajo aprobación**: Registra por defecto 5 herramientas concurrentes de solo lectura (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`, todas `isConcurrencySafe`) sin tráfico de red; las 3 herramientas de escritura (`lsp_format`, `lsp_rename`, `lsp_code_action`) exigen `enableWriteTools: true` y comparten el sandbox `fs/write-intent` y `approveEscalation`.
- **Integridad de edición y protección contra conflictos**: Cada `WorkspaceEdit` valida `start <= end`, saltos de línea CRLF y versión del documento, devolviendo `LSP_ACTION_CONFLICT` ante ediciones concurrentes.
- **Enrutamiento determinista y backend IDE**: Enruta archivos según `fileGlobs` → `projectMarkers` → `extensionToLanguage`; con `editor.enabled: true` expone `lsp.actions.list`, `lsp.actions.run` y `lsp.events` para editores externos.

## Arquitectura y flujo de datos

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="Diagrama de enrutamiento, diagnósticos de solo lectura y aprobación de escritura de dsh-lsp-actions" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **Enrutamiento determinista y respaldo**: Selecciona el servidor por `fileGlobs` → `projectMarkers` → `extensionToLanguage`, delegando en `ctx.lsp` cuando existe (`disableOwnClient: true` para forzarlo) o iniciando servidores stdio locales con ayuda de `src/path-probe.ts`.
2. **Consultas de solo lectura acotadas**: Las 5 herramientas de solo lectura se ejecutan en paralelo bajo los límites `maxDiagnostics`, `maxResultChars`, `maxDocumentBytes` y `timeoutMs`.
3. **Escritura aprobada y protocolo de editor**: Con `enableWriteTools: true`, los parches `WorkspaceEdit` pasan por `fs/write-intent` y `approveEscalation`; los IDE externos comparten el mismo backend por `lsp-actions/v1` stdio JSON-RPC.

## Inicio rápido en 3 minutos

### 1. Instalar el plugin

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Configurar al menos un servidor de lenguaje

Con `servers: {}` por defecto no se inicia ningún subproceso. Declara un servidor local instalado (por ejemplo `typescript-language-server`) en el parche del perfil:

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

### 3. Verificar diagnósticos y símbolos en una sesión

Reinicia el perfil y pide al agente que ejecute `lsp_diagnostics` sobre `src/index.ts` y liste símbolos exportados con `lsp_symbols`.

## Configuración

| Clave | Predeterminado | Descripción |
| --- | --- | --- |
| `servers` | `{}` | Mapa de servidores de lenguaje (`command`, `args`, `fileGlobs`, `projectMarkers`, `extensionToLanguage`). |
| `editor.enabled` | `false` | Activa el protocolo de editor stdio JSON-RPC congelado `lsp-actions/v1`. |
| `enableWriteTools` | `false` | Registra las 3 herramientas de escritura: `lsp_format`, `lsp_rename` y `lsp_code_action`. |
| `maxDiagnostics` | `200` | Número máximo de diagnósticos devueltos por llamada a `lsp_diagnostics`. |
| `maxResultChars` | `16000` | Límite estricto de caracteres por respuesta para evitar inflar el contexto. |
| `maxDocumentBytes` | `4000000` | Tamaño máximo de archivo enviado al servidor de lenguaje (~4 MB). |
| `timeoutMs` | `60000` | Tiempo de espera máximo por solicitud LSP (en milisegundos). |
| `warnOnSeamOverlap` | `true` | Emite una advertencia si los servidores configurados se solapan con `ctx.lsp`. |
| `disableOwnClient` | `false` | Desactiva el cliente stdio integrado y depende exclusivamente de `ctx.lsp`. |

## Herramientas y límites de seguridad

- **5 herramientas de solo lectura por defecto (`isConcurrencySafe`)**: `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`.
- **3 herramientas de escritura opcionales (`enableWriteTools: true`)**: `lsp_format`, `lsp_rename`, `lsp_code_action` (a través de `fs/write-intent` y `approveEscalation`, con seguridad CRLF y `LSP_ACTION_CONFLICT`).
- **Permisos y red**: Solo lectura/escritura local controlada y subprocesos locales de servidores de lenguaje, cero tráfico saliente por defecto; `src/path-probe.ts` inspecciona `PATH`/`PATHEXT` sin ejecutar binarios desconocidos.

## Lecturas adicionales y licencia

- Protocolo de editor y ejemplo: [examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- Licencia: Distribuido bajo [Apache License 2.0](LICENSE).

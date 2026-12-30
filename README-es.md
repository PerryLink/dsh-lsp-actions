# dsh-lsp-actions

**Permite que tu agente escriba y corrija código contra servidores de lenguaje reales: diagnósticos, formateo, autocompletado, acciones de código, símbolos, ayuda de firmas, pistas integradas y renombrado en una sola superficie de acción.**

[简体中文](README.md) · [English](README-en.md) · [Español](README-es.md) · [Português](README-pt.md) · [हिन्दी](README-hi.md) · [Inicio rápido](#inicio-rápido) · [Configuración](#configuración) · [Preguntas frecuentes](#preguntas-frecuentes)

[![npm](https://img.shields.io/npm/v/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![CI](https://img.shields.io/github/actions/workflow/status/PerryLink/dsh-lsp-actions/ci.yml?branch=main&label=CI&style=flat-square&labelColor=2B3245)](https://github.com/PerryLink/dsh-lsp-actions/actions/workflows/ci.yml) [![License](https://img.shields.io/badge/license-Apache--2.0-3366CC?style=flat-square&labelColor=2B3245)](LICENSE) [![npm downloads](https://img.shields.io/npm/dm/dsh-lsp-actions?style=flat-square&labelColor=2B3245&color=CB3837)](https://www.npmjs.com/package/dsh-lsp-actions) [![dshfind](https://dshfind.com/api/badge/PerryLink/dsh-lsp-actions?metric=downloads)](https://dshfind.com/plugins/PerryLink/dsh-lsp-actions?ref=badge)

<!-- automd:compat -->
DSH `>=0.4.0-rc.1 <0.5.0-0` (verificado `0.1.2-rc.1` hasta `0.4.0-rc.1`) · Node `^24.22.3 || >=26.13.1` · Apache-2.0 · Plugin comunitario, sin afiliación con DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Descargas acumuladas en npm: **31,366** (2026-08-15 a 2026-12-21, [API oficial](https://api.npmjs.org/downloads/point/2026-08-15:2026-12-21/dsh-lsp-actions); conteo bruto de npm incl. CI/espejos/bots)
<!-- /automd:npm-downloads -->

![dsh-lsp-actions real tool-result card](docs/assets/dsh-lsp-actions-tool-card-2026-12-13.png)

*Captura real (2026-12-13, DSH `dsh-v0.3.0-rc.1`): la interfaz Web muestra resultados de `lsp_diagnostics` devueltos por un servidor de lenguaje stdio real (1 Error, 1 Warning, 1 Information), junto con llamadas de solo lectura a `lsp_code_action` y `lsp_completion` en el mismo turno.*

## Descripción general

`dsh-lsp-actions` proporciona la superficie de acciones LSP para DeepSeek Harness. Mientras la costura oficial `ctx.lsp` maneja la navegación, este plugin completa el ciclo de acciones con ocho herramientas `lsp_*` más un protocolo JSON-RPC congelado de acciones de editor (`lsp.actions.*` / `lsp-actions/v1`) para que editores como VS Code puedan tratarlo como un backend IDE; desde `0.6.0`, incorpora autodetección de servidores LSP sin efectos secundarios en `PATH`/`PATHEXT` (`src/path-probe.ts`).

Por defecto solo se registran cinco herramientas de solo lectura y el plugin hace cero solicitudes de red. Las herramientas con escritura se activan opcionalmente mediante `enableWriteTools: true` y comparten exactamente el mismo sandbox `fs/write-intent` y canal de aprobación que los comandos oficiales `write` y `edit`.

## Inicio rápido

### 1. Instalar

```sh
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Configurar al menos un servidor de lenguaje

El valor predeterminado `servers: {}` no lanza ningún proceso. Añade un servidor de lenguaje ya instalado en tu `PATH` (por ejemplo `typescript-language-server`) en tu parche de perfil:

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

### 3. Verificar diagnósticos en una sesión

Reinicia el perfil y pide al agente que inspeccione un archivo fuente:

> Run `lsp_diagnostics` on `src/index.ts` and list any errors or warnings.

## Capacidades principales

- **Ocho herramientas de acciones LSP**: Cinco herramientas de solo lectura registradas por defecto (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`) y tres herramientas con escritura habilitadas tras `enableWriteTools: true` (`lsp_format`, `lsp_rename`, `lsp_code_action`).
- **Prioridad a la costura oficial `ctx.lsp`**: Resuelve `ctx.lsp` en cada invocación mediante la interfaz de proveedor `ActionRunner` y recurre al cliente stdio integrado cuando ningún proveedor de costura atiende el archivo.
- **Enrutamiento multiproyecto determinista**: Empareja archivos en orden por `fileGlobs` → `projectMarkers` del ancestro más cercano → `extensionToLanguage`, permitiendo que aplicaciones Node y Deno en el mismo monorepo enruten archivos `.ts` a sus respectivos servidores sin reglas de ruta frágiles.
- **Protección de sandbox y conflictos**: Todas las escrituras pasan por `fs/write-intent` y la política de sandbox activa; lecturas obsoletas en disco, ediciones solapadas o rutas fuera del espacio de trabajo fallan con `LSP_ACTION_CONFLICT` en lugar de sobrescribir archivos silenciosamente.
- **Protocolo congelado de acciones de editor (`lsp-actions/v1`)**: Cuando `editor.enabled: true` en un backend headless, expone `lsp.actions.list`, `lsp.actions.run` y `lsp.events` sobre JSON-RPC stdio con 12 códigos de error estables y una extensión de VS Code solo UI en `examples/vscode/`.

## Cómo funciona

![dsh-lsp-actions workflow](docs/assets/dsh-lsp-actions-flow-v5-light.svg)

Cada llamada de herramienta o protocolo de editor valida primero los límites del espacio de trabajo y los permisos de sandbox, y luego pide a `ActionRunner` que despache a `ctx.lsp` o lance bajo demanda el servidor de lenguaje stdio integrado correspondiente. Las salidas se acotan por número de elementos, límite de caracteres, bytes de documento y presupuesto de tiempo. Antes de que cualquier escritura llegue a disco, todos los archivos afectados se verifican por conflictos y pasan por `fs/write-intent`.

## Comandos, herramientas e interfaz

| Superficie | Tipo | Predeterminado | Propósito |
|---|---|---|---|
| `lsp_diagnostics` | Herramienta lectura | Activada | Obtiene diagnósticos actuales (gravedad, rango, mensaje, origen) de un archivo |
| `lsp_symbols` | Herramienta lectura | Activada | Consulta símbolos de documento o de espacio de trabajo |
| `lsp_signature` | Herramienta lectura | Activada | Obtiene ayuda de firma de función en una posición |
| `lsp_inlay_hints` | Herramienta lectura | Activada | Obtiene pistas integradas de tipos y parámetros para un rango |
| `lsp_completion` | Herramienta lectura | Activada | Obtiene candidatos de autocompletado en la posición del cursor |
| `lsp_format` | Herramienta escritura | Opcional (`enableWriteTools: true`) | Formatea un documento y escribe mediante `fs/write-intent` |
| `lsp_rename` | Herramienta escritura | Opcional (`enableWriteTools: true`) | Renombra un símbolo entre archivos con verificación previa de conflictos |
| `lsp_code_action` | Lectura/escritura | Opcional (`enableWriteTools: true`) | Lista o aplica correcciones rápidas y refactorizaciones del servidor de lenguaje |
| `lsp.actions.*` / `lsp.events` | Protocolo JSON-RPC | Opcional (`editor.enabled: true`) | Protocolo congelado `lsp-actions/v1` para editores externos como `examples/vscode/` |

## Configuración

Las nueve claves más comunes se muestran abajo; consulta [docs/configuration.md](docs/configuration.md) para las 16 claves y detalles de enrutamiento de `LspServerEntry`.

| Clave | Predeterminado | Significado |
|---|---|---|
| `servers` | `{}` | Servidores de lenguaje con nombre; mapa vacío no lanza servidores integrados |
| `editor.enabled` | `false` | Sirve el protocolo JSON-RPC stdio de acciones de editor (solo backends headless) |
| `enableWriteTools` | `false` | Registra herramientas con escritura (`lsp_format`, `lsp_rename`, `lsp_code_action`); no afecta `editor.enabled` |
| `maxDiagnostics` | `200` | Máximo de diagnósticos devueltos por llamada |
| `maxResultChars` | `16000` | Máximo de caracteres renderizados por resultado |
| `maxDocumentBytes` | `4000000` | Tamaño máximo de archivo leído en bytes |
| `timeoutMs` | `60000` | Presupuesto de tiempo por llamada en ms aplicado por la política de timeout del host |
| `warnOnSeamOverlap` | `true` | Advierte al cargar cuando están configurados tanto `ctx.lsp` como `servers` locales |
| `disableOwnClient` | `false` | Nunca lanzar servidores integrados; depender exclusivamente de `ctx.lsp` |

## Límites de seguridad, permisos y limitaciones

- **Permisos declarados**: `fs:read`, `fs:write`, `subprocess:spawn`, `network:none`. El plugin hace cero llamadas de red; consulta [PRIVACY.md](PRIVACY.md).
- **Barreras de solo lectura y escalado**: Las herramientas de escritura fallan de inmediato con `LSP_ACTION_READ_ONLY` en sesiones de solo lectura antes de contactar ningún servidor; permisos mayores requieren `approveEscalation` y fallan de forma cerrada con `LSP_ACTION_APPROVAL_UNAVAILABLE` si no hay aprobador.
- **Verificación previa de conflictos**: Cambios en disco tras la lectura, ediciones solapadas o rutas fuera del espacio de trabajo fallan explícitamente con `LSP_ACTION_CONFLICT`; `lsp_rename` valida cada archivo objetivo antes de la primera escritura.
- **Sin binarios de servidor incluidos**: Los servidores de lenguaje (como `typescript-language-server`, `pyright-langserver`, `rust-analyzer` o `deno`) deben estar instalados en el `PATH` del host.

## Compatibilidad

| Dimensión | Requisito |
|---|---|
| DeepSeek Harness | `>=0.4.0-rc.1 <0.5.0-0` (verificado `0.1.2-rc.1` hasta `0.4.0-rc.1`) |
| Node.js | `>=24.9.0 <25 || >=26.13.1` |
| Dependencias peer | `@deepseek-ai/dsh-fs`, `@deepseek-ai/dsh-llm`, `@deepseek-ai/dsh-sandbox`, `@deepseek-ai/dsh-subprocess`, `@deepseek-ai/dsh-tools` |
| Ciclo de vida | Instalación transaccional de paquete de perfil, se activa al reiniciar el host, admite limpieza de subprocesos `dispose` |

## Extensiones y uso avanzado

- **Enrutamiento en monorepo con `projectMarkers`**: Combina `extensionToLanguage` con `projectMarkers` (como `package.json` frente a `deno.json`) para que múltiples runtimes compartan archivos `.ts` limpiamente; consulta [docs/configuration.md](docs/configuration.md).
- **Cliente de ejemplo para VS Code**: `examples/vscode/` incluye una extensión de VS Code solo UI que habla `lsp.actions.*` directamente con este plugin.
- **Recuperación de procesos inactivos**: Define un `idleTimeoutMs` positivo en cualquier entrada de `servers` para cerrar automáticamente procesos inactivos (el predeterminado `0` los mantiene activos).

## Preguntas frecuentes

### ¿Qué ocurre con el valor predeterminado `servers: {}`? ¿Falla en silencio?

No. Las cinco herramientas de solo lectura siguen registrándose, y cualquier llamada sin una entrada de servidor coincidente ni proveedor de costura `ctx.lsp` falla explícitamente con `LSP_ACTION_UNAVAILABLE`. Como la costura se resuelve por llamada, montar `ctx.lsp` después funciona sin recargar.

### ¿Pueden las herramientas de escritura eludir el sandbox o las aprobaciones?

No. Las herramientas de escritura solo se registran cuando `enableWriteTools: true` y siempre pasan por la cascada `fs/write-intent`, la política de sandbox y `approveEscalation`, fallando de forma cerrada cuando no existe aprobador.

### ¿Se sobrescribirá un archivo modificado después de leerlo?

No. La deriva en disco, las ediciones solapadas o los destinos fuera del espacio de trabajo activan `LSP_ACTION_CONFLICT`, y `lsp_rename` comprueba previamente cada archivo afectado antes de la primera escritura.

### ¿Colisiona con herramientas, eventos o slots de UI de otros plugins?

No. Cada herramienta lleva el prefijo `lsp_`, no se registran claves de servicio, slots de cliente ni rutas `webServer`, y el listener compartido `fs/write-intent` siempre delega mediante `next()`.

## Ecosistema e interoperabilidad

- Interopera limpiamente con la costura oficial `ctx.lsp` (`warnOnSeamOverlap` y `disableOwnClient` controlan el solapamiento).
- Se complementa bien con [dsh-checkpoint-rewind](https://github.com/PerryLink/dsh-checkpoint-rewind) y [dsh-doublecheck](https://github.com/PerryLink/dsh-doublecheck) para refactorizaciones seguras y verificación.
- Consulta los 99 plugins de la familia en [docs/family.md](docs/family.md).

## Desarrollo y licencia

Repositorio canónico: [PerryLink/dsh-lsp-actions](https://github.com/PerryLink/dsh-lsp-actions) ([espejo Gitee](https://gitee.com/perrylink/dsh-lsp-actions)). Reporta problemas en [Issues](https://github.com/PerryLink/dsh-lsp-actions/issues).

```sh
pnpm run check
pnpm run check:readmes
```

Licencia: [Apache-2.0](LICENSE).

<!-- automd:footer -->
<!-- /automd:footer -->

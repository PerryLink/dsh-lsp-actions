<div align="center">

# dsh-lsp-actions

**Полная поверхность LSP-действий для DeepSeek Harness: 8 инструментов чтения/записи языковых серверов, детерминированная маршрутизация мультипроектов, протокол редактора `lsp-actions/v1` и поиск PATH без побочных эффектов**

Текущая версия `v0.6.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · **Русский**

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="Реальные карточки lsp_diagnostics и lsp_symbols в DSH Web UI" width="100%">
  <br><sub>Реальный DSH Web UI: карточки только для чтения <code>lsp_diagnostics</code> и <code>lsp_symbols</code> (раскрыты IN/OUT)</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="Карточка approveEscalation для lsp_rename" width="100%">
      <br><sub>Карточка подтверждения <code>approveEscalation</code> для <code>lsp_rename</code> (режим, обоснование и Reject / Allow once)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="Обмен examples/vscode BackendClient с lsp-actions/v1 stdio JSON-RPC" width="100%">
      <br><sub>Реальный обмен <code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> stdio JSON-RPC и ответы <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> Совместимость: DSH `>=0.4.0-rc.1 <0.5.0-0` (согласовано с режимом PTC по умолчанию `0.4.1-alpha.2`: 5 инструментов чтения `lsp_*` помечены `isConcurrencySafe`) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · Плагин сообщества, не связан с DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Суммарные загрузки npm: **31,366** (2026-08-15 — 2026-12-21, официальная статистика npm)
<!-- /automd:npm-downloads -->

## Проблема и позиционирование

Официальный интерфейс `ctx.lsp` решает задачи навигации по коду, однако для надёжного редактирования реальных кодовых баз нужны диагностика в реальном времени, символы, подсказки сигнатур, inlay hints, автодополнение, а также форматирование, переименование и действия с кодом под контролем подтверждений. `dsh-lsp-actions` дополняет `ctx.lsp` без конфликтов (с автоматическим откатом на локальные stdio языковые серверы), добавляет замороженный JSON-RPC протокол редактора `lsp-actions/v1` (`examples/vscode/`) и с `0.6.0` включает автопоиск `PATH`/`PATHEXT` без побочных эффектов (`src/path-probe.ts`).

- **Только чтение по умолчанию, запись с подтверждением**: По умолчанию регистрируются 5 потокобезопасных инструментов чтения (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`, все `isConcurrencySafe`) без сетевого трафика; 3 инструмента записи (`lsp_format`, `lsp_rename`, `lsp_code_action`) требуют `enableWriteTools: true` и используют песочницу `fs/write-intent` и `approveEscalation`.
- **Целостность правок и защита от конфликтов**: Каждый `WorkspaceEdit` проверяет `start <= end`, сохранение переводов строк CRLF и версию документа, безопасно отклоняя параллельные правки с `LSP_ACTION_CONFLICT`.
- **Детерминированная маршрутизация и IDE-бэкенд**: Маршрутизирует файлы по `fileGlobs` → `projectMarkers` → `extensionToLanguage`; при `editor.enabled: true` предоставляет внешним редакторам `lsp.actions.list`, `lsp.actions.run` и `lsp.events`.

## Архитектура и поток данных

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="Схема маршрутизации, диагностики только для чтения и подтверждаемой записи dsh-lsp-actions" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **Детерминированная маршрутизация и резерв**: Выбирает сервер по `fileGlobs` → `projectMarkers` → `extensionToLanguage`, делегирует `ctx.lsp` при наличии (`disableOwnClient: true` — строго через `ctx.lsp`) или запускает локальные stdio-серверы с обнаружением через `src/path-probe.ts`.
2. **Ограниченные запросы чтения**: 5 инструментов чтения работают параллельно в пределах `maxDiagnostics`, `maxResultChars`, `maxDocumentBytes` и `timeoutMs`.
3. **Подтверждаемая запись и протокол редактора**: При `enableWriteTools: true` патчи `WorkspaceEdit` проходят `fs/write-intent` и `approveEscalation`; внешние IDE подключаются к тому же бэкенду по `lsp-actions/v1` stdio JSON-RPC.

## Быстрый старт за 3 минуты

### 1. Установите плагин

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Настройте хотя бы один языковой сервер

При значении по умолчанию `servers: {}` подпроцессы не запускаются. Укажите локально установленный сервер (например, `typescript-language-server`) в патче профиля:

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

### 3. Проверьте диагностику и символы в сессии

Перезапустите профиль и попросите агента выполнить `lsp_diagnostics` для `src/index.ts` и вывести экспортируемые символы с помощью `lsp_symbols`.

## Конфигурация

| Ключ | По умолчанию | Описание |
| --- | --- | --- |
| `servers` | `{}` | Карта языковых серверов (`command`, `args`, `fileGlobs`, `projectMarkers`, `extensionToLanguage`). |
| `editor.enabled` | `false` | Включает замороженный stdio JSON-RPC протокол редактора `lsp-actions/v1`. |
| `enableWriteTools` | `false` | Регистрирует 3 инструмента записи: `lsp_format`, `lsp_rename` и `lsp_code_action`. |
| `maxDiagnostics` | `200` | Максимум записей диагностики за один вызов `lsp_diagnostics`. |
| `maxResultChars` | `16000` | Жёсткий лимит символов в ответе инструмента для защиты контекста. |
| `maxDocumentBytes` | `4000000` | Максимальный размер файла в байтах для передачи языковому серверу (~4 МБ). |
| `timeoutMs` | `60000` | Таймаут одного LSP-запроса (в миллисекундах). |
| `warnOnSeamOverlap` | `true` | Предупреждает, если настроенные серверы пересекаются с официальным `ctx.lsp`. |
| `disableOwnClient` | `false` | Отключает встроенный stdio-клиент и использует только `ctx.lsp`. |

## Инструменты и границы безопасности

- **5 инструментов чтения по умолчанию (`isConcurrencySafe`)**: `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`.
- **3 опциональных инструмента записи (`enableWriteTools: true`)**: `lsp_format`, `lsp_rename`, `lsp_code_action` (через `fs/write-intent` и `approveEscalation`, с защитой CRLF и `LSP_ACTION_CONFLICT`).
- **Права и сеть**: Только локальная файловая система и локальные процессы языковых серверов, нулевой исходящий сетевой трафик по умолчанию; `src/path-probe.ts` проверяет `PATH`/`PATHEXT`, не запуская неизвестные бинарные файлы.

## Дополнительные материалы и лицензия

- Протокол редактора и пример: [examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- Лицензия: Распространяется под [Apache License 2.0](LICENSE).

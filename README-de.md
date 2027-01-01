<div align="center">

# dsh-lsp-actions

**Vollständige LSP-Aktionsfläche für DeepSeek Harness: 8 Lese-/Schreib-Sprachserver-Tools, deterministisches Multi-Projekt-Routing, `lsp-actions/v1`-Editor-Protokoll und nebenwirkungsfreie PATH-Erkennung**

Aktuelle Version `v0.6.1` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · **Deutsch** · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="Echte Tool-Karten für lsp_diagnostics und lsp_symbols in der DSH Web UI" width="100%">
  <br><sub>Echte DSH Web UI: schreibgeschützte Tool-Karten <code>lsp_diagnostics</code> und <code>lsp_symbols</code> (IN/OUT aufgeklappt)</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="approveEscalation-Karte für lsp_rename" width="100%">
      <br><sub>Host-Freigabekarte <code>approveEscalation</code> für <code>lsp_rename</code> (Modus, Begründung und Reject / Allow once)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="lsp-actions/v1 stdio JSON-RPC Bridge mit examples/vscode BackendClient" width="100%">
      <br><sub>Echter <code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> stdio-JSON-RPC-Roundtrip und <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> Kompatibilität: DSH `>=0.4.0-rc.1 <0.5.0-0` (abgestimmt auf `0.4.1-alpha.1` Standard-PTC-Modus: 5 schreibgeschützte `lsp_*`-Tools mit `isConcurrencySafe`) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · Community-Plugin, nicht mit DeepSeek verbunden
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Kumulierte npm-Downloads: **31,366** (2026-08-15 bis 2026-12-21, offizielle npm-Statistik)
<!-- /automd:npm-downloads -->

## Problemstellung & Positionierung

Während die offizielle `ctx.lsp`-Schnittstelle Code-Navigation abdeckt, erfordern verlässliche Änderungen an realen Codebasen zusätzlich Live-Diagnosen, Symbole, Signaturhilfe, Inlay-Hints, Vervollständigungen sowie genehmigungspflichtiges Formatieren, dateiübergreifendes Umbenennen und Code-Aktionen. `dsh-lsp-actions` ergänzt `ctx.lsp` konfliktfrei (mit automatischem Fallback auf lokale stdio-Sprachserver), liefert das eingefrorene JSON-RPC-Protokoll `lsp-actions/v1` (`examples/vscode/`) und seit `0.6.0` eine nebenwirkungsfreie `PATH`/`PATHEXT`-Erkennung (`src/path-probe.ts`).

- **Standardmäßig lesend, Schreiben nur mit Genehmigung**: Registriert standardmäßig 5 nebenläufigkeitssichere Lese-Tools (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`, alle `isConcurrencySafe`) ohne Netzwerkzugriff; die 3 Schreib-Tools (`lsp_format`, `lsp_rename`, `lsp_code_action`) erfordern `enableWriteTools: true` und nutzen `fs/write-intent`-Sandbox sowie `approveEscalation`.
- **Bearbeitungsintegrität & Konfliktschutz**: Jeder `WorkspaceEdit` prüft `start <= end`, CRLF-Zeilenenden und Dokumentversionen und lehnt parallele Konflikte sicher mit `LSP_ACTION_CONFLICT` ab.
- **Deterministisches Routing & IDE-Backend**: Routet Dateien über `fileGlobs` → `projectMarkers` → `extensionToLanguage`; mit `editor.enabled: true` stehen externen Editoren `lsp.actions.list`, `lsp.actions.run` und `lsp.events` bereit.

## Architektur & Datenfluss

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="dsh-lsp-actions Diagramm für Routing, Lese-Diagnosen und genehmigte Schreibvorgänge" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **Deterministisches Routing & Fallback**: Wählt den Server nach `fileGlobs` → `projectMarkers` → `extensionToLanguage`, delegiert bei Verfügbarkeit an `ctx.lsp` (`disableOwnClient: true` erzwingt dies) oder startet lokale stdio-Server mithilfe von `src/path-probe.ts`.
2. **Begrenzte Leseabfragen**: Die 5 Lese-Tools laufen parallel innerhalb der Schutzgrenzen `maxDiagnostics`, `maxResultChars`, `maxDocumentBytes` und `timeoutMs`.
3. **Genehmigtes Schreiben & Editor-Protokoll**: Mit `enableWriteTools: true` durchlaufen `WorkspaceEdit`-Patches `fs/write-intent` und `approveEscalation`; externe IDEs verbinden sich über `lsp-actions/v1` stdio JSON-RPC.

## Schnellstart in 3 Minuten

### 1. Plugin installieren

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Mindestens einen Sprachserver konfigurieren

Mit dem Standard `servers: {}` werden keine Kindprozesse gestartet. Deklarieren Sie einen lokal installierten Sprachserver (z. B. `typescript-language-server`) im Profil-Patch:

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

### 3. Diagnosen und Symbole in einer Sitzung prüfen

Profil neu starten und den Agenten bitten, `lsp_diagnostics` auf `src/index.ts` auszuführen und exportierte Symbole mit `lsp_symbols` aufzulisten.

## Konfiguration

| Schlüssel | Standard | Beschreibung |
| --- | --- | --- |
| `servers` | `{}` | Sprachserver-Zuordnung (`command`, `args`, `fileGlobs`, `projectMarkers`, `extensionToLanguage`). |
| `editor.enabled` | `false` | Aktiviert das eingefrorene `lsp-actions/v1` stdio JSON-RPC-Editor-Protokoll. |
| `enableWriteTools` | `false` | Registriert die 3 Schreib-Tools: `lsp_format`, `lsp_rename` und `lsp_code_action`. |
| `maxDiagnostics` | `200` | Maximale Diagnoseeinträge pro `lsp_diagnostics`-Aufruf. |
| `maxResultChars` | `16000` | Harte Zeichengrenze pro Tool-Antwort gegen Kontextaufblähung. |
| `maxDocumentBytes` | `4000000` | Maximale Dateigröße in Bytes für den Sprachserver (~4 MB). |
| `timeoutMs` | `60000` | Zeitlimit pro LSP-Anfrage in Millisekunden. |
| `warnOnSeamOverlap` | `true` | Warnt, wenn konfigurierte Server sich mit `ctx.lsp` überschneiden. |
| `disableOwnClient` | `false` | Deaktiviert den integrierten stdio-Client und nutzt ausschließlich `ctx.lsp`. |

## Tool-Fläche & Sicherheitsgrenzen

- **5 Standard-Lese-Tools (`isConcurrencySafe`)**: `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`.
- **3 optionale Schreib-Tools (`enableWriteTools: true`)**: `lsp_format`, `lsp_rename`, `lsp_code_action` (über `fs/write-intent` und `approveEscalation`, mit CRLF-Schutz und `LSP_ACTION_CONFLICT`).
- **Berechtigungen & Netzwerk**: Nur lokales Dateisystem und lokale Sprachserver-Kindprozesse, null Standard-Netzwerkverkehr; `src/path-probe.ts` prüft `PATH`/`PATHEXT`, ohne unbekannte Binärdateien auszuführen.

## Weiterführende Dokumente & Lizenz

- Editor-Protokoll & Beispiel: [examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- Lizenz: Veröffentlicht unter [Apache License 2.0](LICENSE).

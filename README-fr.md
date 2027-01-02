<div align="center">

# dsh-lsp-actions

**Surface d'actions LSP complète pour DeepSeek Harness : 8 outils lecture/écriture sur serveurs de langage, routage déterministe multi-projets, protocole éditeur `lsp-actions/v1` et détection PATH sans effet de bord**

Version actuelle `v0.6.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · **Français** · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="Cartes réelles lsp_diagnostics et lsp_symbols dans DSH Web UI" width="100%">
  <br><sub>Capture réelle de DSH Web UI : cartes en lecture seule <code>lsp_diagnostics</code> et <code>lsp_symbols</code> (IN/OUT dépliés)</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="Carte approveEscalation pour lsp_rename" width="100%">
      <br><sub>Carte <code>approveEscalation</code> pour <code>lsp_rename</code> (mode demandé, justification et Reject / Allow once)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="Pont stdio JSON-RPC lsp-actions/v1 avec examples/vscode BackendClient" width="100%">
      <br><sub>Échange réel <code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> et retours <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> Compatibilité : DSH `>=0.4.0-rc.1 <0.5.0-0` (aligné sur le mode PTC par défaut de `0.4.1-alpha.2` : 5 outils `lsp_*` en lecture seule annotés `isConcurrencySafe`) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · Plugin communautaire, non affilié à DeepSeek
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> Téléchargements npm cumulés : **31,366** (2026-08-15 au 2026-12-21, statistiques officielles npm)
<!-- /automd:npm-downloads -->

## Problème et positionnement

Si la couche officielle `ctx.lsp` assure la navigation dans le code, modifier des dépôts réels de façon fiable exige aussi des diagnostics en direct, les symboles, l'aide à la signature, les indices inline, l'autocomplétion ainsi que le formatage, le renommage multi-fichiers et les actions de code sous approbation. `dsh-lsp-actions` complète `ctx.lsp` sans conflit (avec repli automatique sur un serveur de langage stdio local), ajoute le protocole éditeur JSON-RPC figé `lsp-actions/v1` (`examples/vscode/`) et, depuis `0.6.0`, la détection `PATH`/`PATHEXT` sans effet de bord (`src/path-probe.ts`).

- **Lecture seule par défaut, écriture soumise à approbation** : Enregistre par défaut 5 outils concurrents en lecture seule (`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`, tous `isConcurrencySafe`) sans trafic réseau ; les 3 outils d'écriture (`lsp_format`, `lsp_rename`, `lsp_code_action`) exigent `enableWriteTools: true` et partagent le bac à sable `fs/write-intent` et `approveEscalation`.
- **Intégrité des éditions et protection anti-conflits** : Chaque `WorkspaceEdit` vérifie `start <= end`, la préservation CRLF et la version du document, renvoyant `LSP_ACTION_CONFLICT` en cas de modification concurrente.
- **Routage déterministe et backend IDE** : Route les fichiers selon `fileGlobs` → `projectMarkers` → `extensionToLanguage` ; avec `editor.enabled: true`, expose `lsp.actions.list`, `lsp.actions.run` et `lsp.events` aux éditeurs externes.

## Architecture et flux de données

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="Schéma de routage, diagnostics en lecture seule et approbation d'écriture de dsh-lsp-actions" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **Routage déterministe et repli** : Sélectionne le serveur via `fileGlobs` → `projectMarkers` → `extensionToLanguage`, délègue à `ctx.lsp` lorsqu'il est présent (`disableOwnClient: true` pour l'imposer) ou lance des serveurs stdio locaux avec `src/path-probe.ts`.
2. **Requêtes lecture seule bornées** : Les 5 outils lecture seule s'exécutent en parallèle sous les garde-fous `maxDiagnostics`, `maxResultChars`, `maxDocumentBytes` et `timeoutMs`.
3. **Écriture approuvée et protocole éditeur** : Avec `enableWriteTools: true`, les patchs `WorkspaceEdit` passent par `fs/write-intent` et `approveEscalation` ; les IDE externes se connectent via `lsp-actions/v1` stdio JSON-RPC.

## Démarrage rapide en 3 minutes

### 1. Installer le plugin

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. Configurer au moins un serveur de langage

Avec `servers: {}` par défaut, aucun sous-processus n'est lancé. Déclarez un serveur local installé (par ex. `typescript-language-server`) dans votre patch de profil :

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

### 3. Vérifier diagnostics et symboles en session

Redémarrez le profil et demandez à l'agent d'exécuter `lsp_diagnostics` sur `src/index.ts` et de lister les symboles exportés avec `lsp_symbols`.

## Configuration

| Clé | Défaut | Description |
| --- | --- | --- |
| `servers` | `{}` | Table des serveurs de langage (`command`, `args`, `fileGlobs`, `projectMarkers`, `extensionToLanguage`). |
| `editor.enabled` | `false` | Active le protocole éditeur stdio JSON-RPC figé `lsp-actions/v1`. |
| `enableWriteTools` | `false` | Enregistre les 3 outils d'écriture : `lsp_format`, `lsp_rename` et `lsp_code_action`. |
| `maxDiagnostics` | `200` | Nombre maximal de diagnostics retournés par appel `lsp_diagnostics`. |
| `maxResultChars` | `16000` | Limite stricte de caractères par réponse d'outil pour protéger le contexte. |
| `maxDocumentBytes` | `4000000` | Taille maximale d'un fichier transmis au serveur de langage (~4 Mo). |
| `timeoutMs` | `60000` | Délai d'expiration par requête LSP (en millisecondes). |
| `warnOnSeamOverlap` | `true` | Émet un avertissement si des serveurs configurés chevauchent `ctx.lsp`. |
| `disableOwnClient` | `false` | Désactive le client stdio intégré et s'appuie uniquement sur `ctx.lsp`. |

## Outils et limites de sécurité

- **5 outils lecture seule par défaut (`isConcurrencySafe`)** : `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`.
- **3 outils d'écriture optionnels (`enableWriteTools: true`)** : `lsp_format`, `lsp_rename`, `lsp_code_action` (via `fs/write-intent` et `approveEscalation`, avec sécurité CRLF et `LSP_ACTION_CONFLICT`).
- **Permissions et réseau** : Uniquement système de fichiers local et sous-processus locaux de serveurs de langage, zéro trafic réseau par défaut ; `src/path-probe.ts` inspecte `PATH`/`PATHEXT` sans lancer de binaires inconnus.

## Documentation et licence

- Protocole éditeur et exemple : [examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- Licence : Distribué sous [Apache License 2.0](LICENSE).

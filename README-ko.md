<div align="center">

# dsh-lsp-actions

**DeepSeek Harness를 위한 완전한 LSP 액션 표면 플러그인: 8개 읽기/쓰기 언어 서버 도구, 결정적 멀티 프로젝트 라우팅, `lsp-actions/v1` 에디터 프로토콜 및 무부작용 PATH 탐색**

현재 버전 `v0.6.2` · `DSH >=0.3.0-rc.4 <0.5.0-0` · `Node ^24.22.3 || >=26.13.1` · `LSP + IDE Protocol` · `Apache-2.0`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · **한국어** · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<p align="center">
  <img src="docs/assets/dsh-lsp-actions-readonly-diag.png" alt="dsh-lsp-actions 읽기 전용 lsp_diagnostics 및 lsp_symbols 도구 카드" width="100%">
  <br><sub>실제 DSH Web UI: 읽기 전용 <code>lsp_diagnostics</code> 및 <code>lsp_symbols</code> 도구 카드(IN/OUT 펼침)</sub>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-rename-approval.png" alt="dsh-lsp-actions lsp_rename approveEscalation 승인 카드" width="100%">
      <br><sub><code>lsp_rename</code>의 호스트 <code>approveEscalation</code> 승인 카드(권한 모드, 사유, Reject / Allow once)</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/dsh-lsp-actions-vscode-bridge.png" alt="dsh-lsp-actions examples/vscode BackendClient 및 lsp-actions/v1 stdio JSON-RPC 브리지" width="100%">
      <br><sub><code>examples/vscode</code> <code>BackendClient</code> ⇄ <code>lsp-actions/v1</code> stdio JSON-RPC 왕복 및 <code>lsp_inlay_hints</code> / <code>lsp_signature</code></sub>
    </td>
  </tr>
</table>

<!-- automd:compat -->
> 호환성: DSH `>=0.4.0-rc.1 <0.5.0-0`(`0.4.1-alpha.2` 기본 PTC 모드 정렬: 읽기 전용 `lsp_*` 도구 5종에 `isConcurrencySafe` 표시) · Node `^24.22.3 || >=26.13.1` · `Apache-2.0` · 커뮤니티 플러그인(DeepSeek 공식과 무관)
<!-- /automd:compat -->

<!-- automd:npm-downloads -->
> npm 누적 다운로드: **31,366**(2026-08-15 ~ 2026-12-21, npm 공식 통계)
<!-- /automd:npm-downloads -->

## 문제와 포지셔닝

공식 `ctx.lsp` 심은 코드 탐색을 담당하지만, 실제 코드베이스 수정에는 실시간 진단, 심볼 목록, 시그니처 도움말, 인레이 힌트, 자동 완성과 승인 기반 포맷팅·다중 파일 이름 변경·코드 액션이 함께 필요합니다. `dsh-lsp-actions`는 `ctx.lsp`와 충돌 없이 전체 LSP 액션 루프를 완성하며(필요 시 로컬 stdio 언어 서버로 자동 폴백), 동결된 `lsp-actions/v1` JSON-RPC 에디터 프로토콜(`examples/vscode/` 포함)과 `0.6.0`의 무부작용 `PATH`/`PATHEXT` 자동 탐색(`src/path-probe.ts`)을 제공합니다.

- **기본 읽기 전용, 쓰기 승인 게이트**: 기본적으로 동시 실행 안전한 읽기 전용 도구 5종(`lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`, 모두 `isConcurrencySafe`)만 등록하며 외부 통신이 없습니다. 쓰기 도구 3종(`lsp_format`, `lsp_rename`, `lsp_code_action`)은 `enableWriteTools: true`가 필요하며 `fs/write-intent` 샌드박스 및 `approveEscalation`을 공유합니다.
- **편집 무결성 및 충돌 보호**: 모든 `WorkspaceEdit`는 `start <= end`, CRLF 줄바꿈 유지 및 문서 버전을 검증하며, 동시 수정 충돌 시 `LSP_ACTION_CONFLICT`로 안전하게 거부합니다.
- **결정적 멀티 프로젝트 라우팅 및 IDE 백엔드**: `fileGlobs` → `projectMarkers` → `extensionToLanguage` 순으로 라우팅하고, `editor.enabled: true` 시 `lsp.actions.list`·`lsp.actions.run`·`lsp.events`를 외부 에디터에 제공합니다.

## 아키텍처와 데이터 흐름

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-lsp-actions-flow-v5-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-lsp-actions-flow-v5-light.svg">
  <img alt="dsh-lsp-actions 라우팅, 읽기 전용 진단 및 승인 쓰기 아키텍처 다이어그램" src="docs/assets/dsh-lsp-actions-flow-v5-light.svg" width="100%">
</picture>

1. **결정적 라우팅 및 폴백**: `fileGlobs` → `projectMarkers` → `extensionToLanguage`로 서버를 선택하고, 가능하면 `ctx.lsp`에 위임(`disableOwnClient: true`로 강제 가능)하며 그렇지 않으면 `src/path-probe.ts`를 활용해 로컬 stdio 서버를 실행합니다.
2. **제한된 읽기 전용 쿼리**: 5개 읽기 전용 도구는 `maxDiagnostics`, `maxResultChars`, `maxDocumentBytes`, `timeoutMs` 가드레일 내에서 병렬 실행됩니다.
3. **승인 쓰기 및 에디터 프로토콜**: `enableWriteTools: true`에서 생성된 `WorkspaceEdit`는 `fs/write-intent`와 `approveEscalation`을 통과해 디스크에 반영되며, 외부 IDE는 `lsp-actions/v1` stdio JSON-RPC로 동일 백엔드에 연결합니다.

## 3분 빠른 시작

### 1. 플러그인 설치

```bash
dsh plugin --profile web add dsh-lsp-actions
```

### 2. 언어 서버 하나 이상 구성

기본값 `servers: {}`에서는 서브프로세스를 시작하지 않습니다. profile patch에 로컬 언어 서버(예: `typescript-language-server`)를 선언하세요.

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

### 3. 세션에서 진단과 심볼 확인

프로필 재시작 후 에이전트에 `lsp_diagnostics`로 `src/index.ts` 진단을 조회하고 `lsp_symbols`로 내보낸 심볼 목록을 확인하도록 요청하세요.

## 설정

| 키 | 기본값 | 설명 |
| --- | --- | --- |
| `servers` | `{}` | 언어 서버 맵(`command`, `args`, `fileGlobs`, `projectMarkers`, `extensionToLanguage`). |
| `editor.enabled` | `false` | 동결된 `lsp-actions/v1` stdio JSON-RPC 에디터 프로토콜 활성화 여부. |
| `enableWriteTools` | `false` | 쓰기 도구 3종(`lsp_format`, `lsp_rename`, `lsp_code_action`) 등록 여부. |
| `maxDiagnostics` | `200` | `lsp_diagnostics` 호출당 반환할 최대 진단 개수. |
| `maxResultChars` | `16000` | 컨텍스트 비대화를 막기 위한 도구 응답 최대 문자 수. |
| `maxDocumentBytes` | `4000000` | 언어 서버로 전달할 단일 파일 최대 바이트 수(약 4 MB). |
| `timeoutMs` | `60000` | 단일 LSP 요청 타임아웃(밀리초). |
| `warnOnSeamOverlap` | `true` | 구성한 서버가 공식 `ctx.lsp`와 겹칠 때 경고 출력. |
| `disableOwnClient` | `false` | 내장 stdio 클라이언트를 끄고 공식 `ctx.lsp`만 사용. |

## 도구 표면 및 보안 경계

- **기본 읽기 전용 도구 5종(`isConcurrencySafe`)**: `lsp_diagnostics`, `lsp_symbols`, `lsp_signature`, `lsp_inlay_hints`, `lsp_completion`.
- **선택적 쓰기 도구 3종(`enableWriteTools: true` 필요)**: `lsp_format`, `lsp_rename`, `lsp_code_action`(`fs/write-intent`, `approveEscalation`, CRLF 보존, `LSP_ACTION_CONFLICT` 보호 포함).
- **권한 및 네트워크 경계**: 로컬 파일 시스템과 로컬 언어 서버 서브프로세스만 사용하며 기본 외부 통신이 없습니다. `src/path-probe.ts`는 알 수 없는 바이너리를 실행하지 않고 `PATH`/`PATHEXT`를 탐색합니다.

## 추가 문서 및 라이선스

- 에디터 프로토콜 및 예제: [examples/vscode/](examples/vscode/) · [CHANGELOG.md](CHANGELOG.md) · [PRIVACY.md](PRIVACY.md)
- 라이선스: [Apache License 2.0](LICENSE)에 따라 배포됩니다.

/**
 * LSP action surface for DeepSeek Harness: diagnostics, formatting, completion, code actions,
 * symbols, signature help, inlay hints, and rename tools over language servers. Actions go through
 * the extended official `ctx.lsp` seam when it is mounted (the upstream PR proposal); otherwise
 * the plugin's own minimal stdio client serves them from the `servers` table, resolved and
 * validated at load. With an empty servers table and no seam, the tools are still registered and
 * fail loudly with `LSP_ACTION_UNAVAILABLE` on use — the seam is resolved per call, so a seam
 * mounted after this plugin is served without a reload.
 *
 * Namespace plugin (named exports, no default export).
 * @module dsh-lsp-actions
 */

import type { Context } from '@deepseek-ai/cordis'
import { LspActionClient } from './client.ts'
import { registerCodeActionTool, registerInlayHintsTool, registerSignatureTool, registerSymbolsTool } from './extra-tools.ts'
import { startEditorProtocol } from './editor/server.ts'
import { createActionRunner } from './runner.ts'
import { FormatSandboxController } from './sandbox.ts'
import type { SeamService } from './seam.ts'
import { assertPositiveInteger, assertTimer, Config as ConfigSchema, resolveServers } from './servers.ts'
import type { Config as ConfigType, ResolvedConfig, ResolvedServerEntry } from './servers.ts'
import { registerCompletionTool, registerDiagnosticsTool, registerFormatTool, registerRenameTool } from './tools.ts'
import { createLspResyncHook } from './v2-resilience.ts'

export { LspServerEntry } from './servers.ts'
export { LspActionClient } from './client.ts'
export { createActionRunner } from './runner.ts'
export type { ActionRunner, RunnerRequest } from './runner.ts'
export { LspActionError } from './vocabulary.ts'
export type {
  LspActionErrorCode,
  LspActionResult,
  LspCodeActionItem,
  LspCodeActionsResult,
  LspCompletionItem,
  LspDiagnostic,
  LspDiagnosticSeverity,
  LspDiagnosticsResult,
  LspEditsResult,
  LspInlayHint,
  LspInlayHintsResult,
  LspPosition,
  LspRange,
  LspRenameResult,
  LspSignature,
  LspSignaturesResult,
  LspSymbol,
  LspSymbolsResult,
  LspTextEdit,
} from './vocabulary.ts'
export { applyEdits } from './edits.ts'
export { LruDiagnosticsCache } from './editor/cache.ts'
export { EditorActionService } from './editor/service.ts'
export { EditorJsonRpcServer, EDITOR_METHOD_EVENTS, EDITOR_METHOD_LIST, EDITOR_METHOD_RUN } from './editor/server.ts'
export type { EditorServerOptions } from './editor/server.ts'
export type {
  EditorActionDescriptor,
  EditorActionId,
  EditorActionResult,
  EditorCompletionParams,
  EditorDiagnostic,
  EditorDiagnosticsParams,
  EditorErrorInfo,
  EditorEvent,
  EditorFormatParams,
  EditorListResult,
  EditorQuickfixParams,
  EditorRunRequest,
  EditorRunResult,
  EditorSessionInfo,
} from './editor/types.ts'
export { EDITOR_PROTOCOL } from './editor/types.ts'
export { encodeMessage, MessageDecoder } from './framing.ts'
export {
  BUILTIN_LS_PRESETS,
  MAX_AUTO_FIX_LOOPS,
  detectLanguageServerPresets,
  normalizeWindowsFileUri,
  diagnosticFingerprint,
  DiagnosticVersionTracker,
  createLspResyncHook,
} from './v2-resilience.ts'
export type { LanguageServerPreset, SimpleDiagnostic, DiagnosticDelta } from './v2-resilience.ts'
export { probePathExecutable, autoDiscoverLocalLspServers } from './path-probe.ts'
export type { ProbedLspServer } from './path-probe.ts'
export {
  formatAppliedEdits,
  formatCodeActions,
  formatCompletionList,
  formatDiagnostics,
  formatInlayHints,
  formatRenameResult,
  formatSignatures,
  formatSymbols,
  presentLspCodeActionCall,
  presentLspCodeActionResult,
  presentLspCompletionCall,
  presentLspCompletionResult,
  presentLspDiagnosticsCall,
  presentLspDiagnosticsResult,
  presentLspFormatCall,
  presentLspFormatResult,
  presentLspInlayHintsCall,
  presentLspInlayHintsResult,
  presentLspRenameCall,
  presentLspRenameResult,
  presentLspSignatureCall,
  presentLspSignatureResult,
  presentLspSymbolsCall,
  presentLspSymbolsResult,
  symbolKindLabel,
} from './render.ts'
export {
  globToRegExp,
  routeFile,
  resolveServers,
} from './servers.ts'
export {
  configuredProjectMarkers,
  findProjectMarker,
} from './project.ts'
export {
  decodeTextEdits,
  negotiatePositionEncoding,
  normalizeCodeActions,
  normalizeCompletionItems,
  normalizeDiagnostics,
  normalizeEdits,
  normalizeInlayHints,
  normalizeSignatures,
  normalizeSymbols,
  normalizeWorkspaceEdit,
  PositionCodec,
  requestMethod,
  supportsAction,
  supportsPullDiagnostics,
  supportsTransientOpen,
} from './translate.ts'

/** Cordis plugin name for loader diagnostics. */
export const name = 'lsp-actions'

/** Services required by this plugin. */
export const inject = ['tools', 'fs', 'subprocess']

// Service Definition — the plugin contract: LSP action vocabulary re-exports, the config schema below, and the runner/seam service types.
/** Plugin configuration schema (schemastery fills every default; misconfiguration fails at load). */
export const Config = ConfigSchema

/**
 * Register the LSP action tools: the five read-only tools always, and the write-capable group
 * (`lsp_format`, `lsp_rename`, `lsp_code_action`) only when `enableWriteTools` is true. Resolves
 * every configured server executable at load (fail loud on a missing command) before registering
 * anything; tool, client, and server lifecycles are effect-scoped, so disposal unregisters the
 * tools and tears down every live server. Files route by `fileGlobs`, then by the nearest project
 * marker a server entry declares (`projectMarkers`), then by the extension map. The official seam
 * is resolved lazily per call (see the runner), so registration is independent of the seam's load
 * order; without servers and without a seam, calls fail loudly with `LSP_ACTION_UNAVAILABLE`
 * instead of the plugin silently contributing nothing.
 * @param ctx - the plugin context (must inject `tools`, `fs`, `subprocess`).
 * @param config - the resolved plugin configuration.
 */
export async function apply(ctx: Context, config: ConfigType): Promise<void> {
  // The schema normally fills every editor default; tolerate a raw config handed straight to
  // apply() (tests, programmatic mounting) by defaulting the whole editor group and the
  // read-only/write surface switch here.
  const resolved = {
    ...(config as ResolvedConfig),
    editor: {
      enabled: false,
      requestTimeoutMs: 60_000,
      diagnosticsCacheMaxFiles: 64,
      ...(config.editor as Partial<ResolvedConfig['editor']> | undefined),
    },
    enableWriteTools: config.enableWriteTools ?? false,
    warnOnSeamOverlap: config.warnOnSeamOverlap ?? true,
    disableOwnClient: config.disableOwnClient ?? false,
  }
  assertPositiveInteger('maxDiagnostics', resolved.maxDiagnostics)
  assertPositiveInteger('maxCompletionItems', resolved.maxCompletionItems)
  assertPositiveInteger('maxCodeActions', resolved.maxCodeActions)
  assertPositiveInteger('maxSymbols', resolved.maxSymbols)
  assertPositiveInteger('maxSignatures', resolved.maxSignatures)
  assertPositiveInteger('maxInlayHints', resolved.maxInlayHints)
  assertPositiveInteger('maxResultChars', resolved.maxResultChars)
  assertPositiveInteger('maxDocumentBytes', resolved.maxDocumentBytes)
  assertTimer('timeoutMs', resolved.timeoutMs)
  assertPositiveInteger('editor.diagnosticsCacheMaxFiles', resolved.editor.diagnosticsCacheMaxFiles)
  assertTimer('editor.requestTimeoutMs', resolved.editor.requestTimeoutMs)

  // Resolve every executable BEFORE registering anything: a bad later command must not publish an
  // earlier tool, matching the official lsp-stdio load contract.
  //
  // A02 generation guard: the executable probe (PATH lookups plus `--version` spawns) is the widest
  // async window in the family, and a mount disposed or reloaded inside it used to run the effect
  // creation below against a dead fiber (NOT_LIVE). Capture the fiber's generation before the
  // await and register nothing when it changed — the fiber is gone, so there is nothing to own.
  // A context without a fiber (direct `apply()` callers such as tests and programmatic mounting) has
  // no generation to defend, so the guard stays inert there and the load contract is unchanged.
  const fiber = (ctx as { fiber?: { isLive?: boolean; uid?: number | null; signal?: AbortSignal; task?: <T>(callback: () => T | PromiseLike<T>) => PromiseLike<T> } }).fiber
  const generation = fiber?.uid
  const servers = resolved.disableOwnClient
    ? []
    : await resolveServers(ctx, resolved.servers as Record<string, ResolvedServerEntry>)
  if (
    (typeof fiber?.isLive === 'boolean' && !fiber.isLive) ||
    (generation !== undefined && ctx.fiber?.uid !== generation) ||
    fiber?.signal?.aborted
  ) return
  const sandbox = new FormatSandboxController(ctx)
  const client = new LspActionClient(ctx.subprocess, ctx.fs, resolved.maxDocumentBytes, message => ctx.logger('lsp-actions').warn(message))
  // `ctx.lsp` is an optional capability: typed required by the seam package, absent at runtime in
  // compositions without a provider. Consume it structurally and lazily, never by import or by an
  // apply-time snapshot — the seam may load after this plugin or be re-added mid-session.
  // Consumer — resolves the optional ctx.lsp seam lazily and drives the stdio client over ctx.subprocess/ctx.fs per call.
  const getSeam = (): SeamService | undefined => ctx.get('lsp') as unknown as SeamService | undefined
  if (resolved.warnOnSeamOverlap && !resolved.disableOwnClient && servers.length > 0 && getSeam() !== undefined) {
    ctx.logger('lsp-actions').warn(
      'official ctx.lsp seam is mounted while own servers are configured (%s): the official dsh-lsp-stdio provider and this plugin\'s own client do not share language-server processes, so overlapping languages may start two language servers. Configure each language in only one place, or set disableOwnClient: true to use the seam only.',
      servers.map(server => server.serverId).join(', '),
    )
  }
  // The fs seam drives project-marker routing: a file whose nearest ancestor holds a marker some
  // entry declares (`projectMarkers`) is served by that entry instead of the extension default.
  const runner = createActionRunner({ getSeam, client, servers, fs: ctx.fs, disableOwnClient: resolved.disableOwnClient })

  // Service Provider — registers the gated LSP action tool surface plus the optional editor JSON-RPC transport through a scoped ctx.effect.
  ctx.effect(() => {
    registerDiagnosticsTool(ctx, runner, resolved)
    registerCompletionTool(ctx, runner, resolved)
    registerSymbolsTool(ctx, runner, resolved)
    registerSignatureTool(ctx, runner, resolved)
    registerInlayHintsTool(ctx, runner, resolved)
    // The write-capable group is opt-in (`enableWriteTools`, default false): a default mount
    // publishes only the read-only surface. Formatting and rename are the tools that write to
    // disk; code actions are the edit-producing companion on the same gated surface.
    if (resolved.enableWriteTools) {
      registerFormatTool(ctx, runner, sandbox, resolved)
      registerCodeActionTool(ctx, runner, resolved)
      registerRenameTool(ctx, runner, sandbox, resolved)
    }
    // The IDE integration backend: `lsp.actions.list` / `lsp.actions.run` / `lsp.events` over
    // JSON-RPC stdio. Only composed when the deployment opts in (editor.enabled) — a Web or CLI
    // composition must never claim stdout. Every registration here is effect-scoped, so stopping
    // or updating the plugin tears down the transport, the listeners, and the cache.
    const editor = resolved.editor.enabled
      ? startEditorProtocol(ctx, runner, sandbox, resolved)
      : undefined
    // Subscribe to `checkpoint/restore` (emitted by `dsh-checkpoint-rewind`) so rolled-back
    // workspace files immediately flush stale LSP document buffers instead of showing ghost errors.
    const resyncOnRestore = createLspResyncHook(async (uris: readonly string[]) => {
      if (fiber?.signal?.aborted) return
      ctx.logger('lsp-actions').debug('resyncing LSP sessions after checkpoint/restore (%d paths)', uris.length)
      await client.disposeAll()
    })
    ;(ctx as unknown as { provide?: (name: string, service: unknown) => void }).provide?.('lspActions', {
      resync: resyncOnRestore,
    })
    const offRestore = (
      ctx as unknown as {
        on?: (event: string, listener: (payload?: { paths?: readonly string[] }) => void) => () => void
      }
    ).on?.('checkpoint/restore', (payload) => {
      if (fiber?.signal?.aborted) return
      const work = resyncOnRestore(payload?.paths ?? []).catch((err: unknown) => {
        ctx.logger('lsp-actions').warn('LSP resync after checkpoint/restore failed: %s', String(err))
      })
      void (fiber?.task ? fiber.task(() => work) : work)
    })
    return async () => {
      offRestore?.()
      await editor?.dispose()
      await client.disposeAll()
    }
  }, 'lsp-actions.registerTools')
}

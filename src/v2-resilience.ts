/**
 * v2.0 P0 resilience & cross-platform helpers for `dsh-lsp-actions`:
 * - Built-in multi-language LS auto-discovery presets (TS, Pyright, Gopls, Rust, Java, Clangd, Deno).
 * - Document-version-bound diagnostic debouncer with fingerprint delta diff and
 *   strict `MAX_AUTO_FIX_LOOPS = 2` oscillation cap.
 * - Windows `file:///c:/...` URI normalization + `resync(paths)` rollback hook.
 *
 * @module dsh-lsp-actions/v2-resilience
 */

import { createHash } from 'node:crypto'

export interface LanguageServerPreset {
  readonly id: string
  readonly command: string
  readonly args: readonly string[]
  readonly projectMarkers: readonly string[]
  readonly extensions: readonly string[]
}

export const BUILTIN_LS_PRESETS: readonly LanguageServerPreset[] = [
  { id: 'typescript', command: 'typescript-language-server', args: ['--stdio'], projectMarkers: ['tsconfig.json', 'jsconfig.json', 'package.json'], extensions: ['.ts', '.tsx', '.js', '.jsx'] },
  { id: 'pyright', command: 'basedpyright-langserver', args: ['--stdio'], projectMarkers: ['pyproject.toml', 'pyrightconfig.json', 'requirements.txt'], extensions: ['.py'] },
  { id: 'gopls', command: 'gopls', args: [], projectMarkers: ['go.mod', 'go.work'], extensions: ['.go'] },
  { id: 'rust-analyzer', command: 'rust-analyzer', args: [], projectMarkers: ['Cargo.toml'], extensions: ['.rs'] },
  { id: 'jdtls', command: 'jdtls', args: [], projectMarkers: ['pom.xml', 'build.gradle', 'build.gradle.kts'], extensions: ['.java'] },
  { id: 'clangd', command: 'clangd', args: [], projectMarkers: ['compile_commands.json', 'CMakeLists.txt'], extensions: ['.c', '.cc', '.cpp', '.h', '.hpp'] },
  { id: 'deno', command: 'deno', args: ['lsp'], projectMarkers: ['deno.json', 'deno.jsonc'], extensions: ['.ts', '.tsx'] },
]

/** Detect matching LS presets given workspace marker filenames. */
export function detectLanguageServerPresets(presentMarkers: readonly string[]): LanguageServerPreset[] {
  const markerSet = new Set(presentMarkers.map(m => m.trim()))
  return BUILTIN_LS_PRESETS.filter(preset => preset.projectMarkers.some(marker => markerSet.has(marker)))
}

/** Normalize Windows drive-letter casing and slashes into a canonical `file:///c:/...` URI. */
export function normalizeWindowsFileUri(uriOrPath: string): string {
  let raw = uriOrPath.trim()
  if (/^[A-Za-z]:[\\/]/u.test(raw)) {
    const drive = raw[0]!.toLowerCase()
    const rest = raw.slice(2).replace(/\\/gu, '/')
    return `file:///${drive}:${rest.startsWith('/') ? rest : `/${rest}`}`
  }
  if (raw.toLowerCase().startsWith('file:///')) {
    const rest = raw.slice('file:///'.length).replace(/\\/gu, '/')
    const match = /^([A-Za-z])(?:%3A|:)(.*)$/iu.exec(rest)
    if (match) {
      return `file:///${match[1]!.toLowerCase()}:${match[2]}`
    }
    return `file:///${rest}`
  }
  return raw
}

export interface SimpleDiagnostic {
  readonly code?: string | number
  readonly message: string
  readonly severity?: number
  readonly line?: number
}

/** Maximum auto-fix loops per turn to prevent diagnostic fix oscillation. */
export const MAX_AUTO_FIX_LOOPS = 2

/** Compute a line-number-independent diagnostic fingerprint. */
export function diagnosticFingerprint(diag: SimpleDiagnostic): string {
  const key = `${String(diag.code ?? '')}|${String(diag.severity ?? '')}|${diag.message.trim()}`
  return createHash('sha256').update(key).digest('hex').slice(0, 16)
}

export interface DiagnosticDelta {
  readonly version: number
  readonly added: readonly SimpleDiagnostic[]
  readonly resolvedFingerprints: readonly string[]
  readonly autoFixAllowed: boolean
  readonly autoFixAttempt: number
}

/** Document-version-bound diagnostic tracker with fingerprint delta & max-2 auto-fix cap. */
export class DiagnosticVersionTracker {
  private lastVersion = -1
  private lastFingerprints = new Set<string>()
  private autoFixLoops = 0

  update(version: number, diagnostics: readonly SimpleDiagnostic[]): DiagnosticDelta | null {
    if (version < this.lastVersion) {
      // Drop stale out-of-order diagnostics from older document versions.
      return null
    }
    const nextFingerprints = new Set<string>()
    const added: SimpleDiagnostic[] = []
    for (const diag of diagnostics) {
      const fp = diagnosticFingerprint(diag)
      nextFingerprints.add(fp)
      if (!this.lastFingerprints.has(fp)) added.push(diag)
    }
    const resolvedFingerprints = [...this.lastFingerprints].filter(fp => !nextFingerprints.has(fp))
    this.lastVersion = version
    this.lastFingerprints = nextFingerprints
    return {
      version,
      added,
      resolvedFingerprints,
      autoFixAllowed: this.autoFixLoops < MAX_AUTO_FIX_LOOPS,
      autoFixAttempt: this.autoFixLoops,
    }
  }

  recordAutoFixAttempt(): boolean {
    if (this.autoFixLoops >= MAX_AUTO_FIX_LOOPS) return false
    this.autoFixLoops += 1
    return true
  }

  resetTurn(): void {
    this.autoFixLoops = 0
  }
}

/** Rollback resync hook exposed for `dsh-checkpoint-rewind` to refresh LSP state after restore. */
export function createLspResyncHook(onResync: (normalizedUris: readonly string[]) => Promise<void> | void) {
  return async (paths: readonly string[]): Promise<readonly string[]> => {
    const uris = paths.map(normalizeWindowsFileUri)
    await onResync(uris)
    return uris
  }
}

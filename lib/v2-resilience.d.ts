/**
 * v2.0 P0 resilience & cross-platform helpers for `dsh-lsp-actions`:
 * - Built-in multi-language LS auto-discovery presets (TS, Pyright, Gopls, Rust, Java, Clangd, Deno).
 * - Document-version-bound diagnostic debouncer with fingerprint delta diff and
 *   strict `MAX_AUTO_FIX_LOOPS = 2` oscillation cap.
 * - Windows `file:///c:/...` URI normalization + `resync(paths)` rollback hook.
 *
 * @module dsh-lsp-actions/v2-resilience
 */
export interface LanguageServerPreset {
    readonly id: string;
    readonly command: string;
    readonly args: readonly string[];
    readonly projectMarkers: readonly string[];
    readonly extensions: readonly string[];
}
export declare const BUILTIN_LS_PRESETS: readonly LanguageServerPreset[];
/** Detect matching LS presets given workspace marker filenames. */
export declare function detectLanguageServerPresets(presentMarkers: readonly string[]): LanguageServerPreset[];
/** Normalize Windows drive-letter casing and slashes into a canonical `file:///c:/...` URI. */
export declare function normalizeWindowsFileUri(uriOrPath: string): string;
export interface SimpleDiagnostic {
    readonly code?: string | number;
    readonly message: string;
    readonly severity?: number;
    readonly line?: number;
}
/** Maximum auto-fix loops per turn to prevent diagnostic fix oscillation. */
export declare const MAX_AUTO_FIX_LOOPS = 2;
/** Compute a line-number-independent diagnostic fingerprint. */
export declare function diagnosticFingerprint(diag: SimpleDiagnostic): string;
export interface DiagnosticDelta {
    readonly version: number;
    readonly added: readonly SimpleDiagnostic[];
    readonly resolvedFingerprints: readonly string[];
    readonly autoFixAllowed: boolean;
    readonly autoFixAttempt: number;
}
/** Document-version-bound diagnostic tracker with fingerprint delta & max-2 auto-fix cap. */
export declare class DiagnosticVersionTracker {
    private lastVersion;
    private lastFingerprints;
    private autoFixLoops;
    update(version: number, diagnostics: readonly SimpleDiagnostic[]): DiagnosticDelta | null;
    recordAutoFixAttempt(): boolean;
    resetTurn(): void;
}
/** Rollback resync hook exposed for `dsh-checkpoint-rewind` to refresh LSP state after restore. */
export declare function createLspResyncHook(onResync: (normalizedUris: readonly string[]) => Promise<void> | void): (paths: readonly string[]) => Promise<readonly string[]>;
//# sourceMappingURL=v2-resilience.d.ts.map
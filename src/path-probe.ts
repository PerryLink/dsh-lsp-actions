/**
 * Zero-side-effect local PATH executable prober and standalone LSP auto-discovery
 * for `dsh-lsp-actions`. Checks filesystem permissions along `PATH` (including
 * Windows `PATHEXT` `.exe`/`.cmd`/`.bat`) without spawning any child processes.
 *
 * @module dsh-lsp-actions/path-probe
 */

import { accessSync, constants, existsSync } from 'node:fs'
import { join } from 'node:path'
import { BUILTIN_LS_PRESETS, type LanguageServerPreset } from './v2-resilience.ts'

export interface ProbedLspServer {
  readonly id: string
  readonly command: string
  readonly resolvedPath: string
  readonly args: readonly string[]
  readonly extensions: readonly string[]
  readonly matchedMarkers: readonly string[]
}

function isExecutableFile(candidate: string, platform: NodeJS.Platform): boolean {
  if (!existsSync(candidate)) return false
  if (platform === 'win32') return true
  try {
    accessSync(candidate, constants.X_OK)
    return true
  } catch {
    return false
  }
}

/**
 * Probes `PATH` directories for an executable without spawning a subprocess.
 */
export function probePathExecutable(
  command: string,
  options: {
    readonly pathEnv?: string
    readonly pathextEnv?: string
    readonly platform?: NodeJS.Platform
  } = {}
): string | null {
  const platform = options.platform ?? process.platform
  const pathEnv = options.pathEnv ?? process.env.PATH ?? process.env.Path ?? ''
  if (!pathEnv || !command) return null

  const delimiter = platform === 'win32' ? ';' : ':'
  const dirs = pathEnv.split(delimiter).map((d) => d.trim()).filter(Boolean)
  const rawExts =
    platform === 'win32'
      ? (options.pathextEnv ?? process.env.PATHEXT ?? '.EXE;.CMD;.BAT;.COM')
          .split(';')
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
      : ['']

  const lowerCmd = command.toLowerCase()
  const hasKnownExt = platform === 'win32' && rawExts.some((ext) => lowerCmd.endsWith(ext))
  // On Windows, prefer executable PATHEXT extensions (.exe/.cmd/.bat) before extensionless POSIX shims
  const suffixes = hasKnownExt ? [''] : platform === 'win32' ? [...rawExts, ''] : ['']

  for (const dir of dirs) {
    for (const suffix of suffixes) {
      const candidate = join(dir, `${command}${suffix}`)
      if (isExecutableFile(candidate, platform)) {
        return candidate
      }
    }
  }
  return null
}

/**
 * Discovers installed language servers on the local machine matching optional workspace markers,
 * returning ready-to-mount `dsh-lsp-actions` server configurations.
 */
export function autoDiscoverLocalLspServers(options: {
  readonly workspaceDir?: string
  readonly presentMarkers?: readonly string[]
  readonly presets?: readonly LanguageServerPreset[]
  readonly pathEnv?: string
  readonly pathextEnv?: string
  readonly platform?: NodeJS.Platform
} = {}): readonly ProbedLspServer[] {
  const presets = options.presets ?? BUILTIN_LS_PRESETS
  const markerSet = new Set((options.presentMarkers ?? []).map((m) => m.trim()))

  const discovered: ProbedLspServer[] = []
  for (const preset of presets) {
    const matchedMarkers = preset.projectMarkers.filter((marker) => {
      if (markerSet.size > 0) return markerSet.has(marker)
      if (options.workspaceDir) return existsSync(join(options.workspaceDir, marker))
      return false
    })

    // If workspaceDir or presentMarkers was provided, filter to relevant presets
    if ((options.workspaceDir || markerSet.size > 0) && matchedMarkers.length === 0) {
      continue
    }

    const platform = options.platform ?? process.platform
    const rawResolvedPath = probePathExecutable(preset.command, {
      pathEnv: options.pathEnv,
      pathextEnv: options.pathextEnv,
      platform,
    })
    if (!rawResolvedPath) continue

    const isWinBatchShim = platform === 'win32' && /\.(?:cmd|bat)$/iu.test(rawResolvedPath)
    const resolvedPath = isWinBatchShim
      ? (process.env.ComSpec || 'C:\\Windows\\System32\\cmd.exe')
      : rawResolvedPath
    const args = isWinBatchShim
      ? ['/d', '/s', '/c', rawResolvedPath, ...preset.args]
      : [...preset.args]

    discovered.push({
      id: preset.id,
      command: preset.command,
      resolvedPath,
      args,
      extensions: [...preset.extensions],
      matchedMarkers,
    })
  }
  return discovered
}

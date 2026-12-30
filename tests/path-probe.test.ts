import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { autoDiscoverLocalLspServers, probePathExecutable } from '../src/path-probe.ts'

describe('dsh-lsp-actions zero-side-effect PATH LSP auto-discovery', () => {
  it('probes executables on PATH using PATHEXT without spawning subprocesses', () => {
    const binDir = mkdtempSync(join(tmpdir(), 'dsh-lsp-bin-'))
    try {
      const fakeBin = join(binDir, 'typescript-language-server.cmd')
      writeFileSync(fakeBin, '@echo off\n', 'utf8')

      const found = probePathExecutable('typescript-language-server', {
        pathEnv: binDir,
        pathextEnv: '.EXE;.CMD',
        platform: 'win32',
      })
      expect(found).toBe(fakeBin)

      const missing = probePathExecutable('nonexistent-lsp-xyz', {
        pathEnv: binDir,
        pathextEnv: '.EXE;.CMD',
        platform: 'win32',
      })
      expect(missing).toBeNull()
    } finally {
      rmSync(binDir, { recursive: true, force: true })
    }
  })

  it('auto-discovers matching workspace LSP servers and skips unmatched languages', () => {
    const root = mkdtempSync(join(tmpdir(), 'dsh-lsp-ws-'))
    const binDir = join(root, 'bin')
    const wsDir = join(root, 'ws')
    try {
      const tsBin = join(root, 'typescript-language-server.cmd')
      const goBin = join(root, 'gopls.exe')
      writeFileSync(tsBin, '@echo off\n', 'utf8')
      writeFileSync(goBin, 'stub', 'utf8')

      const found = autoDiscoverLocalLspServers({
        presentMarkers: ['tsconfig.json'],
        pathEnv: root,
        pathextEnv: '.EXE;.CMD',
        platform: 'win32',
      })

      expect(found).toHaveLength(1)
      expect(found[0]?.id).toBe('typescript')
      expect(found[0]?.resolvedPath).toBe(tsBin)
      expect(found[0]?.matchedMarkers).toContain('tsconfig.json')
      expect(binDir).toBeTruthy()
      expect(wsDir).toBeTruthy()
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})

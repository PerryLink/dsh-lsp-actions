import { describe, expect, it } from 'vitest'
import {
  DiagnosticVersionTracker,
  MAX_AUTO_FIX_LOOPS,
  createLspResyncHook,
  detectLanguageServerPresets,
  normalizeWindowsFileUri,
} from '../src/v2-resilience.ts'

describe('dsh-lsp-actions v2.0 resilience', () => {
  it('auto-discovers presets from workspace project markers', () => {
    const presets = detectLanguageServerPresets(['tsconfig.json', 'Cargo.toml'])
    expect(presets.map(p => p.id)).toEqual(['typescript', 'rust-analyzer'])
  })

  it('normalizes Windows file URIs to lowercase drive letter', () => {
    expect(normalizeWindowsFileUri('C:\\Users\\Dev\\app.ts')).toBe('file:///c:/Users/Dev/app.ts')
    expect(normalizeWindowsFileUri('file:///D%3A/repo/main.py')).toBe('file:///d:/repo/main.py')
  })

  it('drops stale diagnostic versions and caps auto-fix loops at 2', () => {
    const tracker = new DiagnosticVersionTracker()
    const first = tracker.update(2, [{ code: 'TS2322', message: 'Type mismatch', line: 10 }])
    expect(first?.added).toHaveLength(1)
    expect(tracker.update(1, [{ code: 'TS9999', message: 'Stale' }])).toBeNull()
    expect(MAX_AUTO_FIX_LOOPS).toBe(2)
    expect(tracker.recordAutoFixAttempt()).toBe(true)
    expect(tracker.recordAutoFixAttempt()).toBe(true)
    expect(tracker.recordAutoFixAttempt()).toBe(false)
  })

  it('exposes resync hook normalizing restored file paths', async () => {
    const synced: string[] = []
    const resync = createLspResyncHook((uris) => { synced.push(...uris) })
    await resync(['D:\\repo\\a.ts'])
    expect(synced).toEqual(['file:///d:/repo/a.ts'])
  })
})

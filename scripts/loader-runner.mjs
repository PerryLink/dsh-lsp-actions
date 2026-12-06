// scripts/loader-runner.mjs — real Loader composition runner (community
// five-layer model, layer 4). An independent process boots a real Context,
// mounts the vendored Loader with the Include builtin, reads the given
// cordis.yml (service rows + plugin row + config), then asserts the plugin's
// contributions through the authoritative tool registry and proves the
// `editor.enabled` default is off (the editor JSON-RPC transport would attach
// a stdin data listener only when enabled).
//
// Usage: node scripts/loader-runner.mjs <cordis.yml>
// Exit 0 prints DSH_LOADER_RESULT <json>; any assertion or load failure exits
// non-zero with the reason on stderr (used by the invalid-config and
// default-export regression cases). A FAILED row's own reason is re-thrown
// explicitly after `loader.await()` — see `rethrowFirstFailedRow` below for why
// the wait alone no longer carries it.

import { Context } from '@deepseek-ai/cordis'
import Include from '@deepseek-ai/cordis-plugin-include'
import Loader from '@deepseek-ai/cordis-plugin-loader'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const configArgument = process.argv[2]
if (configArgument === undefined) {
  console.error('usage: loader-runner.mjs <cordis.yml>')
  process.exit(2)
}

const configPath = resolve(configArgument)
// Resolve bare package rows from this repository's dependency tree so the
// composition works with config files written anywhere (e.g. a temp dir).
const configRequire = createRequire(resolve(import.meta.dirname, '../package.json'))

const ctx = new Context()
/**
 * Error-severity log records, kept so a failed row's reason survives for the
 * assertion. `levels: { default: 0 }` is `LoggerLevel.ERROR`, so only error
 * records reach this exporter; `message.level` is the numeric severity and
 * `message.args[0]` carries the error the loader logged for the failed row.
 * @type {Error[]}
 */
const capturedErrors = []
ctx.logger.exporter({
  levels: { default: 0 },
  export: (message) => {
    if (message.level !== 0) return
    const [first] = message.args
    capturedErrors.push(first instanceof Error ? first : new Error(String(first ?? 'loader error')))
  },
})
try {
  // The plugin injects tools/fs/subprocess. `tools` comes from the real
  // `dsh-tools` row; `fs`/`subprocess` are abstract capabilities the plugin
  // never calls at apply time with an empty servers table, so a minimal stub
  // satisfies the inject here (the same stub the unit harness uses). The
  // `systemPrompt` stub is ToolRuntime's own peer.
  ctx.provide('systemPrompt', { tools: () => () => undefined, section: () => () => undefined })
  ctx.provide('fs', { sandboxMode: undefined })
  ctx.provide('subprocess', {})

  ctx.baseUrl = `${pathToFileURL(dirname(configPath)).href}/`
  await ctx.plugin(Loader)
  ctx.loader.internal = /** @type {any} */ ({
    version: 'v2',
    async import(specifier) {
      if (specifier.startsWith('file:')) return import(specifier)
      if (specifier.startsWith('node:')) return import(specifier)
      const absolute = /^([a-zA-Z]:)?[\\/]/u.test(specifier)
      return import(pathToFileURL(absolute ? specifier : configRequire.resolve(specifier)).href)
    },
  })
  ctx.loader.builtins.include = Include
  await ctx.loader.create({
    name: 'cordis:include',
    config: { path: pathToFileURL(configPath).href },
  })
  await ctx.loader.await()
  rethrowFirstFailedRow()

  // Authoritative registry: the five read-only tools are always present; the write-capable group
  // registers only when the row sets enableWriteTools: true. The runner takes the expectation from
  // DSH_LOADER_WRITE_TOOLS so one real composition proves both sides of the gate.
  const expectWriteTools = process.env.DSH_LOADER_WRITE_TOOLS === '1'
  const toolNames = ctx.tools.getAll().map(schema => schema.name)
  const readTools = ['lsp_completion', 'lsp_diagnostics', 'lsp_inlay_hints', 'lsp_signature', 'lsp_symbols']
  const writeTools = ['lsp_code_action', 'lsp_format', 'lsp_rename']
  const expectedTools = expectWriteTools ? [...readTools, ...writeTools] : readTools
  for (const name of expectedTools) {
    if (!toolNames.includes(name)) {
      throw new Error(`Loader composition: ${name} tool is missing from the tools registry`)
    }
  }
  if (!expectWriteTools) {
    for (const name of writeTools) {
      if (toolNames.includes(name)) {
        throw new Error(`Loader composition: ${name} registered despite the default enableWriteTools: false`)
      }
    }
  }

  // `editor.enabled` defaults to false: the editor protocol would attach a
  // stdin data listener only when enabled, so a zero listener count proves the
  // default composition left the IDE backend off.
  if (process.stdin.listenerCount('data') !== 0) {
    throw new Error(`Loader composition: editor protocol started despite the default editor.enabled: false (stdin data listeners: ${process.stdin.listenerCount('data')})`)
  }

  process.stdout.write(`DSH_LOADER_RESULT ${JSON.stringify({ tools: toolNames.sort(), editorOffByDefault: true })}\n`)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exit(1)
} finally {
  await ctx.fiber.dispose()
}

/**
 * Re-throw the first FAILED loader row's error.
 *
 * `cordis-plugin-loader` 1.0.6 dropped the failure surface `await()` had in
 * 1.0.4: the old body collected `entry._await()` outcomes and threw the single
 * failure (or an AggregateError), while 1.0.6's body only loops over
 * `_initTask || fiber.inertia` and returns as soon as there is no pending task
 * — so a row whose `apply` threw no longer makes `await()` reject, and a
 * negative composition regression silently reports the downstream symptom
 * ("lsp_code_action tool is missing") instead of the real reason. Walking the
 * entries restores that reason without depending on the resurrected API.
 *
 * `DSH_LOADER_RUNNER_NO_RETHROW=1` disables it for re-measurement only.
 */
function rethrowFirstFailedRow() {
  if (process.env.DSH_LOADER_RUNNER_NO_RETHROW === '1') return
  const failed = []
  for (const entry of ctx.loader.entries()) {
    const fiber = entry?.fiber
    // FiberState.FAILED === 3 (const enum, erased at runtime). A failed row keeps no
    // `fiber.error` on this line, so the reason is recovered from the row's own log records.
    if (fiber?.state === 3) failed.push(capturedErrors.shift() ?? new Error(`loader row ${String(entry?.options?.name ?? '?')} failed`))
  }
  if (failed.length === 1) throw failed[0]
  if (failed.length > 1) throw new AggregateError(failed, 'loader fibers failed')
}

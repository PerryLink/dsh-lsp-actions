// 11-language README sync gate: README.md (zh-CN) is the source of truth.
import { readFileSync, existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const FILES = [
  'README.md',
  'README-en.md',
  'README-zh-TW.md',
  'README-ja.md',
  'README-ko.md',
  'README-hi.md',
  'README-es.md',
  'README-pt.md',
  'README-fr.md',
  'README-de.md',
  'README-ru.md',
]

const INSTALL_COMMAND = 'dsh plugin --profile web add dsh-lsp-actions'
const CONFIG_HEADING_RE = /^##\s+(Configuration|配置|設定|配置說明|設定と構成|설정|कॉन्फ़िगरेशन|Configuración|Configuração|Konfiguration|Конфигурация)(?=\s|$)/iu

const failures = []
const read = (file) => {
  const filePath = path.join(root, file)
  if (!existsSync(filePath)) {
    failures.push(`${file} is missing`)
    return ''
  }
  return readFileSync(filePath, 'utf8')
}

const sectionCount = (text) => (text.match(/^## /gmu) ?? []).length

const configKeysOf = (text) => {
  const lines = text.split(/\r?\n/u)
  const start = lines.findIndex(line => CONFIG_HEADING_RE.test(line))
  if (start === -1) return []
  const end = lines.findIndex((line, index) => index > start && /^##\s+/u.test(line))
  const section = lines.slice(start, end === -1 ? undefined : end)
  const keys = []
  for (const line of section) {
    if (!line.startsWith('|')) continue
    const cells = line.split('|').map(cell => cell.trim())
    const cell = cells[1]
    if (cell === undefined || !cell.startsWith('`')) continue
    const match = /^`([^`]+)`/u.exec(cell)
    if (match?.[1]) keys.push(match[1])
  }
  return keys
}

const contents = FILES.map(read)
const source = contents[0]
if (source === undefined || source === '') process.exit(1)
const expectedSections = sectionCount(source)
const expectedKeys = configKeysOf(source)

for (let index = 0; index < FILES.length; index++) {
  const file = FILES[index]
  const text = contents[index]
  if (text === undefined || text === '') continue
  const sections = sectionCount(text)
  if (sections !== expectedSections || sections !== 6) {
    failures.push(`${file}: ${sections} '## ' sections, expected ${expectedSections}`)
  }
  if (!text.includes(INSTALL_COMMAND)) {
    failures.push(`${file}: missing the install command`)
  }
  for (const other of FILES) {
    if (other !== file && !text.includes(`(${other})`)) {
      failures.push(`${file}: missing language link to ${other}`)
    }
  }
  const keys = configKeysOf(text)
  if (keys.length !== expectedKeys.length) {
    failures.push(`${file}: ${keys.length} config keys, expected ${expectedKeys.length}`)
    continue
  }
  for (let keyIdx = 0; keyIdx < expectedKeys.length; keyIdx++) {
    if (keys[keyIdx] !== expectedKeys[keyIdx]) {
      failures.push(`${file}: config key ${keyIdx + 1} is ${JSON.stringify(keys[keyIdx])}, expected ${JSON.stringify(expectedKeys[keyIdx])}`)
    }
  }
}

if (failures.length > 0) {
  console.error('readme-sync failed:')
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}
console.log(`readme-sync: all ${FILES.length} READMEs share ${expectedSections} sections, the install command, and ${expectedKeys.length} config keys`)

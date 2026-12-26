import { describe, expect, it } from 'vitest'
import { formatSetupHintText, toStructuredSetupHint } from '../src/internal/setup-hint.ts'

describe('dsh-lsp-actions setup-hint', () => {
  it('formats actionable LSP setup guidance with code and nextAction', () => {
    const hint = toStructuredSetupHint({
      code: 'E_LSP_ACTION_UNAVAILABLE',
      summary: '未检测到可用的语言服务器路由。',
      nextAction: '安装对应语言的 LSP 服务器（如 typescript-language-server）并在配置中启用。',
    })
    expect(hint.code).toBe('E_LSP_ACTION_UNAVAILABLE')
    const rendered = formatSetupHintText(hint)
    expect(rendered).toContain('E_LSP_ACTION_UNAVAILABLE')
    expect(rendered).toContain('typescript-language-server')
  })
})

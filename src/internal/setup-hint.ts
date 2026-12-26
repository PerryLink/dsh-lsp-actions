// @generated-from dsh-plugin-start/templates/setup-hint.ts@v2
export interface SetupHintPayload {
  code: `E_${string}`
  summary: string
  nextAction: string
  yamlSnippet?: string
  docUrl?: string
}

export function formatSetupHintText(input: SetupHintPayload): string {
  const base = `${input.summary}（${input.code}）｜下一步：${input.nextAction}`
  return input.docUrl ? `${base}（详见 ${input.docUrl}）` : base
}

export function toStructuredSetupHint(input: SetupHintPayload): SetupHintPayload {
  return {
    code: input.code,
    summary: input.summary,
    nextAction: input.nextAction,
    ...(input.yamlSnippet ? { yamlSnippet: input.yamlSnippet.trim() } : {}),
    ...(input.docUrl ? { docUrl: input.docUrl } : {}),
  }
}

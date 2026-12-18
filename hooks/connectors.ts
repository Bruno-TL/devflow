// Conectores de envio (Jira, Monday, Slack, Gmail). Puro: classifica pelo nome da ação,
// porque conectores do claude.ai aparecem como mcp__<uuid>__<ação>.

const action = (tool: string) => (tool.startsWith('mcp__') ? tool.split('__')[2] ?? '' : '')

// Mensagem, e-mail, update ou comentário que sai para outras pessoas. Rascunho não conta.
const SEND =
  /(^|_)(send|post|schedule)_?(message|msg|dm|email|mail|draft)s?$|^chat_?post_?message$|^reply_?(to_)?(email|thread|message)$|^create_(update|updates|notification)$|add\w*comment/i

export function sendReason(tool: string): string | null {
  return SEND.test(action(tool))
    ? `devflow: ${tool} envia para fora (mensagem, e-mail, update ou comentário). Confira destino, conta e conteúdo e confirme.`
    : null
}

// Editar/mover no Monday (criar item e update passam por outras regras).
const MONDAY_WRITE = /^(change_item_column_values|change_\w+_value|update_(items|column|group|view|view_table|form|folder|workspace|doc)|move_object)$/

export const mondayWrite = (tool: string) => MONDAY_WRITE.test(action(tool))

// Criar atividade em um tracker (Jira ou Monday).
export const isTrackerCreate = (tool: string) =>
  /^mcp__.*(atlassian.*create.*issue|createJiraIssue|jira_create_issue)/i.test(tool) || /^create_items?$/.test(action(tool))

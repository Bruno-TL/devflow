import { expect, test } from 'claude-code/testing'

import { mondayWrite, outbound, sendBlocked, sendReason, sendRule } from '../hooks/connectors'


test('sendReason: mensagem/e-mail/update saindo pede confirmação', () => {
  for (const t of [
    'mcp__abc-123__slack_send_message', 'mcp__slack__chat_post_message', 'mcp__slack__schedule_message',
    'mcp__abc-123__send_email', 'mcp__gmail__gmail_send_message', 'mcp__gmail__send_draft', 'mcp__gmail__reply_to_thread',
    'mcp__e9101751-f301__create_update', 'mcp__e9101751-f301__create_updates', 'mcp__monday__create_notification',
    'mcp__atlassian__addCommentToJiraIssue', 'mcp__MCP_DOCKER__jira_add_comment',
  ]) expect(sendReason(t)).toContain(t)
  for (const t of [
    'mcp__abc__slack_search_channels', 'mcp__abc__slack_read_channel', 'mcp__gmail__create_draft', 'mcp__gmail__search_threads',
    'mcp__e9101751__get_board_info', 'mcp__e9101751__create_item', 'mcp__atlassian__getJiraIssue', 'mcp__atlassian__createJiraIssue',
    'mcp__claude-in-chrome__computer', 'Bash',
  ]) expect(sendReason(t)).toBeNull()
})

test('mondayWrite: editar no Monday', () => {
  for (const t of ['mcp__e9101751__change_item_column_values', 'mcp__e9101751__update_items', 'mcp__e9101751__move_object', 'mcp__monday__update_column'])
    expect(mondayWrite(t)).toBe(true)
  for (const t of ['mcp__e9101751__create_item', 'mcp__e9101751__get_board_items_page', 'mcp__notion__update_page'])
    expect(mondayWrite(t)).toBe(false)
})

test('outbound: envio, criar atividade e anexar', () => {
  for (const t of ['mcp__abc__slack_send_message', 'mcp__atlassian__createJiraIssue', 'mcp__e9101751__create_item', 'mcp__atlassian__uploadAttachmentToJiraIssue'])
    expect(outbound(t)).toBe(true)
  for (const t of ['mcp__atlassian__getJiraIssue', 'mcp__gmail__create_draft', 'Bash']) expect(outbound(t)).toBe(false)
})

test('sendRule: só projetos liberados em destinations, e só com connectors configurado', () => {
  const projects = [{ name: 'loja', path: '/h/loja' }, { name: 'pessoal', path: '/h/pessoal' }, { name: 'loja-api', path: '/h/loja/api' }]
  expect(sendRule({ projects })).toEqual([]) // sem setup de conectores: não trava
  const noSend = sendRule({ projects, connectors: { gmail: { account: 'a@e.com' } }, destinations: { loja: { gmail: { to: [] } } } })
  expect(noSend).toEqual(['/h/pessoal', '/h/loja/api'])
  const paths = projects.map(p => p.path)
  expect(sendBlocked('/h/pessoal/src', paths, noSend)).toBe('/h/pessoal')
  expect(sendBlocked('/h/loja/front', paths, noSend)).toBeNull()
  expect(sendBlocked('/h/loja/api/x', paths, noSend)).toBe('/h/loja/api') // o mais específico vale
  expect(sendBlocked('/h', paths, noSend)).toBeNull() // fora de projeto: a skill decide
})

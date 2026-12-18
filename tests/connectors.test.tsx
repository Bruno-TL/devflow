import { expect, test } from 'claude-code/testing'

import { mondayWrite, sendReason } from '../hooks/connectors'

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

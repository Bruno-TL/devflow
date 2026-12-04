// Linhas de status dos modos (Dev/PO/QA) para o painel.
import type { Mode } from './projects'

export type ModeStatus = 'ativo' | 'configurado' | 'inativo'
export type ModeRow = { mode: Mode; label: 'Dev' | 'PO' | 'QA'; status: ModeStatus; note?: 'falta setup' | 'em breve' }

export const MODE_LABEL: Record<Mode, 'Dev' | 'PO' | 'QA'> = { dev: 'Dev', po: 'PO', qa: 'QA' }
const STATUS_TEXT: Record<ModeStatus, string> = { ativo: '▶ Ativo', configurado: 'Configurado', inativo: 'Inativo' }

export function modeRows(current: Mode, configured: Mode[]): ModeRow[] {
  return (['dev', 'po', 'qa'] as Mode[]).map(mode => {
    const status: ModeStatus = mode === current ? 'ativo' : configured.includes(mode) ? 'configurado' : 'inativo'
    const note = mode === 'qa' ? 'em breve' : status === 'ativo' && !configured.includes(mode) ? 'falta setup' : undefined
    return { mode, label: MODE_LABEL[mode], status, ...(note ? { note } : {}) }
  })
}

export const rowText = (r: ModeRow): string => r.label.padEnd(6) + STATUS_TEXT[r.status] + (r.note ? ' · ' + r.note : '')

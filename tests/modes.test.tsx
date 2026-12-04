import { expect, test } from 'claude-code/testing'

import { modeRows, rowText } from '../hooks/modes'

test('modeRows', async () => {
  expect(modeRows('po', ['dev', 'po']).map(rowText)).toEqual(['Dev   Configurado', 'PO    ▶ Ativo', 'QA    Inativo'])
  expect(modeRows('dev', []).map(rowText)).toEqual(['Dev   ▶ Ativo · falta setup', 'PO    Inativo', 'QA    Inativo'])
  expect(modeRows('qa', ['dev']).map(rowText)[2]).toBe('QA    ▶ Ativo · falta setup')
  expect(modeRows('qa', ['qa']).map(rowText)[2]).toBe('QA    ▶ Ativo')
})

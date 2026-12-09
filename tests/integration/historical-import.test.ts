import 'fake-indexeddb/auto'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { createHistoryRepository } from '../../src/services/import-export/history'
import { previewSheets, readWorkbook, type WorkbookSheet } from '../../src/services/import-export/workbook'

const today = '2025-03-01'
const workbook: WorkbookSheet[] = [{
  sheet: 'Purchases',
  data: [
    ['ID', 'Item', 'Date', 'Amount', 'Additional Cost', 'Customer email'],
    ['P-001', 'Sony A6000', new Date('2025-01-15T00:00:00Z'), '18000.13', null, 'synthetic@example.invalid'],
    [null, null, null, null, null, null],
    ['P-002', 'Sony A6000', '01/02/25', null, '0', null],
  ],
}, {
  sheet: 'Sales',
  data: [
    ['ID', 'Item', 'Date', 'Amount', 'Purchase ID'],
    ['S-001', 'Sony A6000', '2025-02-01', 25000, 'P-001'],
  ],
}, { sheet: 'Dashboard', data: [['Total revenue'], [999999999]] }]

let repository: ReturnType<typeof createHistoryRepository>
beforeEach(() => { repository = createHistoryRepository(crypto.randomUUID()) })
afterEach(async () => { await repository.db.delete() })

test('previews source rows, preserves unknowns, ignores summaries and never treats candidate links as confirmed', () => {
  const preview = previewSheets('Synthetic.xlsx', workbook, today)
  expect(preview.ignored).toEqual(['Dashboard'])
  expect(preview.rows).toHaveLength(3)
  expect(preview.rows[0]).toMatchObject({
    sourceFile: 'Synthetic.xlsx', sourceSheet: 'Purchases', sourceRow: 2,
    date: '2025-01-15', amount: 1800013, additionalCost: null,
  })
  expect(JSON.stringify(preview)).not.toContain('synthetic@example.invalid')
  expect(preview.rows[1]).toMatchObject({ sourceRow: 4, amount: null, date: null, additionalCost: 0 })
  expect(preview.rows[2]).toMatchObject({
    candidatePurchaseId: 'P-001', issues: expect.arrayContaining(['Confirm the sale outcome']),
  })
})

test('stages after explicit confirmation and repeated or concurrent imports write each exact row only once', async () => {
  const preview = previewSheets('Synthetic.xlsx', workbook, today)
  await repository.inspect(preview)
  expect(await repository.read()).toEqual([])
  const results = await Promise.all([repository.confirm(preview), repository.confirm(preview)])
  expect(results).toHaveLength(2)
  expect(results).toContainEqual({ added: 3, duplicates: 0 })
  expect(results).toContainEqual({ added: 0, duplicates: 3 })
  const repeat = await repository.inspect(previewSheets('Renamed.xlsx', workbook, today))
  expect(repeat.every((row) => row.duplicate)).toBe(true)

  const version = repository.db.name
  repository.db.close()
  repository = createHistoryRepository(version)
  expect(await repository.read()).toHaveLength(3)
})

test('retains conflicting revisions as reconciliation issues rather than overwriting history', async () => {
  await repository.confirm(previewSheets('Synthetic.xlsx', workbook, today))
  const revision = previewSheets('Revised.xlsx', [{
    sheet: 'Purchases',
    data: [['ID', 'Item', 'Date', 'Amount'], ['P-001', 'Sony A6000', '2025-01-15', 19000]],
  }], today)
  expect((await repository.inspect(revision))[0]).toMatchObject({
    duplicate: false, issues: expect.arrayContaining(['Source ID conflicts with another row']),
  })
  await repository.confirm(revision)
  expect(await repository.read()).toHaveLength(4)
  expect(await repository.read()).toContainEqual(expect.objectContaining({
    sourceFile: 'Revised.xlsx', issues: expect.arrayContaining(['Source ID conflicts with another row']),
  }))
})

test('rejects macro-enabled workbooks before reading', async () => {
  await expect(readWorkbook(new File([], 'Synthetic.xlsm'))).rejects.toThrow('Macro-enabled')
})

test('decodes an actual synthetic XLSX and retains the Excel row number and centavos', async () => {
  // Minimal Office Open XML fixture: Purchases header on row 1, blank row 2, synthetic purchase on row 3.
  const encoded = [
    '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',
  ].join('')
  const file = new File([Uint8Array.from(atob(encoded), (character) => character.charCodeAt(0))], 'Synthetic.xlsx')
  const preview = await readWorkbook(file)
  expect(preview.rows).toHaveLength(1)
  expect(preview.rows[0]).toMatchObject({
    sourceRow: 3, amount: 1800013, externalId: 'P-001', item: 'Synthetic Sony A6000',
  })
})

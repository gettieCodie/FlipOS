import { expect, test, type Page } from '@playwright/test'

async function seedReview(page: Page, includeOutcomes = false) {
  await page.goto('/#overview')
  // Seed only this isolated test browser with synthetic staged data.
  await page.evaluate(async (includeOutcomes) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('flipos-historical-review', 10)
      request.onupgradeneeded = () => request.result.createObjectStore('rows', { keyPath: 'id' }).createIndex('identity', 'identity')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction('rows', 'readwrite')
        const table = transaction.objectStore('rows')
        const base = { identity: null, externalId: null, sourceFile: 'synthetic.xlsx', sourceRow: 2, date: '2025-01-02',
          additionalCost: null, candidatePurchaseId: null, candidateSaleId: null, issues: [] }
        table.add({ ...base, id: 'test-candidate', candidatePurchaseId: 'P1', candidateSaleId: 'S1', kind: 'candidate link', sourceSheet: 'Candidate Links', amount: null })
        table.add({ ...base, id: 'test-purchase', externalId: 'P1', kind: 'purchase', sourceSheet: 'Purchases', item: 'Synthetic review camera', amount: 1800000 })
        table.add({ ...base, id: 'test-sale', externalId: 'S1', outcome: includeOutcomes ? 'completed' : undefined, kind: 'sale', sourceSheet: 'Sales', item: 'Synthetic review camera', amount: 2500000 })
        transaction.oncomplete = () => resolve()
        transaction.onabort = () => reject(transaction.error)
      })
    } finally { db.close() }
  }, includeOutcomes)
}

test('Review Center posts only approved staged transactions and shows their ledger links', async ({ page }) => {
  await seedReview(page)
  await page.goto('/#review')
  const filter = page.getByLabel('Filter review rows')
  await filter.selectOption('candidate link')
  await expect(page.getByRole('button', { name: 'Review purchase' })).toHaveCount(0)
  await filter.selectOption('purchase')
  await page.getByRole('button', { name: 'Review purchase' }).click()
  await page.getByRole('checkbox', { name: /I verified this row/ }).check()
  await page.getByRole('button', { name: 'Approve and post' }).click()
  await expect(page.getByText('Posted to ledger', { exact: true })).toBeVisible()
  await filter.selectOption('sale')
  await page.getByRole('button', { name: 'Review sale' }).click()
  const unit = page.getByLabel('Exact inventory unit')
  await expect(unit).toHaveValue('')
  await unit.selectOption({ index: 1 })
  await page.getByRole('checkbox', { name: /I verified this row/ }).check()
  await page.getByRole('button', { name: 'Approve and post' }).click()
  await expect(page.getByText('Posted to ledger', { exact: true })).toBeVisible()
  await page.reload()
  await filter.selectOption('sale')
  await page.getByRole('button', { name: 'View record' }).click()
  await expect(page.getByRole('dialog')).toContainText('Synthetic review camera')
  await expect(page.getByRole('dialog')).toContainText('synthetic.xlsx / Sales / Row 2')
})

test('bulk-posts validated transactions and verifies a candidate without creating another sale', async ({ page }) => {
  await seedReview(page, true)
  await page.goto('/#review')
  await page.getByRole('button', { name: 'Select all eligible in batch' }).click()
  await page.getByRole('button', { name: 'Approve selected' }).click()
  const confirmation = page.getByRole('dialog', { name: 'Confirm historical import' })
  await expect(confirmation).toContainText('1 purchases / 1 sales')
  await confirmation.getByRole('checkbox').check()
  await confirmation.getByRole('button', { name: 'Confirm bulk import' }).click()
  await expect(page.getByText('Posted 2 transactions.')).toBeVisible()

  await page.getByRole('button', { name: 'Reconciliation Center' }).click()
  await page.getByLabel('Filter review rows').selectOption('candidate link')
  await page.getByRole('button', { name: 'Verify Match' }).click()
  const match = page.getByRole('dialog', { name: 'Verify inventory match' })
  await expect(match).toContainText('Workbook proposed P1')
  await match.getByRole('button', { name: 'Select proposed purchase' }).click()
  await expect(match.getByText(/Projected contribution/)).toContainText('7,000.00')
  await match.getByRole('button', { name: 'Confirm match' }).click()
  await expect(page.getByRole('listitem').getByText('resolved', { exact: true })).toBeVisible()
  await page.reload()
  await page.getByLabel('Filter review rows').selectOption('candidate link')
  await expect(page.getByRole('listitem').getByText('resolved', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Verify Match' })).toHaveCount(0)
  await page.screenshot({ path: test.info().outputPath('review-center.png') })
})

import { expect, test } from '@playwright/test'

test('confirms Taglish drafts and preserves chat and profit after reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'How was business today?' })).toBeVisible()
  await page.getByRole('button', { name: 'New Conversation' }).click()
  async function send(message: string) {
    await page.getByLabel('Message FlipOS').fill(message)
    await page.getByRole('button', { name: 'Send message' }).click()
  }

  await send('Bumili ako ng Sony A6000 for 18k.')
  const purchase = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Purchase draft' }) })
  await expect(purchase.getByLabel('Amount (PHP)')).toHaveValue('18000')
  await expect(purchase.getByLabel('Item name')).toHaveValue('Sony A6000')
  await purchase.getByLabel('Additional acquisition costs').fill('0')
  await purchase.getByRole('button', { name: 'Confirm purchase' }).dblclick()
  await expect(page.getByText('Purchase saved · Sony A6000')).toHaveCount(1)
  await page.getByRole('button', { name: 'Inventory', exact: true }).click()
  await expect(page.getByText('Sony A6000', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^(AI Assistant|Chat)$/ }).click()

  await send('Nabenta ko yung Sony A6000 for 25k, fully paid.')
  const sale = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Sale draft · Sony A6000' }) })
  await expect(sale.getByLabel('Inventory unit')).not.toHaveValue('')
  await sale.getByLabel('Direct selling costs').fill('0')
  await sale.getByRole('button', { name: 'Confirm sale' }).click()
  await expect(page.getByText('Sale saved · Sony A6000')).toBeVisible()

  await send('Nagastos ako ng 200 sa shipping.')
  const expense = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Expense draft' }) })
  await expect(expense.getByLabel('Amount (PHP)')).toHaveValue('200')
  await expense.getByLabel('Expense classification').selectOption({ index: 2 })
  await expense.getByRole('button', { name: 'Confirm expense' }).click()
  await expect(page.getByText(/Expense saved/)).toBeVisible()

  await page.getByRole('button', { name: 'Inventory', exact: true }).click()
  await expect(page.getByText('Sold · ₱25,000.00')).toBeVisible()
  await page.getByRole('button', { name: 'Overview', exact: true }).click()
  await expect(page.locator('.metrics').getByText('₱25,000.00', { exact: true })).toBeVisible()
  await expect(page.getByText('Gross profit on matched sales').locator('..')).toContainText('₱7,000.00')
  await expect(page.getByText('Contribution after known selling costs').locator('..')).toContainText('₱6,800.00')
  await page.reload()
  await expect(page.locator('.metrics').getByText('₱6,800.00', { exact: true })).toBeVisible()
  const more = page.getByRole('button', { name: 'More', exact: true })
  if (await more.isVisible()) await more.click()
  await page.getByRole('button', { name: 'Bumili ako ng Sony A6000 for 18k.' }).click()
  await expect(page.getByText('Purchase saved · Sony A6000')).toHaveCount(1)
  await expect(page.getByText('Sale saved · Sony A6000')).toBeVisible()
  await expect(page.getByText(/Expense saved/)).toBeVisible()
})

test('online opt-in validates mocked inference, and failed requests can retry locally', async ({ page }) => {
  await page.goto('/')
  let sent = 0
  await page.route('**/api/assistant', async (route) => {
    sent++
    await route.fulfill({ json: { proposals: [{ kind: 'arbitrary_write' }] } })
  })
  await page.getByLabel('Use online AI').check()
  await page.getByLabel('Message FlipOS').fill('I bought a synthetic camera for 42.50')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByText('Could not validate the extraction.', { exact: false })).toBeVisible()
  expect(sent).toBe(1)
  await page.getByRole('button', { name: 'Use local extraction' }).click()
  await expect(page.getByRole('heading', { name: 'Purchase draft' })).toBeVisible()
  await page.getByRole('button', { name: 'Reject', exact: true }).click()
  await expect(page.getByText(/Purchase rejected/)).toBeVisible()
  expect(sent).toBe(1)
})

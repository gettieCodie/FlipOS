import { expect, test, type Page } from '@playwright/test'

async function navigate(page: Page, name: 'Customers' | 'Reminders') {
  const more = page.getByRole('button', { name: 'More', exact: true })
  if (await more.isVisible()) await more.click()
  await page.getByRole('button', { name, exact: true }).click()
}

test('customer follow-up and reminder workflows persist after reload', async ({ page }) => {
  await page.goto('/')
  await navigate(page, 'Customers')
  await page.getByRole('button', { name: 'Add customer' }).click()
  await page.getByLabel('Name or nickname').fill('Synthetic Buyer')
  await page.getByRole('button', { name: 'Save customer' }).click()
  await page.getByRole('button', { name: 'Add request' }).click()
  await page.getByLabel('Requested product').fill('Synthetic Camera')
  await page.getByLabel('Follow-up date').fill('2025-01-03')
  await page.getByRole('button', { name: 'Save request' }).click()
  await expect(page.getByText('Synthetic Camera', { exact: true })).toBeVisible()

  await navigate(page, 'Reminders')
  await expect(page.getByText('Synthetic Camera', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'View customer' }).click()
  await expect(page.getByRole('heading', { name: 'Synthetic Buyer' })).toBeVisible()
  await expect(page).toHaveURL(/#customers\/[a-f0-9-]+$/)
  await navigate(page, 'Reminders')
  await page.getByRole('button', { name: 'New reminder' }).click()
  await page.getByLabel('Reminder title').fill('Synthetic stock count')
  await page.getByRole('button', { name: 'Save reminder' }).click()
  await page.reload()
  await expect(page.getByText('Synthetic stock count', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Complete reminder' }).click()
  await expect(page.getByRole('button', { name: 'Reopen reminder' })).toBeVisible()
  await page.getByRole('button', { name: 'Complete follow-up' }).click()
  await expect(page.getByText('No active requests have a follow-up date.')).toBeVisible()
})

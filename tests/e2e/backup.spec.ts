import { expect, test } from '@playwright/test'

test('downloads and previews an encrypted backup, then restores it in an empty browser context', async ({ page, browser, baseURL }) => {
  await page.goto('/')
  await page.getByLabel('Message FlipOS').fill('I bought a synthetic backup camera for 123.45.')
  await page.getByRole('button', { name: 'Send message' }).click()
  await page.getByRole('button', { name: 'Confirm purchase' }).click()
  await expect(page.getByText(/Purchase saved/)).toBeVisible()
  await page.goto('/#reminders')
  const reminder = page.getByRole('region', { name: 'Backup reminder' })
  await expect(reminder.getByText('No valid backup date recorded in this browser.')).toBeVisible()
  await reminder.getByRole('button', { name: 'Open backup settings' }).click()
  await page.getByLabel('New backup password').fill('synthetic-browser-password')
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download encrypted backup' }).click()
  const download = await downloadEvent
  const path = await download.path()
  await expect(page.getByText(/Encrypted backup prepared/)).toBeVisible()
  const date = download.suggestedFilename().slice(7, 17)
  await page.goto('/#reminders')
  await expect(reminder.getByText('Recent backup / Last prepared: ' + date)).toBeVisible()
  await page.clock.setFixedTime(new Date(Date.parse(date) + 7 * 86_400_000))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(reminder.getByText('Backup due / Last prepared: ' + date)).toBeVisible()

  const restored = await browser.newContext({ baseURL, viewport: page.viewportSize() ?? undefined })
  try {
    const empty = await restored.newPage()
    await empty.goto('/#settings')
    await empty.getByLabel('Backup file').setInputFiles(path)
    await empty.getByLabel('Backup password', { exact: true }).fill('synthetic-browser-password')
    await empty.getByRole('button', { name: 'Preview restore' }).click()
    await expect(empty.getByText('1 purchases, 0 sales, 0 expenses, 1 conversations')).toBeVisible()
    await empty.getByRole('button', { name: 'Confirm restore' }).click()
    await expect(empty.getByText('Ledger restored.')).toBeVisible()
    await empty.getByRole('button', { name: 'Inventory', exact: true }).click()
    await expect(empty.getByText('a synthetic backup camera', { exact: true })).toBeVisible()
  } finally { await restored.close() }
})

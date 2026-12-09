import { expect, test } from '@playwright/test'

test('downloads and previews an encrypted backup, then restores it in an empty browser context', async ({ page, browser, baseURL }) => {
  async function settings(target: typeof page) {
    const more = target.getByRole('button', { name: 'More', exact: true })
    if (await more.isVisible()) await more.click()
    await target.getByRole('button', { name: 'Settings', exact: true }).click()
  }

  await page.goto('/')
  await page.getByLabel('Message FlipOS').fill('I bought a synthetic backup camera for 123.45.')
  await page.getByRole('button', { name: 'Send message' }).click()
  await page.getByRole('button', { name: 'Confirm purchase' }).click()
  await expect(page.getByText(/Purchase saved/)).toBeVisible()
  await settings(page)
  await page.getByLabel('New backup password').fill('synthetic-browser-password')
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download encrypted backup' }).click()
  const download = await downloadEvent
  const path = await download.path()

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

import { expect, test } from '@playwright/test'

test('production app shell reloads offline and can save and retry a pending message', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'How was business today?' })).toBeVisible()
  await page.getByLabel('Use online AI').check()
  await page.getByLabel('Message FlipOS').fill('I bought a synthetic camera for 100.')
  await page.getByRole('button', { name: 'Send message' }).click()
  await expect(page.getByText('Saved locally. Retry online when connected, or use local extraction.')).toBeVisible()
  await page.getByRole('button', { name: 'Use local extraction' }).click()
  await expect(page.getByRole('heading', { name: 'Purchase draft' })).toBeVisible()
  await page.getByRole('button', { name: 'Confirm purchase' }).click()
  await expect(page.getByText(/Purchase saved/)).toBeVisible()
})

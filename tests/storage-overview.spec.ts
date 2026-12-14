import { expect, test } from '@playwright/test'
import { createMockState, installApiMocks } from './support/mockData'

test('management shows visual Blob and database storage usage', async ({ page }) => {
  const state = createMockState()
  state.adminAuthenticated = true
  await installApiMocks(page, state)
  await page.goto('/admin')

  await expect(page.getByRole('heading', { name: 'Storage overview' })).toBeVisible()
  await expect(page.getByRole('img', { name: /Blob storage: 25% used/ })).toBeVisible()
  await expect(page.getByRole('img', { name: /Database: 40% used/ })).toBeVisible()
  await expect(page.getByText('8 stored files')).toBeVisible()
})

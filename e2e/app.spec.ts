import { expect, test, type Page } from '@playwright/test'

const ELEMENT_NAMES = {
  H: /^Hydrogen,/,
  O: /^Oxygen,/,
  Na: /^Sodium,/,
  Cl: /^Chlorine,/,
} as const

/** Add an element using the keyboard flow (focus the tile, Space, Enter). */
async function addElement(page: Page, symbol: keyof typeof ELEMENT_NAMES) {
  await page.getByRole('button', { name: ELEMENT_NAMES[symbol] }).focus()
  await page.keyboard.press(' ')
  await page.keyboard.press('Enter')
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()
})

test('adds an element and inspects its metrics', async ({ page }) => {
  await addElement(page, 'H')
  await addElement(page, 'O')

  await expect(page.getByTestId('workbench-dropzone')).toContainText('H')
  await expect(page.getByTestId('workbench-dropzone')).toContainText('O')

  await page.getByRole('button', { name: 'Progress', exact: true }).click()
  await expect(page.getByRole('img', { name: /Energy path/ })).toBeVisible()

  await page.getByRole('button', { name: 'Verdict', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Virtual vs reality verdict' })).toBeVisible()
})

test('drags an element into the workbench', async ({ page }) => {
  const tile = page.getByRole('button', { name: ELEMENT_NAMES.Cl })
  const dropzone = page.getByTestId('workbench-dropzone')
  await tile.dragTo(dropzone)
  await expect(dropzone).toContainText('Cl')
})

test('generates results, switches to a plasma state and compares pins', async ({ page }) => {
  for (const symbol of ['H', 'O', 'Na'] as const) await addElement(page, symbol)

  await page.getByRole('button', { name: 'Browser', exact: true }).click()
  await page.getByRole('button', { name: 'Generate 50 results' }).click()
  await expect(page.getByText(/\d+ of \d+ results/)).toBeVisible()

  const listbox = page.getByRole('listbox', { name: 'Results' })
  await listbox.focus()
  await page.keyboard.press('ArrowDown')
  await expect(listbox.locator('[aria-selected="true"]')).toHaveCount(1)

  // Exotic conditions: force the plasma state.
  await page.getByRole('button', { name: 'States', exact: true }).click()
  await page.getByRole('button', { name: /Apply ~12000 K/ }).click()
  await expect(page.getByText(/current:/)).toContainText('plasma')

  // Compare two pinned runs.
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  await page.getByRole('button', { name: 'Pin current result' }).click()
  await addElement(page, 'Cl')
  await page.getByRole('button', { name: 'Pin current result' }).click()
  await expect(page.getByRole('list', { name: 'Pinned results' }).getByRole('listitem')).toHaveCount(2)
  await expect(page.getByRole('table', { name: /Metric comparison/ })).toBeVisible()
})

test('exports the run as JSON', async ({ page }) => {
  await addElement(page, 'Na')
  await addElement(page, 'Cl')

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export JSON' }).click()
  expect((await download).suggestedFilename()).toMatch(/^element-forge-[0-9a-f]+\.json$/)
})

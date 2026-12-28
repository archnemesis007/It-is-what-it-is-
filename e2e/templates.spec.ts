import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { createBlank, rampImage } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const rows = (page: Page) => page.getByRole('region', { name: /preview$/ })

interface Saved {
  name: string
  doc: { ratio: string; slides: object[]; elements: { type: string; assetId?: string | null }[] }
}

/** Everything in one part of the storage. */
async function stored(page: Page, store: 'projects' | 'templates' | 'assets') {
  return page.evaluate(
    (name) =>
      new Promise<Saved[]>((resolve) => {
        const open = indexedDB.open('carousel-studio')
        open.onsuccess = () => {
          const all = open.result.transaction(name).objectStore(name).getAll()
          all.onsuccess = () => {
            open.result.close()
            resolve(all.result as Saved[])
          }
        }
      }),
    store,
  )
}

async function addPhoto(page: Page) {
  await page.getByTestId('photo-input').setInputFiles(await rampImage(page, 'photo.png', 600, 400))
  await expect(button(page, 'Replace')).toBeVisible()
  // Drafts are saved a moment after the last change.
  await page.waitForTimeout(1500)
}

test('templates can be searched, filtered and kept as favourites', async ({ page }) => {
  await page.goto('/')
  const all = await rows(page).count()
  expect(all).toBeGreaterThanOrEqual(30)
  const search = page.getByRole('searchbox', { name: 'Search templates' })
  await search.fill('valentine')
  await expect(rows(page)).toHaveCount(1)
  await button(page, 'Favourite Heart to heart').click()
  await search.fill('nothing like this')
  await button(page, 'Show all templates').click()
  await expect(rows(page)).toHaveCount(all)

  await button(page, 'New').click()
  await expect(rows(page)).toHaveCount(12)
  await page.reload()
  await button(page, 'Favourites').click()
  await expect(rows(page)).toHaveCount(1)
  await button(page, 'Favourite Heart to heart').click()
  await expect(rows(page)).toHaveCount(all)
})

test('only templates near the screen are drawn, and the rest on the way down', async ({ page }) => {
  await page.goto('/')
  const pictures = page.locator('section', { has: page.locator('#templates') }).locator('img')
  await expect(pictures.nth(3)).toBeAttached()
  await page.waitForTimeout(1000)
  expect(await pictures.count()).toBeLessThan(20)
  await button(page, 'Use Camera roll').scrollIntoViewIfNeeded()
  await expect(
    page.getByRole('region', { name: 'Camera roll preview' }).locator('img'),
  ).toBeVisible()
})

test('a template goes after the slides of a draft, and can be undone', async ({ page }) => {
  await createBlank(page, 2)
  await button(page, 'Shape').click()
  await page.getByRole('main').click({ position: { x: 10, y: 10 } })
  await button(page, 'Templates').click()
  // Profile grids have no slides to add.
  await expect(button(page, 'Add Pinned row')).toHaveCount(0)
  await button(page, 'Add Heart to heart').click()
  await page.waitForTimeout(1500)
  let [draft] = await stored(page, 'projects')
  expect(draft!.doc.slides).toHaveLength(6)
  await button(page, 'Undo').click()
  await page.waitForTimeout(1500)
  ;[draft] = await stored(page, 'projects')
  expect(draft!.doc.slides).toHaveLength(2)
  expect(draft!.doc.elements).toHaveLength(1)
})

test('a saved template keeps its photos when the draft is gone, and is in the backup', async ({
  page,
  browser,
}) => {
  await createBlank(page, 1)
  await addPhoto(page)
  await page.goto('/')
  await button(page, 'Save Untitled carousel as a template').click()
  await page.getByLabel('Template name').fill('Mine')
  await page.getByRole('switch', { name: 'Keep my photos in it' }).click()
  await button(page, 'Save template').click()
  await expect(button(page, 'Use Mine')).toBeVisible()

  // Photos nothing uses are cleared away a day later, when a draft is deleted.
  await page.clock.setSystemTime(Date.now() + 3 * 24 * 60 * 60 * 1000)
  await button(page, 'Delete Untitled carousel').click()
  await button(page, 'Delete draft').click()
  await expect(page.getByText('No drafts yet')).toBeVisible()
  expect(await stored(page, 'assets')).toHaveLength(1)

  await button(page, 'Back up').click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button(page, 'Save backup').click(),
  ])
  const buffer = await readFile(await download.path())
  const context = await browser.newContext()
  const fresh = await context.newPage()
  await fresh.goto('/')
  await fresh
    .getByTestId('backup-input')
    .setInputFiles({ name: 'b.carousel', mimeType: 'application/octet-stream', buffer })
  await expect(fresh.getByText('Restored 1 saved template.')).toBeVisible()
  await button(fresh, 'Use Mine').click()
  await expect(fresh.locator('canvas').first()).toBeVisible()
  const [draft] = await stored(fresh, 'projects')
  expect(draft!.doc.elements[0]!.assetId).toBeTruthy()
  expect(await stored(fresh, 'assets')).toHaveLength(1)
  await context.close()
})

test('saved from the editor, a template has empty frames, and can be deleted', async ({ page }) => {
  await createBlank(page, 1)
  await addPhoto(page)
  await page.getByRole('main').click({ position: { x: 10, y: 10 } })
  await button(page, 'Templates').click()
  await button(page, 'Save this draft as a template').click()
  await button(page, 'Save template').click()
  await expect(page.getByText(/under Yours/)).toBeVisible()
  const [template] = await stored(page, 'templates')
  expect(template!.doc.elements).toMatchObject([{ type: 'photo', assetId: null }])

  await page.goto('/')
  await button(page, 'Yours').click()
  await expect(rows(page)).toHaveCount(1)
  await button(page, 'Delete template Untitled carousel').click()
  await button(page, 'Delete template').click()
  await expect(button(page, 'Yours')).toHaveCount(0)
  expect(await stored(page, 'templates')).toEqual([])
  expect(await stored(page, 'projects')).toHaveLength(1)
})

test('single posts and stories start in one tap', async ({ page }) => {
  await page.goto('/')
  await button(page, 'New blank').click()
  await button(page, 'Story').click()
  await expect(page.locator('canvas').first()).toBeVisible()
  const [draft] = await stored(page, 'projects')
  expect(draft).toMatchObject({ name: 'Untitled story', doc: { ratio: '9:16' } })
  expect(draft!.doc.slides).toHaveLength(1)
})

test('the home header stays reachable, and clear of the status bar, while scrolling', async ({
  page,
}) => {
  await page.goto('/')
  await expect(button(page, 'New blank')).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.locator('header')).toBeVisible()
  // The stuck header is on top and its buttons work, not hidden under anything.
  await button(page, 'New blank').click()
  await expect(page.getByRole('heading', { name: 'New blank project' })).toBeVisible()
  await button(page, 'Close').click()
})

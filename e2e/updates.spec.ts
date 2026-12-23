import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import { expect, test } from '@playwright/test'

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
}

// A subfolder, because that is where GitHub Pages puts the app.
const BASE = '/some-repo/'

let folder: string
let server: Server
let url: string

test.beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'release-'))
  await cp('dist', folder, { recursive: true })
  server = createServer((request, response) => {
    const path = new URL(request.url!, 'http://localhost').pathname
    const name = path.startsWith(BASE) ? path.slice(BASE.length) || 'index.html' : 'outside'
    readFile(join(folder, name)).then(
      (body) => {
        response.setHeader('Content-Type', TYPES[extname(name)] ?? 'application/octet-stream')
        response.end(body)
      },
      () => {
        response.statusCode = 404
        response.end()
      },
    )
  })
  await new Promise<void>((ready) => server.listen(0, ready))
  url = `http://localhost:${(server.address() as AddressInfo).port}${BASE}`
})

test.afterEach(async () => {
  server.closeAllConnections()
  server.close()
  await rm(folder, { recursive: true })
})

/** Publishes a new version whose browser tab title is `title`. */
async function release(title: string) {
  const page = join(folder, 'index.html')
  await writeFile(
    page,
    (await readFile(page, 'utf8')).replace(/<title>.*<\/title>/, `<title>${title}</title>`),
  )
  const worker = join(folder, 'sw.js')
  await writeFile(
    worker,
    (await readFile(worker, 'utf8')).replace(/CACHE = .*/, `CACHE = PREFIX + '${title}'`),
  )
}

test('works offline, then updates when asked without losing drafts', async ({ page, context }) => {
  await page.goto(url)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect(page.getByRole('button', { name: 'Update' })).toBeHidden()

  // With the server gone, only the copy on the device can answer.
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button', { name: 'Use Camera roll' }).click()
  await expect(page.locator('canvas').first()).toBeVisible()
  await page.getByRole('button', { name: 'Back to drafts' }).click()
  const draft = page.getByRole('button', { name: 'Open Camera roll' })
  await expect(draft).toBeVisible()
  await context.setOffline(false)

  await release('Version two')
  // What happens when someone returns to the app.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(page.getByRole('button', { name: 'Update' })).toBeVisible()
  await expect(page).toHaveTitle('Carousel Studio')

  await page.getByRole('button', { name: 'Update' }).click()
  await expect(page).toHaveTitle('Version two')
  await expect(page.getByRole('button', { name: 'Update' })).toBeHidden()
  await draft.click()
  await expect(page.locator('canvas').first()).toBeVisible()
  expect(await page.evaluate(() => caches.keys())).toEqual(['carousel-studio-app-Version two'])
})

test('a new version also starts by itself once the app has been closed', async ({ context }) => {
  const first = await context.newPage()
  await first.goto(url)
  await first.evaluate(() => navigator.serviceWorker.ready)
  await first.reload()
  await release('Version two')
  await first.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await expect(first.getByRole('button', { name: 'Update' })).toBeVisible()
  await first.close()

  await expect(async () => {
    const next = await context.newPage()
    await next.goto(url)
    const title = await next.title()
    await next.close()
    expect(title).toBe('Version two')
  }).toPass()
})

import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { APP_NAME } from './app'

test('the browser tab and the installed app use the same name as the interface', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  expect(manifest.name).toBe(APP_NAME)
  expect(readFileSync('index.html', 'utf8')).toContain(`<title>${APP_NAME}</title>`)
})

test('an Android update finds the drafts of the version before it', () => {
  // Android keeps drafts under the app's id and the page's address. Changing any of these would make every
  // draft on every phone disappear, so this test must never be changed to fit.
  const { appId, appName, server } = JSON.parse(readFileSync('capacitor.config.json', 'utf8'))
  expect(appId).toBe('app.seamless.carouselstudio')
  expect(server).toEqual({ androidScheme: 'https', hostname: 'localhost' })
  expect(appName).toBe(APP_NAME)
  const gradle = readFileSync('android/app/build.gradle', 'utf8')
  expect(gradle).toContain('applicationId "app.seamless.carouselstudio"')
  expect(readFileSync('src/storage/db.ts', 'utf8')).toContain("openDB<Schema>('carousel-studio',")
})

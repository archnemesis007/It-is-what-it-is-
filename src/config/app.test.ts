import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { APP_NAME } from './app'

test('the browser tab and the installed app use the same name as the interface', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  expect(manifest.name).toBe(APP_NAME)
  expect(readFileSync('index.html', 'utf8')).toContain(`<title>${APP_NAME}</title>`)
})

test('an Android update finds the drafts of the version before it', () => {
  // Android keeps drafts under the app's id and the page's address. This id replaced
  // app.seamless.carouselstudio in 0.1.8 on purpose when the app was renamed seamless; drafts in the old
  // app carry over only through a backup. Changing it again would strand the drafts of everyone on
  // seamless, so change this expectation only with that in mind.
  const { appId, appName, server } = JSON.parse(readFileSync('capacitor.config.json', 'utf8'))
  expect(appId).toBe('com.archnemesis007.seamless')
  expect(server).toEqual({ androidScheme: 'https', hostname: 'localhost' })
  expect(appName).toBe(APP_NAME)
  const gradle = readFileSync('android/app/build.gradle', 'utf8')
  expect(gradle).toContain('applicationId "com.archnemesis007.seamless"')
  expect(readFileSync('src/storage/db.ts', 'utf8')).toContain("openDB<Schema>('carousel-studio',")
})

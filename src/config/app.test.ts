import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { APP_NAME } from './app'

test('the browser tab and the installed app use the same name as the interface', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  expect(manifest.name).toBe(APP_NAME)
  expect(readFileSync('index.html', 'utf8')).toContain(`<title>${APP_NAME}</title>`)
})

test('the Android app cannot reach a network', () => {
  // No INTERNET permission means Android itself stops the app using mobile data or Wi-Fi, whatever the
  // code tries. Everything is bundled in the app, so there is nothing to fetch. The build also fails if
  // a library's merged manifest adds a network permission (scripts/android/build.sh).
  const manifest = readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8')
  expect(manifest).not.toContain('android.permission.INTERNET')
  expect(manifest).not.toContain('ACCESS_NETWORK_STATE')
  expect(manifest).not.toContain('ACCESS_WIFI_STATE')
  expect(manifest).toContain('android:usesCleartextTraffic="false"')
  expect(manifest).toContain('android:networkSecurityConfig="@xml/network_security_config"')
  expect(
    readFileSync('android/app/src/main/res/xml/network_security_config.xml', 'utf8'),
  ).toContain('cleartextTrafficPermitted="false"')
})

test('the WebView keeps no HTTP disk cache of the bundled app', () => {
  // Android counts WebView caches as user data, and they grew by megabytes just from opening the
  // templates. Every file is served from inside the APK, so the cache buys nothing: LOAD_NO_CACHE
  // refuses new entries, and the startup clear removes what older versions left behind.
  const main = readFileSync(
    'android/app/src/main/java/com/archnemesis007/seamless/MainActivity.java',
    'utf8',
  )
  expect(main).toContain('setCacheMode(WebSettings.LOAD_NO_CACHE)')
  expect(main).toContain('clearCache(true)')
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

/**
 * Proves on an emulator that updating keeps everyone's work: installs the older app, makes a draft with a
 * photo, installs the newer app over it, and checks that nothing changed. When the older app is Carousel
 * Studio and the newer is seamless, installing over it is impossible (the rename changed the app's id, so
 * Android sees a new app), and the draft crosses in a backup file instead, which is checked too. Also tries
 * what only the Android
 * app can do. Nothing is published unless this passes.
 *
 * node test-update.mjs <older.apk> <newer.apk>
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { _android } from '@playwright/test'

/** seamless, and the app it replaced in 0.1.8 when it was renamed. The older APK in a run may be either
 * the last seamless release (a normal update) or the last Carousel Studio one (the rename). */
const OLD_APP = 'app.seamless.carouselstudio'
const OLD_NAME = 'Carousel Studio'
const APP = 'com.archnemesis007.seamless'
const APP_NAME = 'seamless'
const [older, newer] = process.argv.slice(2)
const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 2 ** 26 })
const pause = (ms) => new Promise((done) => setTimeout(done, ms))
const pressBack = async () => {
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK')
  await pause(1500)
}

mkdirSync('screens', { recursive: true })
const screen = (name) =>
  writeFileSync(
    `screens/${name}.png`,
    execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 2 ** 26 }),
  )

const version = (pkg = APP) => {
  const text = adb('shell', 'dumpsys', 'package', pkg)
  return { code: Number(/versionCode=(\d+)/.exec(text)[1]), name: /versionName=(\S+)/.exec(text)[1] }
}

async function start(pkg = APP) {
  adb('shell', 'am', 'start', '-W', '-n', `${pkg}/.MainActivity`)
  // A new connection each time: the page belongs to the process that was just started.
  const [device] = await _android.devices()
  const page = await (await device.webView({ pkg }, { timeout: 60_000 })).page()
  page.setDefaultTimeout(30_000)
  await page.getByRole('heading', { name: pkg === OLD_APP ? OLD_NAME : APP_NAME }).waitFor()
  return { device, page, button: (name) => page.getByRole('button', { name, exact: true }) }
}

/** Waits for the pictures on the home screen: the draft's, then the templates'. Returns how long they took. */
async function previews(page) {
  const began = Date.now()
  const times = []
  for (const count of [1, 5]) {
    await page.waitForFunction(
      (count) =>
        [...document.querySelectorAll('img')].filter((image) => image.complete && image.naturalWidth).length >=
        count,
      count,
      { timeout: 60_000 },
    )
    times.push(Date.now() - began)
  }
  await pause(2000) // The emulator shows them a little after the page has them.
  return times.join(' and ') + ' ms'
}

/** Every draft, exactly as stored, and a fingerprint of every photo. */
const stored = (page) =>
  page.evaluate(async () => {
    const database = await new Promise((resolve, reject) => {
      const request = indexedDB.open('carousel-studio')
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    const all = (store) =>
      new Promise((resolve, reject) => {
        const request = database.transaction(store).objectStore(store).getAll()
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    const photos = []
    for (const { id, original } of await all('assets')) {
      const hash = await crypto.subtle.digest('SHA-256', await original.arrayBuffer())
      photos.push({ id, size: original.size, hash: [...new Uint8Array(hash)].join() })
    }
    const projects = await all('projects')
    database.close()
    return { address: location.origin, projects, photos }
  })

/** Taps something outside the app, by the text on it. False if it does not appear. */
async function tap(pattern, tries = 10) {
  for (let i = 0; i < tries; i++) {
    // Android refuses while something on the screen is still moving, so that counts as not found yet.
    const window = adb(
      ...['shell', 'rm -f /sdcard/w.xml; uiautomator dump /sdcard/w.xml >/dev/null 2>&1; cat /sdcard/w.xml || true'],
    )
    for (const [node] of window.matchAll(/<node [^>]*>/g)) {
      const label = /text="([^"]*)"/.exec(node)[1] || /content-desc="([^"]*)"/.exec(node)[1]
      if (!pattern.test(label)) continue
      const [left, top, right, bottom] = /bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/
        .exec(node)
        .slice(1)
        .map(Number)
      adb('shell', 'input', 'tap', `${(left + right) / 2}`, `${(top + bottom) / 2}`)
      return true
    }
    await pause(1500)
  }
  return false
}

/** What someone does who loses the app: saves a backup, starts again with nothing, and picks the file. */
async function backUpAndRestore(app) {
  await app.page.getByRole('button', { name: 'Back to drafts' }).click()
  await app.button('Back up').click()
  await app.button('Save backup').click()
  await app.page.getByText('to your Downloads folder').waitFor()
  screen('7-backed-up')
  await app.device.close()

  adb('uninstall', APP)
  adb('install', newer)
  app = await start()
  assert.deepEqual((await stored(app.page)).projects, [])
  await app.button('Restore').click()
  const backup = /^(Carousel-Studio|seamless)-.*\.carousel$/
  if (!(await tap(backup, 5))) {
    await tap(/^Show roots$/)
    await tap(/^Downloads$/)
    assert(await tap(backup), 'The backup is not in the file picker')
  }
  await app.page.getByText('Restored 1 draft.').waitFor()
  await previews(app.page)
  screen('8-restored')
  const restored = await stored(app.page)
  await app.device.close()
  return restored
}

/** The rename case: the new app has a new id, so it installs alongside the old one, empty. The draft
 * crosses over the only way it can, in a backup file, and the old app is removed only after that works.
 * The page is on the home screen, in the old app. */
async function moveByBackup(app) {
  await app.button('Back up').click()
  await app.button('Save backup').click()
  await app.page.getByText('to your Downloads folder').waitFor()
  screen('7-backed-up')
  await app.device.close()

  adb('install', newer)
  app = await start(APP)
  assert.deepEqual((await stored(app.page)).projects, [])
  await app.button('Restore').click()
  const backup = /^(Carousel-Studio|seamless)-.*\.carousel$/
  if (!(await tap(backup, 5))) {
    await tap(/^Show roots$/)
    await tap(/^Downloads$/)
    assert(await tap(backup), 'The backup is not in the file picker')
  }
  await app.page.getByText('Restored 1 draft.').waitFor()
  await previews(app.page)
  screen('8-restored')
  const restored = await stored(app.page)
  // The restored draft has to open and export in the new app too.
  await app.button('Open Untitled carousel').click()
  await app.page.locator('canvas').first().waitFor()
  await pause(2000)
  screen('6-after-update')
  await app.button('Export').click()
  await app.button('Save to gallery').isEnabled()
  await app.page.getByText('All 3 slides').waitFor()
  await app.button('Close').click()
  adb('uninstall', OLD_APP)
  return restored
}

async function run() {
  adb('install', older)
  // `pm path` fails outright when a package is not installed, which is the normal seamless case.
  let beforePkg = APP
  try {
    beforePkg = adb('shell', 'pm', 'path', OLD_APP).includes('package:') ? OLD_APP : APP
  } catch {
    beforePkg = APP
  }
  const before = version(beforePkg)
  console.log('Older version:', before, beforePkg)
  let app = await start(beforePkg)

  await app.button('New blank').click()
  await app.button('Create').click()
  const picture = await app.page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 1000
    const context = canvas.getContext('2d')
    const sky = context.createLinearGradient(0, 0, 1600, 1000)
    sky.addColorStop(0, '#f2a65a')
    sky.addColorStop(1, '#3a4f8a')
    context.fillStyle = sky
    context.fillRect(0, 0, 1600, 1000)
    return canvas.toDataURL('image/jpeg').split(',')[1]
  })
  await app.page.getByTestId('photo-input').setInputFiles({
    name: 'photo.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(picture, 'base64'),
  })
  await app.button('Looks').waitFor()
  await pause(2000)
  screen('1-editor')

  // Saving to the gallery. Slide 1 must be the newest, as galleries show the newest first.
  await app.button('Export').click()
  await app.button('Save to gallery').click()
  await app.page.getByText('Saved 3 slides to your gallery').waitFor()
  screen('2-saved')
  const rows = adb(
    ...['shell', 'content', 'query', '--uri', 'content://media/external/images/media'],
    ...['--projection', '_id:_display_name:relative_path:is_pending:_size'],
  )
  console.log(rows)
  const saved = [...rows.matchAll(/_id=(\d+), _display_name=([^,]+), relative_path=([^,]+), is_pending=(\d), _size=(\d+)/g)]
    .map(([, id, name, folder, pending, size]) => ({ id: +id, name, folder, pending, size: +size }))
    .filter(({ folder }) => folder === `Pictures/${beforePkg === OLD_APP ? OLD_NAME : APP_NAME}/`)
    .sort((a, b) => b.id - a.id)
  assert.deepEqual(
    saved.map(({ name }) => name),
    ['Untitled-carousel-01.jpg', 'Untitled-carousel-02.jpg', 'Untitled-carousel-03.jpg'],
  )
  assert(saved.every(({ pending, size }) => pending === '0' && size > 1000))

  await app.button('Share').click()
  await pause(4000)
  assert.match(adb('shell', 'dumpsys', 'activity', 'activities'), /Resumed.*(Chooser|Resolver)/i)
  screen('3-share')
  await pressBack()

  // Back closes the export window, then lets go of the photo and its panel, then goes home, then leaves.
  await app.button('Save to gallery').waitFor()
  await pressBack()
  await app.button('Save to gallery').waitFor({ state: 'hidden' })
  for (let i = 0; i < 4 && !(await app.button('New blank').isVisible()); i++) await pressBack()
  await app.button('Open Untitled carousel').waitFor()
  const home = await previews(app.page)
  screen('4-home')
  const drafts = await stored(app.page)
  assert.equal(drafts.projects.length, 1)
  assert.equal(drafts.photos.length, 1)
  // The newer version may have upgraded the draft's format, so only what never changes is compared below.
  const essence = ({ projects }) =>
    projects.map(({ id, name, updatedAt, doc }) => [id, name, updatedAt, doc.elements.length])
  if (beforePkg !== APP) {
    const restored = await moveByBackup(app)
    assert.deepEqual(restored.photos, drafts.photos)
    assert.deepEqual(essence(restored), essence(drafts))
    const after = version(APP)
    console.log('Newer version:', after)
    assert(after.code > before.code)
    console.log(
      `::notice title=Update tested::${before.name} (${before.code}, ${OLD_APP}) to ${after.name} (${after.code}, ${APP}): ` +
        `the app changed its id, so ${drafts.projects.length} draft and ${drafts.photos.length} photo were carried over ` +
        `by a backup made in the old app and restored in the new one. ` +
        `Saved to the gallery: ${saved.map(({ name, size }) => `${name} ${size}`).join(', ')}. ` +
        `Home previews of drafts and templates: ${home}`,
    )
    return
  }
  await pressBack()
  assert.doesNotMatch(
    adb('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity.*/g)?.join() ?? '',
    new RegExp(APP),
  )
  await app.device.close()

  adb('install', '-r', newer)
  const after = version()
  console.log('Newer version:', after)
  assert(after.code > before.code)
  app = await start()
  await app.page.getByText(`Version ${after.name}`).waitFor()
  assert.deepEqual(await stored(app.page), drafts)
  const again = await previews(app.page)
  screen('5-home-after-update')
  await app.button('Open Untitled carousel').click()
  await app.page.locator('canvas').first().waitFor()
  await pause(2000)
  screen('6-after-update')
  // The photo itself has to open too, which export reads from storage.
  await app.button('Export').click()
  await app.button('Save to gallery').isEnabled()
  await app.page.getByText('All 3 slides').waitFor()
  await app.button('Close').click()
  const restored = await backUpAndRestore(app)
  assert.deepEqual(restored.photos, drafts.photos)
  assert.deepEqual(essence(restored), essence(drafts))
  console.log(
    `::notice title=Update tested::${before.name} (${before.code}) to ${after.name} (${after.code}): ` +
      `${drafts.projects.length} draft and ${drafts.photos.length} photo unchanged. ` +
      `Then backed up, uninstalled, reinstalled and restored, also unchanged. ` +
      `Saved to the gallery: ${saved.map(({ name, size }) => `${name} ${size}`).join(', ')}. ` +
      `Home previews of drafts and templates: ${home}, after the update ${again}`,
  )
}

run().then(
  () => process.exit(0),
  (error) => {
    screen('failed')
    const log = adb('logcat', '-d', '-t', '400', '*:E').split('\n').slice(-25).join('\n')
    const text = `${error.stack}\n${log}`.slice(0, 6000)
    console.log(`::error title=Update test failed::${text.replaceAll('%', '%25').replaceAll('\n', '%0A')}`)
    process.exit(1)
  },
)

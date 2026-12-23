import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { APP_NAME } from './app'

test('the browser tab and the installed app use the same name as the interface', () => {
  const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'))
  expect(manifest.name).toBe(APP_NAME)
  expect(readFileSync('index.html', 'utf8')).toContain(`<title>${APP_NAME}</title>`)
})

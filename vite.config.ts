import { fileURLToPath, URL } from 'node:url'
import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { offline } from './scripts/offline.ts'

// Every release gets its own number without anyone editing a file: 0.1 comes from package.json, and
// the last part is GitHub's build counter.
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }
const release = `${version.split('.').slice(0, 2).join('.')}.${process.env.GITHUB_RUN_NUMBER ?? 'dev'}`

/** Fonts also come in an older format that no phone or browser we support needs. Leaves it out. */
const newestFonts = {
  name: 'newest-fonts',
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    if (!/@fontsource.*\.css/.test(id)) return
    return code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, '')
  },
}

export default defineConfig({
  // Relative base so the same build works on any static host and inside a Capacitor shell.
  base: './',
  plugins: [newestFonts, react(), tailwindcss(), offline()],
  define: { __APP_VERSION__: JSON.stringify(release) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { allowedHosts: true },
  preview: { allowedHosts: true },
  test: { include: ['src/**/*.test.ts'], environment: 'node' },
})

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

/**
 * Writes `sw.js`, which keeps a copy of the app on the device. Any change to the app changes the
 * hash inside it, and that is how installed copies notice a new version.
 */
export function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const hash = createHash('sha256')
        const files: string[] = []
        const add = (name: string, content: string | Uint8Array) => {
          // Every browser that can install the app reads woff2, so skip the older format.
          if (/\.(woff|map)$/.test(name)) return
          files.push(name)
          hash.update(name).update(content)
        }
        for (const name of readdirSync('public').sort()) add(name, readFileSync(`public/${name}`))
        for (const name of Object.keys(bundle).sort()) {
          const file = bundle[name]!
          add(name, file.type === 'chunk' ? file.code : file.source)
        }
        const worker = readFileSync('scripts/sw.js', 'utf8')
        hash.update(worker)
        this.emitFile({
          type: 'asset',
          fileName: 'sw.js',
          source: worker
            .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
            .replace("'__FILES__'", JSON.stringify(files)),
        })
      },
    },
  }
}

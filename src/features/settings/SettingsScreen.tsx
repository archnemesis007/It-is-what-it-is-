import { ArrowLeft } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { APP_NAME, APP_VERSION } from '@/config/app'
import { assetIdsIn } from '@/core/elements'
import { listPhotos } from '@/storage/assets'
import { listFonts } from '@/storage/fonts'
import {
  applyAppearance,
  readAppearance,
  resolvedAppearance,
  storeAppearance,
  type Appearance,
} from '@/state/theme'
import { listDrafts, listSavedTemplates, removeUnusedAssets } from '@/storage/projects'
import { Button, IconButton } from '@/ui/Button'

const APPEARANCES: { value: Appearance; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const megabytes = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`

interface StorageInfo {
  /** Space the browser reports for this origin, when it reports one. */
  used: string | undefined
  drafts: number
  templates: number
  photos: number
  unused: number
  fonts: number
}

async function readStorage(): Promise<StorageInfo> {
  const [drafts, templates, photos, fonts] = await Promise.all([
    listDrafts(),
    listSavedTemplates(),
    listPhotos(),
    listFonts(),
  ])
  const used = new Set([...drafts, ...templates].flatMap(({ project }) => assetIdsIn(project.doc)))
  const estimate = await navigator.storage?.estimate().catch(() => undefined)
  return {
    used: estimate?.usage === undefined ? undefined : megabytes(estimate.usage),
    drafts: drafts.length,
    templates: templates.length,
    photos: photos.length,
    unused: photos.filter((photo) => !used.has(photo.id)).length,
    fonts: fonts.length,
  }
}

export function SettingsScreen() {
  const navigate = useNavigate()
  const [info, setInfo] = useState<StorageInfo | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [appearance, setAppearance] = useState<Appearance>(() => readAppearance())
  const [systemDark, setSystemDark] = useState(
    () => matchMedia('(prefers-color-scheme: dark)').matches,
  )

  useEffect(() => {
    const query = matchMedia('(prefers-color-scheme: dark)')
    const change = () => setSystemDark(query.matches)
    query.addEventListener('change', change)
    return () => query.removeEventListener('change', change)
  }, [])

  // Following the phone means a phone switch takes effect without reopening the app.
  useEffect(() => {
    applyAppearance(appearance, systemDark)
  }, [appearance, systemDark])

  const chooseAppearance = (value: Appearance) => {
    setAppearance(value)
    storeAppearance(value)
    applyAppearance(value, systemDark)
  }

  const refresh = useCallback(() => {
    void readStorage().then(setInfo, () => setError('Storage couldn’t be read on this device.'))
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const removeUnused = async () => {
    try {
      const { removed, bytes } = await removeUnusedAssets(true)
      setMessage(
        removed === 0
          ? 'No unused photos to remove.'
          : `Removed ${removed} unused photo${removed === 1 ? '' : 's'}, about ${megabytes(bytes)} as stored.`,
      )
      refresh()
    } catch {
      setError('Unused photos couldn’t be removed. Try again.')
    }
  }

  return (
    <div className="mx-auto min-h-full max-w-2xl px-4 pb-16 sm:px-6">
      <header className="flex items-center gap-2 py-4">
        <IconButton icon={ArrowLeft} label="Back" onClick={() => void navigate('/')} />
        <h1 className="text-lg leading-tight font-semibold">Settings</h1>
      </header>

      {error && (
        <p role="alert" className="mb-6 rounded-lg bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <section aria-labelledby="appearance" className="mb-10">
        <h2 id="appearance" className="mb-3 text-2xl font-semibold">
          Appearance
        </h2>
        <p className="text-sm text-muted">
          Pick Light or Dark yourself, or leave it on System to follow your phone’s setting.
        </p>
        <div role="radiogroup" aria-label="Appearance" className="mt-3 flex flex-wrap gap-2">
          {APPEARANCES.map(({ value, label }) => (
            <Button
              key={value}
              role="radio"
              aria-checked={appearance === value}
              variant={appearance === value ? 'primary' : 'secondary'}
              onClick={() => chooseAppearance(value)}
            >
              {label}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-sm">
          Currently: {resolvedAppearance(appearance, systemDark) === 'dark' ? 'Dark' : 'Light'}
          {appearance === 'system' ? ' (your phone’s setting)' : ''}
        </p>
      </section>

      <section aria-labelledby="storage" className="mb-10">
        <h2 id="storage" className="mb-3 text-2xl font-semibold">
          Storage
        </h2>
        {info ? (
          <>
            <p className="text-sm">
              {info.used ? (
                <>
                  Space used on this device: <strong>{info.used}</strong>
                </>
              ) : (
                'Space used on this device: not reported by this browser.'
              )}
            </p>
            <ul className="mt-3 space-y-1 text-sm text-muted">
              <li>Drafts: {info.drafts}</li>
              <li>Saved templates: {info.templates}</li>
              <li>
                Photos stored: {info.photos} ({info.unused} not used by any draft or template)
              </li>
              <li>Fonts added by you: {info.fonts}</li>
            </ul>
            <div className="mt-4">
              <Button onClick={() => void removeUnused()}>Remove unused photos</Button>
            </div>
            {message && <p className="mt-3 text-sm">{message}</p>}
            <p className="mt-3 text-sm text-muted">
              Deleting a draft removes photos only it used straight away. Android may take a while
              to show the smaller size while the database reclaims the space.
            </p>
          </>
        ) : (
          <p className="text-sm text-muted">Reading storage…</p>
        )}
      </section>

      <section aria-labelledby="about" className="mb-10">
        <h2 id="about" className="mb-3 text-2xl font-semibold">
          About
        </h2>
        <p className="text-sm">
          {APP_NAME} Version {APP_VERSION}
        </p>
        <p className="mt-1 text-sm text-muted">
          Works fully offline. The app has no internet permission and downloads nothing; fonts,
          templates and stickers are bundled.
        </p>
      </section>
    </div>
  )
}

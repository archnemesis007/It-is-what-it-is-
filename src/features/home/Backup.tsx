import { Download, Share } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { APP_NAME } from '@/config/app'
import { BackupError } from '@/core/backup'
import { download } from '@/export/exportSlides'
import { saveToDownloads, shareBackup } from '@/platform/backup'
import { isApp } from '@/platform/slides'
import { makeBackup, restoreBackup } from '@/storage/backup'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'

const drafts = (count: number) => (count === 1 ? '1 draft' : `${count} drafts`)
const saved = (count: number) => (count === 1 ? '1 saved template' : `${count} saved templates`)

const size = (bytes: number) =>
  bytes < 2 ** 20 ? 'under 1 MB' : `${Math.round(bytes / 2 ** 20).toLocaleString()} MB`

/** Local date and time, so that two backups never share a name. */
function fileName() {
  const now = new Date()
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString()
  return `${APP_NAME.replaceAll(' ', '-')}-${local.slice(0, 16).replace('T', '-').replace(':', '')}.carousel`
}

type State =
  | { step: 'ready' | 'failed' }
  | { step: 'saving'; part: number }
  | { step: 'saved'; name: string; uri?: string }

export function BackupDialog({ onClose }: { onClose: () => void }) {
  const [backup, setBackup] = useState<Awaited<ReturnType<typeof makeBackup>>>()
  const [state, setState] = useState<State>({ step: 'ready' })
  const [abort] = useState(() => new AbortController())
  useEffect(() => {
    makeBackup().then(setBackup, () => setState({ step: 'failed' }))
  }, [])

  const save = async () => {
    if (!backup) return
    const name = fileName()
    if (!isApp) {
      download(backup.file, name)
      setState({ step: 'saved', name })
      return
    }
    setState({ step: 'saving', part: 0 })
    try {
      const progress = (part: number) => setState({ step: 'saving', part })
      const uri = await saveToDownloads(backup.file, name, progress, abort.signal)
      setState({ step: 'saved', name, uri })
    } catch {
      setState({ step: 'failed' })
    }
  }

  return (
    <Dialog
      title="Back up drafts"
      onClose={() => {
        abort.abort()
        onClose()
      }}
    >
      <div className="grid gap-4 text-sm" aria-live="polite">
        {state.step === 'saved' ? (
          <>
            <p className="break-words">
              Saved <strong>{state.name}</strong> to{' '}
              {isApp ? 'your Downloads folder' : 'your device'}.
            </p>
            <p>
              Keep a copy somewhere else too, such as your computer or a cloud drive, in case you
              lose this {isApp ? 'phone' : 'device'}.
            </p>
          </>
        ) : (
          <>
            <p>
              One file with {backup ? drafts(backup.drafts) : 'all your drafts'}
              {backup && backup.templates > 0 && `, ${saved(backup.templates)}`} and the full-size
              photos in them{backup && `, ${size(backup.file.size)}`}. To get them back, choose
              Restore on any device.
            </p>
            <p className="text-muted">Anyone who has the file can see your photos.</p>
          </>
        )}
        {state.step === 'saving' && (
          <progress
            aria-label="Saving the backup"
            className="h-2 w-full accent-accent"
            max={1}
            value={state.part}
          />
        )}
        {state.step === 'failed' && (
          <p role="alert" className="text-danger">
            The backup couldn’t be saved. Free up some storage and try again.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {state.step === 'saved' ? (
            <>
              {state.uri && (
                <Button variant="primary" onClick={() => void shareBackup(state.uri!)}>
                  <Share size={18} aria-hidden /> Send a copy
                </Button>
              )}
              <Button onClick={onClose}>Done</Button>
            </>
          ) : (
            <Button
              variant="primary"
              disabled={!backup || state.step === 'saving'}
              onClick={() => void save()}
            >
              <Download size={18} aria-hidden /> Save backup
            </Button>
          )}
        </div>
      </div>
    </Dialog>
  )
}

export function RestoreButton({ onRestored }: { onRestored: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; failed?: boolean }>()

  const restore = async (file: File) => {
    setBusy(true)
    setMessage(undefined)
    try {
      const { added, same, templates } = await restoreBackup(file)
      const already = `${drafts(same)} ${same === 1 ? 'was' : 'were'} already here.`
      setMessage({
        text: [
          added > 0 && `Restored ${drafts(added)}.`,
          templates > 0 && `Restored ${saved(templates)}.`,
          (same > 0 || added + templates === 0) && already,
        ]
          .filter(Boolean)
          .join(' '),
      })
    } catch (error) {
      setMessage({
        failed: true,
        text:
          error instanceof BackupError
            ? error.message
            : 'Not everything could be restored. Free up some storage, then restore again.',
      })
    }
    setBusy(false)
    onRestored()
  }

  return (
    <>
      <Button disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Restoring…' : 'Restore'}
      </Button>
      <input
        ref={input}
        type="file"
        hidden
        data-testid="backup-input"
        // No `accept`: phones do not know this kind of file and would not let it be chosen.
        onChange={(event) => {
          const [file] = event.target.files ?? []
          // Lets the same file be chosen again.
          event.target.value = ''
          if (file) void restore(file)
        }}
      />
      {message && (
        <p
          role={message.failed ? 'alert' : 'status'}
          className={`basis-full text-sm ${message.failed ? 'text-danger' : ''}`}
        >
          {message.text}
        </p>
      )}
    </>
  )
}

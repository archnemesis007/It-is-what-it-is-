import { Check, Download, Images, Share } from 'lucide-react'
import { useEffect, useState } from 'react'
import { APP_NAME } from '@/config/app'
import { emptyFrames } from '@/core/elements'
import { download, exportSlides, zipFiles, type ExportFormat } from '@/export/exportSlides'
import { isApp, saveToGallery, shareSlides } from '@/platform/slides'
import { useDoc, useEditor } from '@/state/editor'
import { Button } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { Dialog } from '@/ui/Dialog'
import { useObjectUrl } from '@/ui/useObjectUrl'

type Result =
  | { state: 'working'; done: number; total: number }
  | { state: 'ready'; files: File[] }
  | { state: 'failed'; message: string }

const fileName = (projectName: string) =>
  projectName.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'carousel'

/**
 * Renders as soon as it opens, so that Share is a plain tap on finished files. Safari only allows
 * the share sheet directly after a tap, which a tap that starts a long render would miss.
 */
export function ExportDialog({ onClose }: { onClose: () => void }) {
  const doc = useDoc()
  const name = useEditor((state) => state.project?.name ?? '')
  const [format, setFormat] = useState<ExportFormat>('jpg')
  const [result, setResult] = useState<Result>({ state: 'working', done: 0, total: 1 })

  /** Slides left out, by position. They are made anyway, so that choosing is instant. */
  const [skipped, setSkipped] = useState<ReadonlySet<number>>(new Set())

  useEffect(() => {
    const abort = new AbortController()
    exportSlides(
      doc,
      format,
      (done, total) => {
        if (!abort.signal.aborted) setResult({ state: 'working', done, total })
      },
      abort.signal,
    ).then(
      (files) => {
        if (!abort.signal.aborted) setResult({ state: 'ready', files })
      },
      (error: unknown) => {
        if (abort.signal.aborted) return
        const message = error instanceof Error ? error.message : 'The slides couldn’t be made.'
        setResult({ state: 'failed', message })
      },
    )
    return () => abort.abort()
  }, [doc, format])

  const made = result.state === 'ready' ? result.files : null
  // Files keep the numbers they were made with, so slide 4 is still slide-04.
  const chosen = made?.filter((_, i) => !skipped.has(i))
  const files = chosen?.length ? chosen : null
  const toggle = (index: number) => {
    const next = new Set(skipped)
    if (!next.delete(index)) next.add(index)
    setSkipped(next)
  }
  const canShare = files !== null && navigator.canShare?.({ files })
  const empty = emptyFrames(doc).length

  return (
    <Dialog title="Export" onClose={onClose} className="max-w-lg">
      <div className="grid gap-5">
        <Choice
          label="File type"
          value={format}
          onChange={setFormat}
          options={[
            { value: 'jpg', label: 'JPG, smaller files' },
            { value: 'png', label: 'PNG, sharpest text' },
          ]}
        />
        {empty > 0 && (
          <p className="text-sm text-muted">
            {empty === 1 ? '1 empty frame' : `${empty} empty frames`} will be left out.
          </p>
        )}
        <div aria-live="polite" className="min-h-32">
          {result.state === 'working' && (
            <div className="grid gap-2">
              <p className="text-sm">
                Cutting slide {Math.min(result.done + 1, result.total)} of {result.total}…
              </p>
              <progress
                className="h-2 w-full accent-accent"
                max={result.total}
                value={result.done}
              />
            </div>
          )}
          {result.state === 'failed' && (
            <p role="alert" className="text-sm text-danger">
              {result.message}
            </p>
          )}
          {made && chosen && (
            <>
              {made.length > 1 && (
                <div className="mb-2 flex items-center justify-between text-sm">
                  <p>
                    {chosen.length === made.length
                      ? `All ${made.length} slides`
                      : `${chosen.length} of ${made.length} slides`}
                  </p>
                  <button
                    type="button"
                    className="min-h-9 px-1 font-semibold text-accent underline"
                    onClick={() =>
                      setSkipped(new Set(chosen.length === made.length ? made.keys() : []))
                    }
                  >
                    {chosen.length === made.length ? 'Choose none' : 'Choose all'}
                  </button>
                </div>
              )}
              <ol className="flex gap-2 overflow-x-auto p-1 pb-2">
                {made.map((file, i) => (
                  <Slide
                    key={file.name}
                    file={file}
                    number={i + 1}
                    chosen={!skipped.has(i)}
                    onToggle={made.length > 1 ? () => toggle(i) : undefined}
                  />
                ))}
              </ol>
            </>
          )}
        </div>
        {isApp ? (
          <AppButtons key={format} files={files} name={fileName(name)} />
        ) : (
          <div className="flex flex-wrap gap-2">
            {canShare && (
              <Button
                variant="primary"
                // Rejects when the person closes the share sheet, which needs no message.
                onClick={() => void navigator.share({ files }).catch(() => undefined)}
              >
                <Share size={18} aria-hidden /> Share or save
              </Button>
            )}
            <Button
              variant={canShare ? 'secondary' : 'primary'}
              disabled={!files}
              onClick={() =>
                files && void zipFiles(files).then((zip) => download(zip, `${fileName(name)}.zip`))
              }
            >
              <Download size={18} aria-hidden /> Download ZIP
            </Button>
          </div>
        )}
        <p className="text-sm text-muted">
          {doc.mode === 'grid'
            ? 'Post in number order. The last one lands top left.'
            : 'In Instagram, select the slides in number order.'}
        </p>
      </div>
    </Dialog>
  )
}

/** In the Android app, which can reach the gallery. A web page can only offer a download. */
function AppButtons({ files, name }: { files: File[] | null; name: string }) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const run = async (action: (files: File[]) => Promise<void>, done: string, failed: string) => {
    if (!files) return
    setBusy(true)
    setMessage('')
    try {
      await action(files)
      setMessage(done)
    } catch {
      setMessage(failed)
    }
    setBusy(false)
  }
  const slides = files?.length === 1 ? '1 slide' : `${files?.length} slides`
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!files || busy}
          onClick={() =>
            void run(
              (chosen) => saveToGallery(chosen, name),
              `Saved ${slides} to your gallery, in the ${APP_NAME} album.`,
              'The slides couldn’t be saved. Free up some storage and try again.',
            )
          }
        >
          <Images size={18} aria-hidden /> Save to gallery
        </Button>
        <Button
          disabled={!files || busy}
          onClick={() =>
            void run(shareSlides, '', 'The slides couldn’t be shared. Save them to your gallery.')
          }
        >
          <Share size={18} aria-hidden /> Share
        </Button>
      </div>
      <p role="status" className="text-sm empty:hidden">
        {busy ? 'One moment…' : message}
      </p>
    </div>
  )
}

interface SlideProps {
  file: File
  number: number
  chosen: boolean
  /** Missing when there is only one slide, and so nothing to choose. */
  onToggle?: () => void
}

function Slide({ file, number, chosen, onToggle }: SlideProps) {
  const url = useObjectUrl(file)
  const image = url && (
    <img
      src={url}
      alt={onToggle ? '' : `Slide ${number}`}
      className={`h-28 border border-line ${chosen ? '' : 'opacity-35'}`}
    />
  )
  if (!onToggle) return <li className="shrink-0">{image}</li>
  return (
    <li className="shrink-0">
      <button
        type="button"
        role="checkbox"
        aria-checked={chosen}
        aria-label={`Slide ${number}`}
        onClick={onToggle}
        className="relative block text-center text-xs text-muted"
      >
        {image}
        <span
          aria-hidden
          className={`absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full border border-white ${chosen ? 'bg-accent text-white' : 'bg-ink/50'}`}
        >
          {chosen && <Check size={14} strokeWidth={3} />}
        </span>
        <span className="mt-1 block">{number}</span>
      </button>
    </li>
  )
}

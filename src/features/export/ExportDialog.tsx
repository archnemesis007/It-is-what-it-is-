import { Download, Share } from 'lucide-react'
import { useEffect, useState } from 'react'
import { emptyFrames } from '@/core/elements'
import { download, exportSlides, zipFiles, type ExportFormat } from '@/export/exportSlides'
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
  `${projectName.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'carousel'}.zip`

/**
 * Renders as soon as it opens, so that Share is a plain tap on finished files. Safari only allows
 * the share sheet directly after a tap, which a tap that starts a long render would miss.
 */
export function ExportDialog({ onClose }: { onClose: () => void }) {
  const doc = useDoc()
  const name = useEditor((state) => state.project?.name ?? '')
  const [format, setFormat] = useState<ExportFormat>('jpg')
  const [result, setResult] = useState<Result>({ state: 'working', done: 0, total: 1 })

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

  const files = result.state === 'ready' ? result.files : null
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
          {files && (
            <ol className="flex gap-2 overflow-x-auto pb-2">
              {files.map((file, i) => (
                <Slide key={file.name} file={file} number={i + 1} />
              ))}
            </ol>
          )}
        </div>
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
              files && void zipFiles(files).then((zip) => download(zip, fileName(name)))
            }
          >
            <Download size={18} aria-hidden /> Download ZIP
          </Button>
        </div>
        <p className="text-sm text-muted">
          {doc.mode === 'grid'
            ? 'Post in number order. The last one lands top left.'
            : 'In Instagram, select the slides in number order.'}
        </p>
      </div>
    </Dialog>
  )
}

function Slide({ file, number }: { file: File; number: number }) {
  const url = useObjectUrl(file)
  return (
    <li className="shrink-0 text-center text-xs text-muted">
      {url && <img src={url} alt={`Slide ${number}`} className="mb-1 h-28 border border-line" />}
      {number}
    </li>
  )
}

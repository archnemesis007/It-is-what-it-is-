import { useEffect, useState } from 'react'
import { assetIdsIn } from '@/core/elements'
import { useDoc } from '@/state/editor'
import { listPhotos, type TrayPhoto } from '@/storage/assets'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'
import { useObjectUrl } from '@/ui/useObjectUrl'

interface PhotoTrayProps {
  /** For filling one frame. Otherwise several can be chosen. */
  single: boolean
  onClose: () => void
  onPicked: (assetIds: string[]) => void
}

/** Every photo already in a draft, so that none has to be found and added twice. */
export function PhotoTray({ single, onClose, onPicked }: PhotoTrayProps) {
  const doc = useDoc()
  const [photos, setPhotos] = useState<TrayPhoto[]>()
  const [chosen, setChosen] = useState<string[]>([])
  useEffect(() => {
    listPhotos().then(setPhotos, () => setPhotos([]))
  }, [])

  const used = assetIdsIn(doc)
  const groups = [
    { title: 'In this draft', photos: photos?.filter(({ id }) => used.includes(id)) ?? [] },
    { title: 'Added before', photos: photos?.filter(({ id }) => !used.includes(id)) ?? [] },
  ].filter((group) => group.photos.length > 0)
  const pick = (id: string) => {
    if (single) onPicked([id])
    else {
      setChosen(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id])
    }
  }

  return (
    <Dialog title="Photo tray" onClose={onClose} className="max-w-lg">
      <div className="h-[52dvh] overflow-y-auto overscroll-contain">
        {photos && groups.length === 0 && (
          <p className="text-sm text-muted">
            No photos yet. The ones in your drafts show up here, ready to use again.
          </p>
        )}
        {groups.map((group) => (
          <section key={group.title} aria-label={group.title} className="mb-5">
            <h3 className="mb-2 text-sm font-semibold">{group.title}</h3>
            <ul className="grid grid-cols-3 gap-2 p-1 sm:grid-cols-4">
              {group.photos.map(({ id, proxy }, i) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-label={`${group.title}, photo ${i + 1}`}
                    aria-pressed={single ? undefined : chosen.includes(id)}
                    onClick={() => pick(id)}
                    className="relative block w-full outline-offset-2 aria-pressed:outline-3 aria-pressed:outline-accent"
                  >
                    <TrayImage proxy={proxy} />
                    {chosen.includes(id) && (
                      <span className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-accent text-xs font-semibold text-white">
                        {chosen.indexOf(id) + 1}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      {!single && (
        <Button
          variant="primary"
          className="mt-4"
          disabled={chosen.length === 0}
          onClick={() => onPicked(chosen)}
        >
          {chosen.length > 1 ? `Add ${chosen.length} photos` : 'Add photo'}
        </Button>
      )}
    </Dialog>
  )
}

function TrayImage({ proxy }: { proxy: Blob }) {
  return (
    <img
      src={useObjectUrl(proxy)}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      className="aspect-square w-full bg-wash object-cover"
    />
  )
}

import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { loadDocFonts } from '@/canvas/text'
import { slidesFromProxies } from '@/export/exportSlides'
import { SLIDE_HEIGHT, SLIDE_WIDTH } from '@/core/types'
import { useDoc } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { IconButton } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'

/** Shows real slices from the export renderer, so a visible seam here is a real seam. */
export function PreviewDialog({ onClose }: { onClose: () => void }) {
  const doc = useDoc()
  const photos = usePhotos((state) => state.photos)
  const [images, setImages] = useState<string[]>([])

  useEffect(() => {
    let current = true
    const urls: string[] = []
    void loadDocFonts(doc).then(async () => {
      for await (const blob of slidesFromProxies(doc, photos)) {
        if (!current) return
        urls.push(URL.createObjectURL(blob))
        setImages([...urls])
      }
    })
    return () => {
      current = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [doc, photos])

  return (
    <Dialog title="Preview" onClose={onClose} className="max-w-md">
      {doc.mode === 'carousel' ? (
        <Swiper images={images} count={doc.slides.length} ratio={SLIDE_HEIGHT[doc.ratio]} />
      ) : (
        <GridPreview images={images} count={doc.slides.length * doc.rows} />
      )}
    </Dialog>
  )
}

function Swiper({ images, count, ratio }: { images: string[]; count: number; ratio: number }) {
  const track = useRef<HTMLDivElement>(null)
  const [current, setCurrent] = useState(0)
  const go = (index: number) => {
    const element = track.current!
    element.scrollTo({ left: index * element.clientWidth, behavior: 'smooth' })
  }
  return (
    <div
      className="mx-auto"
      // Tall stories would otherwise push the controls off a short screen.
      style={{ maxWidth: `calc(68dvh * ${SLIDE_WIDTH / ratio})` }}
    >
      <div className="relative border border-line">
        <div
          ref={track}
          data-testid="swiper"
          tabIndex={0}
          role="region"
          aria-label="Slides"
          className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
          onScroll={({ currentTarget }) =>
            setCurrent(Math.round(currentTarget.scrollLeft / currentTarget.clientWidth))
          }
        >
          {Array.from({ length: count }, (_, i) => (
            <div
              key={i}
              className="w-full shrink-0 snap-start snap-always bg-wash"
              style={{ aspectRatio: `${SLIDE_WIDTH} / ${ratio}` }}
            >
              {images[i] && (
                <img src={images[i]} alt={`Slide ${i + 1}`} className="block h-full w-full" />
              )}
            </div>
          ))}
        </div>
        <span className="absolute top-3 right-3 rounded-full bg-ink/75 px-2.5 py-1 text-xs text-white tabular-nums">
          {current + 1}/{count}
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <IconButton
          icon={ChevronLeft}
          label="Previous slide"
          disabled={current === 0}
          onClick={() => go(current - 1)}
        />
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: count }, (_, i) => (
            <span
              key={i}
              className={`size-1.5 rounded-full ${i === current ? 'bg-accent' : 'bg-line'}`}
            />
          ))}
        </div>
        <IconButton
          icon={ChevronRight}
          label="Next slide"
          disabled={current === count - 1}
          onClick={() => go(current + 1)}
        />
      </div>
    </div>
  )
}

function GridPreview({ images, count }: { images: string[]; count: number }) {
  return (
    <>
      <div className="grid grid-cols-3 gap-0.5">
        {Array.from({ length: count }, (_, i) => {
          // Slices come in posting order, which is the reverse of how they read on the profile.
          const post = count - i
          const image = images[post - 1]
          return (
            <div key={i} className="relative aspect-3/4 bg-wash">
              {image && <img src={image} alt={`Post ${post}`} className="block h-full w-full" />}
              <span className="absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-ink/75 text-xs text-white">
                {post}
              </span>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-sm text-muted">Post them in this order, starting with 1.</p>
    </>
  )
}

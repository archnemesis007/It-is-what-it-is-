import { useObjectUrl } from '@/ui/useObjectUrl'
import { artboardSize } from '@/core/geometry'
import type { Doc } from '@/core/types'

interface StripProps {
  doc: Doc
  image: Blob | undefined
  className: string
}

/** The whole panorama at its true proportions, with its cut lines. Scrolls sideways if it is long. */
export function Strip({ doc, image, className }: StripProps) {
  const url = useObjectUrl(image)
  const { width, height } = artboardSize(doc)
  const columns = doc.slides.length
  return (
    <span
      className={`relative block border border-line bg-wash ${className}`}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {url && <img src={url} alt="" className="block h-full w-full" draggable={false} />}
      {doc.slides.slice(1).map((slide, i) => (
        <span
          key={slide.id}
          className="absolute inset-y-0 w-px bg-[repeating-linear-gradient(var(--color-accent)_0_4px,white_4px_8px)]"
          style={{ left: `${((i + 1) / columns) * 100}%` }}
        />
      ))}
      {Array.from({ length: doc.rows - 1 }, (_, i) => (
        <span
          key={i}
          className="absolute inset-x-0 h-px bg-[repeating-linear-gradient(90deg,var(--color-accent)_0_4px,white_4px_8px)]"
          style={{ top: `${((i + 1) / doc.rows) * 100}%` }}
        />
      ))}
    </span>
  )
}

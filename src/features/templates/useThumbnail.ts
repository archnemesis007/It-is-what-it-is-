import { useEffect, useState, type RefObject } from 'react'
import { fitDocText } from '@/canvas/text'
import type { Doc } from '@/core/types'
import { renderThumbnail } from '@/export/exportSlides'

/** Pictures of ready-made templates, which never change while the app is open. */
const made = new Map<string, Blob>()
/** One at a time, so that scrolling stays smooth. */
let queue = Promise.resolve()

/** The picture of a template, made once it is almost in view. There are too many to make them all. */
export function useThumbnail(
  id: string,
  doc: Doc,
  row: RefObject<HTMLElement | null>,
  saved: Blob | undefined,
): Blob | undefined {
  const [image, setImage] = useState(() => saved ?? made.get(id))
  useEffect(() => {
    if (saved || made.has(id)) return
    let wanted = true
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return
        observer.disconnect()
        queue = queue.then(async () => {
          if (!wanted) return
          try {
            const picture = made.get(id) ?? (await renderThumbnail(await fitDocText(doc)))
            made.set(id, picture)
            setImage(picture)
          } catch {
            // The row still has its name and shape.
          }
        })
      },
      { rootMargin: '1000px' },
    )
    observer.observe(row.current!)
    return () => {
      wanted = false
      observer.disconnect()
    }
  }, [id, doc, row, saved])
  return image
}

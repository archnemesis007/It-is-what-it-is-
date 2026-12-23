import { slideIndexAt } from '@/core/geometry'
import { useEditor } from '@/state/editor'

/** The slide in the middle of the screen, which is the one the slide tools act on. */
export function useVisibleSlide(): number {
  return useEditor(({ viewport, screen, history }) =>
    slideIndexAt((screen.width / 2 - viewport.x) / viewport.scale, history.present.slides.length),
  )
}

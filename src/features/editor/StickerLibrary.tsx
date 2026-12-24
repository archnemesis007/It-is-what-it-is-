import { Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { paintSticker } from '@/canvas/paintSticker'
import { createSticker } from '@/core/factory'
import { artboardSize } from '@/core/geometry'
import type { Sticker, StickerCategory } from '@/core/stickerArt'
import { drawSticker, searchStickers, STICKER_CATEGORIES, stickerFonts } from '@/core/stickers'
import { SLIDE_WIDTH } from '@/core/types'
import { loadFonts } from '@/data/fonts'
import { useEditor } from '@/state/editor'
import { Dialog } from '@/ui/Dialog'
import { visibleSlide } from './addPhotos'

interface StickerLibraryProps {
  onClose: () => void
  /** Called once the chosen sticker is on the canvas and selected. */
  onAdded: () => void
}

export function StickerLibrary({ onClose, onAdded }: StickerLibraryProps) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<StickerCategory | null>(null)
  const found = searchStickers(query, category)

  const choose = async (sticker: Sticker) => {
    const { history, add } = useEditor.getState()
    const element = createSticker(sticker, {
      x: (visibleSlide() + 0.5) * SLIDE_WIDTH,
      y: artboardSize(history.present).height / 2,
    })
    await loadFonts(stickerFonts(element)).catch(() => {})
    add(element)
    onAdded()
  }

  return (
    <Dialog title="Stickers" onClose={onClose} className="max-w-2xl">
      <label className="mb-3 flex items-center gap-2 rounded-lg border border-line px-3 focus-within:border-accent">
        <Search size={18} aria-hidden className="shrink-0 text-muted" />
        <input
          type="search"
          aria-label="Search stickers"
          placeholder="Search, such as tape or film"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none"
        />
      </label>
      <div
        role="group"
        aria-label="Kind of sticker"
        className="mb-4 flex gap-2 overflow-x-auto overscroll-contain pb-1"
      >
        {[null, ...STICKER_CATEGORIES].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={name === category}
            onClick={() => setCategory(name)}
            className="min-h-10 shrink-0 rounded-lg border border-line px-3 text-sm hover:bg-wash aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white"
          >
            {name ?? 'All'}
          </button>
        ))}
      </div>
      {/* A fixed height, so the window does not jump about while typing. */}
      <div className="h-[52dvh] overflow-y-auto overscroll-contain">
        {found.length === 0 && (
          <p className="py-6 text-sm text-muted">
            {category
              ? `Nothing in ${category} matches. Try All, or a simpler word.`
              : 'Nothing matches. Try a simpler word, such as arrow, paper or date.'}
          </p>
        )}
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {found.map((sticker) => (
            <li key={sticker.id}>
              <button
                type="button"
                onClick={() => void choose(sticker)}
                className="grid w-full justify-items-center gap-1.5 rounded-lg p-1.5 text-center text-xs hover:bg-wash"
              >
                <StickerPicture sticker={sticker} />
                {sticker.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </Dialog>
  )
}

const TILE = 88
const PICTURE = 72

function StickerPicture({ sticker }: { sticker: Sticker }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scale = Math.min(PICTURE / sticker.width, PICTURE / sticker.height)
  const [width, height] = [sticker.width * scale, sticker.height * scale]
  useEffect(() => {
    let shown = true
    const element = { sticker: sticker.id, width, height, date: null, number: null }
    const paint = () => {
      const context = canvas.current?.getContext('2d')
      if (!shown || !context) return
      context.setTransform(3, 0, 0, 3, 0, 0)
      context.clearRect(0, 0, width, height)
      paintSticker(context, drawSticker(element)!, sticker.colors)
    }
    paint()
    const fonts = stickerFonts(element)
    if (fonts.length > 0) loadFonts(fonts).then(paint, () => {})
    return () => {
      shown = false
    }
  }, [sticker, width, height])
  return (
    // Mid grey, so both white and black stickers can be seen.
    <span
      style={{ height: TILE }}
      className="grid w-full place-items-center overflow-hidden rounded-lg bg-[#a3abaf]"
    >
      <canvas
        ref={canvas}
        width={Math.ceil(width * 3)}
        height={Math.ceil(height * 3)}
        style={{ width, height }}
        aria-hidden
      />
    </span>
  )
}

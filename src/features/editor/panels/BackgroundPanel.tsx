import { ImagePlus } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Photo } from '@/canvas/photo'
import { paintTexture } from '@/canvas/textures'
import { createPhotoBackground } from '@/core/backgrounds'
import { cropWindow, DEFAULT_CROP } from '@/core/crop'
import { assetIdsIn } from '@/core/elements'
import { cssGradient } from '@/core/gradients'
import type {
  Background,
  Doc,
  GradientBackground,
  PhotoBackground,
  TextureName,
} from '@/core/types'
import { useDoc, useEditor } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { importPhotos } from '@/storage/assets'
import { Button } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { ColorPicker } from '@/ui/ColorPicker'
import { Slider } from '@/ui/Slider'
import { GradientEditor } from './GradientEditor'
import { usePhotoColors } from './usePhotoColors'
import { useVisibleSlide } from './useVisibleSlide'

const GRADIENTS: GradientBackground[] = [
  { type: 'gradient', stops: ['#f6c9a8', '#e58a8a', '#7c6aa8'], angle: 0 },
  { type: 'gradient', stops: ['#cfe3f5', '#7fa6d9'], angle: 90 },
  { type: 'gradient', stops: ['#e9efe2', '#8fae9b', '#365a55'], angle: 0 },
  { type: 'gradient', stops: ['#2a2d31', '#0c0d0e'], angle: 90 },
]

const TEXTURES: { name: TextureName; label: string }[] = [
  { name: 'paper', label: 'Paper' },
  { name: 'linen', label: 'Linen' },
  { name: 'concrete', label: 'Concrete' },
  { name: 'grain', label: 'Grain' },
  { name: 'notebook', label: 'Notebook' },
  { name: 'crumpled', label: 'Crumpled' },
]

const SWATCH =
  'h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-black/15 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-accent'

export function BackgroundPanel() {
  const doc = useDoc()
  const current = useVisibleSlide()
  const [scope, setScope] = useState<'all' | 'slide'>('all')
  const photoColors = usePhotoColors()
  const { apply, previewEdit, settle } = useEditor.getState()

  /** Changes the background being shown. A new colour or photo keeps the texture over it. */
  const change = (next: (shown: Background) => Background) => (target: Doc) =>
    scope === 'all'
      ? { ...target, background: next(target.background) }
      : {
          ...target,
          slides: target.slides.map((slide, i) =>
            i === current
              ? { ...slide, background: next(slide.background ?? target.background) }
              : slide,
          ),
        }
  const replace = (background: Background) =>
    change(({ texture }) => ({ ...background, ...(texture && { texture }) }))
  const override = doc.slides[current]?.background
  const shown = scope === 'slide' && override ? override : doc.background
  const { texture } = shown

  return (
    <div className="grid gap-5">
      {doc.mode === 'carousel' && (
        <div className="flex flex-wrap items-center gap-2">
          <Choice
            label="Apply to"
            value={scope}
            onChange={setScope}
            options={[
              { value: 'all', label: 'All slides' },
              { value: 'slide', label: `Slide ${current + 1} only` },
            ]}
          />
          {scope === 'slide' && override && (
            <Button
              onClick={() =>
                apply((target) => ({
                  ...target,
                  slides: target.slides.map((slide, i) =>
                    i === current ? { id: slide.id } : slide,
                  ),
                }))
              }
            >
              Match the rest
            </Button>
          )}
        </div>
      )}
      <Section title="Colour">
        <Choice
          label="Kind of colour"
          value={shown.type}
          onChange={(type) => {
            if (type === shown.type) return
            const color = shown.type === 'gradient' ? shown.stops[0]! : '#ffffff'
            apply(replace(type === 'gradient' ? GRADIENTS[0]! : { type: 'solid', color }))
          }}
          options={[
            { value: 'solid', label: 'One colour' },
            { value: 'gradient', label: 'Gradient' },
          ]}
        />
        {shown.type === 'gradient' ? (
          <GradientEditor
            gradient={shown}
            photoColors={photoColors}
            onSet={(gradient) => apply(replace(gradient))}
            onPreview={(gradient) => previewEdit(replace(gradient))}
            onSettle={settle}
          />
        ) : (
          <ColorPicker
            value={shown.type === 'solid' ? shown.color : undefined}
            photoColors={photoColors}
            onPick={(color) => apply(replace({ type: 'solid', color }))}
            onPreview={(color) => previewEdit(replace({ type: 'solid', color }))}
            onSettle={settle}
          />
        )}
        <div className="flex gap-2.5">
          {GRADIENTS.map((gradient, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Gradient ${i + 1}`}
              onClick={() => apply(replace(gradient))}
              style={{ background: cssGradient(gradient) }}
              className="h-10 w-16 rounded-lg border border-black/15"
            />
          ))}
        </div>
      </Section>

      <Section title="Photo">
        <PhotoRow
          chosen={shown.type === 'photo' ? shown.assetId : null}
          onPick={(assetId) =>
            apply(
              change((before) =>
                // Another photo keeps the blur and dimming.
                before.type === 'photo'
                  ? { ...before, assetId }
                  : {
                      ...createPhotoBackground(assetId),
                      ...(before.texture && { texture: before.texture }),
                    },
              ),
            )
          }
        />
        {shown.type === 'photo' && (
          <PhotoSettings
            background={shown}
            wide={scope === 'all' && doc.slides.length > 1}
            onSet={(patch) => apply(change((before) => ({ ...before, ...patch }) as Background))}
            onPreview={(patch) =>
              previewEdit(change((before) => ({ ...before, ...patch }) as Background))
            }
            onSettle={settle}
          />
        )}
      </Section>

      <Section title="Texture">
        <div role="group" aria-label="Texture" className="-mx-1 flex gap-2.5 overflow-x-auto p-1">
          <TextureButton
            label="None"
            pressed={!texture}
            onClick={() =>
              apply(
                change((before) => {
                  const plain = { ...before }
                  delete plain.texture
                  return plain
                }),
              )
            }
          />
          {TEXTURES.map(({ name, label }) => (
            <TextureButton
              key={name}
              name={name}
              label={label}
              pressed={texture?.name === name}
              onClick={() =>
                apply(
                  change((before) => ({
                    ...before,
                    texture: { name, strength: before.texture?.strength ?? 70 },
                  })),
                )
              }
            />
          ))}
        </div>
        {texture && (
          <Slider
            label="Texture strength"
            value={texture.strength}
            min={0}
            max={100}
            onChange={(strength) =>
              previewEdit(
                change((before) =>
                  before.texture ? { ...before, texture: { ...before.texture, strength } } : before,
                ),
              )
            }
            onSettle={settle}
          />
        )}
      </Section>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={`Background ${title.toLowerCase()}`} className="grid gap-3">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

interface PhotoSettingsProps {
  background: PhotoBackground
  /** Whether it covers more than one slide. */
  wide: boolean
  onSet: (patch: Partial<PhotoBackground>) => void
  onPreview: (patch: Partial<PhotoBackground>) => void
  onSettle: () => void
}

function PhotoSettings({ background, wide, onSet, onPreview, onSettle }: PhotoSettingsProps) {
  const slider = (label: string, key: 'blur' | 'dim' | 'position') => (
    <Slider
      label={label}
      value={background[key]}
      min={0}
      max={100}
      onChange={(value) => onPreview({ [key]: value })}
      onSettle={onSettle}
    />
  )
  return (
    <>
      {wide && (
        <Choice
          label="How the photo fills the slides"
          value={background.repeat ? 'each' : 'across'}
          options={[
            { value: 'across', label: 'One across all slides' },
            { value: 'each', label: 'Same on each slide' },
          ]}
          onChange={(value) => onSet({ repeat: value === 'each' })}
        />
      )}
      {slider('Blur', 'blur')}
      {slider('Dim', 'dim')}
      {slider('Position', 'position')}
    </>
  )
}

/** Photos already in the project, and a button for another. */
function PhotoRow({
  chosen,
  onPick,
}: {
  chosen: string | null
  onPick: (assetId: string) => void
}) {
  const doc = useDoc()
  const photos = usePhotos((state) => state.photos)
  const input = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const receive = async (file: File) => {
    setMessage('Adding photo…')
    try {
      const { assetIds, failed } = await importPhotos([file])
      await usePhotos.getState().ensure(assetIds)
      if (assetIds[0]) onPick(assetIds[0])
      setMessage(
        failed.length > 0
          ? `Couldn’t read ${failed.join(', ')}. Save as JPG or PNG and try again.`
          : '',
      )
    } catch {
      setMessage('Not enough storage for that photo. Delete some drafts and try again.')
    }
  }
  return (
    <>
      <div className="-mx-1 flex gap-2.5 overflow-x-auto p-1">
        <button
          type="button"
          onClick={() => input.current?.click()}
          className="flex h-12 shrink-0 items-center gap-2 rounded-lg border border-line px-3 text-sm hover:bg-wash"
        >
          <ImagePlus size={18} aria-hidden /> Choose photo
        </button>
        {assetIdsIn(doc).map((id, i) => {
          const photo = photos.get(id)
          return (
            photo && (
              <button
                key={id}
                type="button"
                aria-label={`Photo ${i + 1}`}
                aria-pressed={id === chosen}
                onClick={() => onPick(id)}
                className={SWATCH}
              >
                <PhotoSwatch photo={photo} />
              </button>
            )
          )
        })}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        data-testid="background-input"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void receive(file)
        }}
      />
      {message && (
        <p role="status" className="text-sm text-muted">
          {message}
        </p>
      )}
    </>
  )
}

const SMALL = { width: 64, height: 48 }

function PhotoSwatch({ photo }: { photo: Photo }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const context = canvas.current!.getContext('2d')!
    const { source, place } = cropWindow(DEFAULT_CROP, photo, SMALL)
    const ratio = photo.image.width / photo.width
    context.setTransform(2, 0, 0, 2, SMALL.width, SMALL.height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(
      photo.image,
      source.x * ratio,
      source.y * ratio,
      source.width * ratio,
      source.height * ratio,
      place.x,
      place.y,
      place.width,
      place.height,
    )
  }, [photo])
  return (
    <canvas ref={canvas} width={SMALL.width * 2} height={SMALL.height * 2} className="size-full" />
  )
}

interface TextureButtonProps {
  name?: TextureName
  label: string
  pressed: boolean
  onClick: () => void
}

function TextureButton({ name, label, pressed, onClick }: TextureButtonProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!name) return
    // One at a time, as each takes a moment to work out the first time.
    const timer = setTimeout(() => {
      const context = canvas.current?.getContext('2d')
      if (!context) return
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, SMALL.width * 2, SMALL.height * 2)
      context.scale(1.5, 1.5)
      paintTexture(context, name, { x: -25, y: 0, width: 120, height: 80 }, 1)
    })
    return () => clearTimeout(timer)
  }, [name])
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className="group grid shrink-0 justify-items-center gap-1 text-xs"
    >
      <span className="block h-12 w-16 overflow-hidden rounded-lg border border-black/15 bg-[#d9cfbd] group-aria-pressed:outline-2 group-aria-pressed:outline-offset-2 group-aria-pressed:outline-accent">
        {name && (
          <canvas
            ref={canvas}
            width={SMALL.width * 2}
            height={SMALL.height * 2}
            className="size-full"
            aria-hidden
          />
        )}
      </span>
      {label}
    </button>
  )
}

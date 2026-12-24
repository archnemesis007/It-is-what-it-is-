import { Search, Star, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  instantiateTemplate,
  matchesSearch,
  photoCount,
  TEMPLATE_CATEGORIES,
  type TemplateCategory,
} from '@/core/templates'
import type { Doc } from '@/core/types'
import { templates } from '@/data/templates'
import { useTemplates } from '@/state/templates'
import { Button, IconButton } from '@/ui/Button'
import { Choice } from '@/ui/Choice'
import { Dialog } from '@/ui/Dialog'
import { Strip } from './Strip'
import { useThumbnail } from './useThumbnail'

/** How many of the latest ones count as new. The list in data/templates starts with those. */
const NEW = 12

type Filter = 'All' | 'New' | 'Picks' | 'Favourites' | 'Yours' | TemplateCategory

interface Item {
  id: string
  name: string
  doc: Doc
  /** Words to find it by. */
  about: string
  filters: Filter[]
  /** Ones someone saved have a picture already, and can be deleted. */
  saved?: { image: Blob | undefined }
}

const READY_MADE: Item[] = templates.map((template, i) => ({
  id: template.id,
  name: template.name,
  doc: instantiateTemplate(template),
  about: [template.name, template.category, template.ratio, ...(template.tags ?? [])].join(' '),
  filters: [
    template.category,
    ...(i < NEW ? ['New' as const] : []),
    ...(template.pick ? ['Picks' as const] : []),
  ],
}))

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`

interface TemplateBrowserProps {
  /** What the button on each one says. */
  action: string
  onUse: (name: string, doc: Doc) => void
  /** Leaves out templates that cannot be used here. */
  accepts?: (doc: Doc) => boolean
  /** Height of the pictures. */
  size: string
}

export function TemplateBrowser({ action, onUse, accepts, size }: TemplateBrowserProps) {
  const [filter, setFilter] = useState<Filter>('All')
  const [search, setSearch] = useState('')
  const [deleting, setDeleting] = useState<Item | null>(null)
  const [failed, setFailed] = useState(false)
  const favourites = useTemplates((state) => state.favourites)
  const saved = useTemplates((state) => state.saved)
  const { refresh, remove, toggleFavourite } = useTemplates.getState()
  useEffect(() => {
    void refresh().catch(() => undefined)
  }, [refresh])

  const items: Item[] = [
    ...saved.map(({ project: { id, name, doc }, thumbnail }) => ({
      ...{ id, name, doc },
      about: `${name} yours saved ${doc.ratio}`,
      filters: ['Yours' as const],
      saved: { image: thumbnail },
    })),
    ...READY_MADE,
  ].filter(({ doc }) => !accepts || accepts(doc))
  const isFavourite = ({ id }: Item) => favourites.includes(id)
  const filters: Filter[] = [
    'All',
    ...(items.some(({ saved: own }) => own) ? (['Yours'] as const) : []),
    ...(items.some(isFavourite) ? (['Favourites'] as const) : []),
    'New',
    'Picks',
    ...TEMPLATE_CATEGORIES.filter((name) => items.some(({ filters: in_ }) => in_.includes(name))),
  ]
  // The last favourite may just have been taken out.
  const current = filters.includes(filter) ? filter : 'All'
  const shown = items.filter(
    (item) =>
      (current === 'All' ||
        (current === 'Favourites' ? isFavourite(item) : item.filters.includes(current))) &&
      matchesSearch(search, [item.about]),
  )

  return (
    <>
      <div className="mb-5 grid gap-3">
        <label className="flex h-11 max-w-md items-center gap-2 rounded-lg border border-line px-3 focus-within:border-accent">
          <Search size={18} aria-hidden className="shrink-0 text-muted" />
          <input
            type="search"
            aria-label="Search templates"
            placeholder="Search templates"
            enterKeyHint="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
            className="w-full min-w-0 bg-transparent text-base outline-none"
          />
        </label>
        <Choice
          oneLine
          label="Template category"
          value={current}
          onChange={setFilter}
          options={filters.map((value) => ({ value, label: value }))}
        />
      </div>
      {failed && (
        <p role="alert" className="mb-4 text-sm text-danger">
          That template couldn’t be deleted. Try again.
        </p>
      )}
      {shown.length === 0 && (
        <p className="text-sm text-muted">
          Nothing matches.{' '}
          <button
            type="button"
            className="font-semibold text-accent underline"
            onClick={() => {
              setSearch('')
              setFilter('All')
            }}
          >
            Show all templates
          </button>
        </p>
      )}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-8">
        {shown.map((item) => (
          <TemplateRow
            key={item.id}
            item={item}
            size={size}
            action={action}
            favourite={isFavourite(item)}
            onFavourite={() => toggleFavourite(item.id)}
            onDelete={() => setDeleting(item)}
            onUse={() => onUse(item.name, item.saved ? item.doc : fresh(item.id))}
          />
        ))}
      </ul>
      {deleting && (
        <Dialog title={`Delete “${deleting.name}”?`} onClose={() => setDeleting(null)}>
          <p className="mb-5 text-sm">Drafts you made from this template stay as they are.</p>
          <div className="flex justify-end gap-2">
            <Button onClick={() => setDeleting(null)}>Keep template</Button>
            <Button
              variant="danger"
              onClick={() => {
                setDeleting(null)
                setFailed(false)
                remove(deleting.id).catch(() => setFailed(true))
              }}
            >
              Delete template
            </Button>
          </div>
        </Dialog>
      )}
    </>
  )
}

/** With ids of its own, so that two drafts from one template share nothing. */
const fresh = (id: string) => instantiateTemplate(templates.find((template) => template.id === id)!)

interface TemplateRowProps {
  item: Item
  size: string
  action: string
  favourite: boolean
  onFavourite: () => void
  onDelete: () => void
  onUse: () => void
}

function TemplateRow({
  item: { id, name, doc, saved },
  size,
  action,
  favourite,
  onFavourite,
  onDelete,
  onUse,
}: TemplateRowProps) {
  const row = useRef<HTMLLIElement>(null)
  const image = useThumbnail(id, doc, row, saved?.image)
  return (
    <li ref={row}>
      <div
        className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
        role="region"
        aria-label={`${name} preview`}
        tabIndex={0}
      >
        <Strip doc={doc} image={image} className={`w-max max-w-none ${size}`} />
      </div>
      <div className="mt-2 flex items-center gap-1">
        <div className="mr-auto min-w-0">
          <h3 className="truncate font-semibold">{name}</h3>
          <p className="text-sm text-muted">
            {doc.mode === 'grid' ? `3 × ${doc.rows} grid` : plural(doc.slides.length, 'slide')},{' '}
            {plural(photoCount(doc), 'photo')}
          </p>
        </div>
        {saved && <IconButton icon={Trash2} label={`Delete template ${name}`} onClick={onDelete} />}
        <IconButton
          icon={Star}
          label={`Favourite ${name}`}
          aria-pressed={favourite}
          onClick={onFavourite}
          className="aria-pressed:text-accent aria-pressed:[&_svg]:fill-current"
        />
        <Button onClick={onUse} aria-label={`${action} ${name}`} className="ml-1">
          {action}
        </Button>
      </div>
    </li>
  )
}

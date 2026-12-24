import Konva from 'konva'
import { useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Group, Image, Layer, Line, Rect, Stage, Transformer } from 'react-konva'
import { NO_ADJUSTMENTS } from '@/core/adjustments'
import { clampCrop, panCrop, photoPlacement } from '@/core/crop'
import { windowOf } from '@/core/frames'
import { overlayAt } from '@/core/overlays'
import { isThin, stretchesFreely } from '@/core/stickers'
import {
  artboardSize,
  boundingBox,
  clamp,
  slideHeight,
  type Point,
  type Rect as Box,
} from '@/core/geometry'
import { boundsOf, elementsTouching, moveElements, withGroups } from '@/core/groups'
import { settingsOf } from '@/core/looks'
import {
  equalSizes,
  snapBox,
  snapSize,
  snapTargets,
  type Guide,
  type SnapTargets,
  type Span,
} from '@/core/snapping'
import type { Element, PhotoElement } from '@/core/types'
import { edgeScrollSpeed, fitRegion, keepVisible, zoomAt } from '@/core/viewport'
import { useDoc, useEditor, useSelection } from '@/state/editor'
import { usePhotos } from '@/state/photos'
import { useView } from '@/state/view'
import { BackgroundView } from './BackgroundView'
import { ElementView } from './ElementView'
import { CutLines, SafeZones, SnapGuides } from './Guides'
import type { Photo } from './photo'
import { Eyedropper } from './Eyedropper'
import { fitText } from './text'
import { useAdjusted } from './useAdjusted'

// Lets a second finger turn a drag into a pinch without lifting the first.
Konva.hitOnDragEnabled = true

const SNAP_DISTANCE = 6
const ROTATION_DETENTS = [0, 45, 90, 135, 180, 225, 270, 315]
const ACCENT = '#0b6e5c'

/**
 * With a mouse, anything can be dragged straight away. With a finger, only the selected element
 * can: otherwise swiping across a full-bleed photo would move it instead of panning the canvas.
 */
const hasMouse = window.matchMedia('(pointer: fine)').matches

const editor = () => useEditor.getState()
const findElement = (id: string) =>
  editor().history.present.elements.find((element) => element.id === id)

/** Below this height on screen, handles on a thin strip would overlap and leave nowhere to grab it. */
const THIN = 64

/** Turns the scale the handles applied into real dimensions, so borders and text stay crisp. */
function resize(element: Element, scaleX: number, scaleY: number, fromSide: boolean): Element {
  const width = element.width * scaleX
  if (element.type !== 'text') return { ...element, width, height: element.height * scaleY }
  return fitText(
    fromSide
      ? { ...element, width }
      : {
          ...element,
          width,
          fontSize: element.fontSize * scaleX,
          letterSpacing: element.letterSpacing * scaleX,
        },
  )
}

/** A tick when something catches. Android only: iOS has no web vibration. */
const tick = () => navigator.vibrate?.(8)

/** Boxes of everything square to the canvas. The size of a tilted thing cannot be judged by eye. */
const uprightBoxes = (elements: Element[]) =>
  elements
    .filter((element) => !element.hidden && isUpright(element.rotation))
    .map((element) => boundingBox(element))

const isUpright = (degrees: number) => Math.abs(Math.sin((degrees * Math.PI) / 90)) < 1e-3
const isOnItsSide = (degrees: number) => Math.abs(Math.sin((degrees * Math.PI) / 180)) > 0.5

/** The element's own sides that a handle changes. */
function sidesOf(anchor: string, element: Element): ('width' | 'height')[] {
  if (anchor === 'rotater') return []
  if (anchor.startsWith('middle')) return ['width']
  if (anchor.endsWith('center')) return ['height']
  // Text decides its own height.
  return element.type === 'text' ? ['width'] : ['width', 'height']
}

const others = (element: Element) =>
  uprightBoxes(editor().history.present.elements.filter(({ id }) => id !== element.id))

/** Marks sizes that match the element being resized, now that it has its new size. */
function matchingSizes(element: Element, anchor: string | null): Span[] {
  if (!anchor || !isUpright(element.rotation) || editor().selectedIds.length > 1) return []
  const turned = isOnItsSide(element.rotation)
  const sides = sidesOf(anchor, element).map((side) =>
    turned ? (side === 'width' ? 'height' : 'width') : side,
  )
  return equalSizes(boundingBox(element), others(element), sides)
}

/** Pulls the box a handle asks for, in screen px, towards the size of something else. */
function snapResize<T extends Box & { rotation: number }>(
  element: Element,
  anchor: string,
  before: T,
  after: T,
): T {
  const sides = sidesOf(anchor, element)
  if (sides.length === 0 || !isUpright(element.rotation)) return after
  // Holding Alt resizes about the centre, and turns snapping off as it does when dragging.
  const middle = (box: T) => {
    const [x, y] = [box.width / 2, box.height / 2]
    const [cos, sin] = [Math.cos(box.rotation), Math.sin(box.rotation)]
    return { x: box.x + x * cos - y * sin, y: box.y + x * sin + y * cos }
  }
  const [was, is] = [middle(before), middle(after)]
  if (Math.hypot(was.x - is.x, was.y - is.y) < 1e-3) return after

  const { scale } = editor().viewport
  const turned = isOnItsSide(element.rotation)
  const isCorner = anchor.includes('-') && !/middle|center/.test(anchor)
  const sameShape = Math.abs((after.width * before.height) / (after.height * before.width) - 1)
  const size = snapSize(
    { width: after.width / scale, height: after.height / scale },
    others(element).map(({ width, height }) =>
      turned ? { width: height, height: width } : { width, height },
    ),
    sides,
    // Shapes and tape stretch freely, unless Shift is held.
    isCorner && (!stretchesFreely(element) || sameShape < 1e-6),
    SNAP_DISTANCE / scale,
  )
  const width = size.width * scale
  const height = size.height * scale
  // The side or corner opposite the handle stays where it is.
  const dx = anchor.includes('left') ? after.width - width : 0
  const dy = anchor.includes('top') ? after.height - height : 0
  const [cos, sin] = [Math.cos(after.rotation), Math.sin(after.rotation)]
  return {
    ...after,
    width,
    height,
    x: after.x + dx * cos - dy * sin,
    y: after.y + dx * sin + dy * cos,
  }
}

const adds = (event: Event) => {
  const { shiftKey, ctrlKey, metaKey } = event as MouseEvent
  return editor().selecting || shiftKey || ctrlKey || metaKey
}

/** Everything that moves in one drag. */
interface Drag {
  /** The one being held. Konva drags the rest too, but only this one decides where they all go. */
  leader: Konva.Node
  items: { node: Konva.Node; start: Point }[]
  /** Around them all, where they started. */
  box: Box
  /** How far they have moved. */
  by: Point
  targets: SnapTargets
  /** Whether they are on a guide right now. */
  snapped: boolean
  scrolling: boolean
  /** Screen distance from the finger to the leader's centre. */
  grip: number
}

function useStageSize() {
  const ref = useRef<HTMLDivElement>(null)
  const setScreen = useEditor((state) => state.setScreen)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect
      setScreen({ width, height })
    })
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [setScreen])
  return ref
}

/** Chooses a starting view once the stage has a size: one slide on phones, everything on desktop. */
function useInitialView(projectId: string | undefined) {
  const screen = useEditor((state) => state.screen)
  const fitted = useRef<string>(undefined)
  useEffect(() => {
    if (!projectId || screen.width === 0 || fitted.current === projectId) return
    fitted.current = projectId
    const { history, setViewport } = editor()
    const board = artboardSize(history.present)
    const height = board.height
    const region =
      screen.width < 700 && history.present.mode === 'carousel'
        ? { x: 0, y: 0, width: 360, height }
        : { x: 0, y: 0, ...board }
    setViewport(fitRegion(region, screen, 32))
  }, [projectId, screen])
}

interface EditorStageProps {
  /** Opens the photo picker for one frame. */
  onPickPhoto: (elementId: string) => void
  onEditText: () => void
}

export function EditorStage({ onPickPhoto, onEditText }: EditorStageProps) {
  const doc = useDoc()
  const selection = useSelection()
  const selecting = useEditor((state) => state.selecting)
  const several = selection.length > 1
  const selected = several ? null : selection[0]
  const cropping = useEditor((state) => state.cropping)
  const comparing = useEditor((state) => state.comparing)
  const selectedFromLayers = useEditor((state) => state.selectedFromLayers)
  const viewport = useEditor((state) => state.viewport)
  const screen = useEditor((state) => state.screen)
  const projectId = useEditor((state) => state.project?.id)
  const photos = usePhotos((state) => state.photos)
  const { cutLines, safeZones, snapping } = useView()

  const containerRef = useStageSize()
  useInitialView(projectId)

  const contentRef = useRef<Konva.Layer>(null)
  const transformerRef = useRef<Konva.Transformer>(null)
  const [guides, setGuides] = useState<Guide[]>([])
  /** Gaps or sizes that match right now. */
  const [spans, setSpans] = useState<Span[]>([])
  /** The elements being resized, before they are committed. */
  const [live, setLive] = useState<ReadonlyMap<string, Element>>(new Map())
  const liveRef = useRef(new Map<string, Element>())
  /** Whether the element being resized matches another right now. */
  const sized = useRef(false)
  /** True while something is dragged or resized. */
  const [busy, setBusy] = useState(false)
  /** The selection box being drawn with the mouse. */
  const [box, setBox] = useState<Box | null>(null)
  const boxing = useRef(false)

  const board = artboardSize(doc)
  const croppingPhoto = cropping && selected?.type === 'photo' ? selected : null

  useEffect(() => {
    const nodes = selection.flatMap((element) => {
      if (cropping || element.locked) return []
      return contentRef.current?.findOne((child: Konva.Node) => child.id() === element.id) ?? []
    })
    transformerRef.current?.nodes(nodes)
  }, [selection, cropping])

  /** True from the moment a second finger lands until the next fresh touch. */
  const multiTouch = useRef(false)

  const drag = useRef<Drag | null>(null)
  /** Stops the loop that pans the canvas while something is held at the side of the screen. */
  const stopEdgeScroll = useRef<() => void>(undefined)
  useEffect(() => () => stopEdgeScroll.current?.(), [])

  /** What a tap would reach if the selected overlays were not there. */
  const beneathOverlays = (at: Point): Element | undefined => {
    const layer = contentRef.current!
    const overlays = selection.flatMap(({ id, type }) =>
      type === 'overlay' ? (layer.findOne((child: Konva.Node) => child.id() === id) ?? []) : [],
    )
    for (const node of overlays) node.listening(false)
    layer.drawHit()
    let hit: Konva.Node | null = layer.getIntersection(at)
    for (const node of overlays) node.listening(true)
    layer.drawHit()
    while (hit && !hit.id()) hit = hit.getParent()
    return hit ? findElement(hit.id()) : undefined
  }
  const beneath = useRef(beneathOverlays)
  useEffect(() => {
    beneath.current = beneathOverlays
  })

  // One object for every element, so that moving one does not redraw the rest.
  const events = useMemo(() => {
    /** The resize box covers the element when it was picked in the Layers panel. */
    const tapped = ({ currentTarget }: Konva.KonvaEventObject<Event>) =>
      currentTarget === transformerRef.current ? editor().selectedIds[0] : currentTarget.id()
    const open = (event: Konva.KonvaEventObject<Event>) => {
      // Konva reports a tap for each finger lifted after a pinch.
      if (multiTouch.current) return
      let element = findElement(tapped(event)!)
      if (!element) return
      event.cancelBubble = true
      if (element.type === 'overlay') {
        element = beneath.current(event.target.getStage()!.getPointerPosition()!)
        if (!element) {
          if (!adds(event.evt)) editor().select(null)
          return
        }
      }
      if (adds(event.evt)) {
        editor().toggle(element.id)
        return
      }
      const isEmptyFrame = element.type === 'photo' && !element.assetId
      editor().select(element.id)
      if (isEmptyFrame && !element.locked) onPickPhoto(element.id)
    }
    const edit = (event: Konva.KonvaEventObject<Event>) => {
      if (multiTouch.current || adds(event.evt)) return
      const id = tapped(event)
      const element = id ? findElement(id) : undefined
      if (!element || element.locked) return
      event.cancelBubble = true
      // Reaches one thing inside a group.
      if (editor().selectedIds.length > 1) editor().selectOnly(element.id)
      if (element.type === 'photo' && element.assetId) editor().setCropping(true)
      if (element.type === 'text') onEditText()
    }

    /** Moves everything being dragged to follow the leader, snapping the box around it all. */
    const place = (current: Drag, snapping: boolean) => {
      const { history, viewport: view } = editor()
      const limits = artboardSize(history.present)
      const { leader, items, box: from } = current
      const start = items.find(({ node }) => node === leader)!.start
      // An element whose centre left the artboard could be lost for good.
      const within = (axis: 'x' | 'y', by: number, limit: number) => {
        const centres = items.map((item) => item.start[axis])
        return clamp(
          by,
          Math.min(0, -Math.min(...centres)),
          Math.max(0, limit - Math.max(...centres)),
        )
      }
      const x = within('x', leader.x() - start.x, limits.width)
      const y = within('y', leader.y() - start.y, limits.height)
      const snap = snapping
        ? snapBox(
            { ...from, x: from.x + x, y: from.y + y },
            current.targets,
            SNAP_DISTANCE / view.scale,
          )
        : { dx: 0, dy: 0, guides: [], spans: [] }
      current.by = { x: x + snap.dx, y: y + snap.dy }
      for (const item of items) {
        item.node.position({ x: item.start.x + current.by.x, y: item.start.y + current.by.y })
      }
      setGuides(snap.guides)
      setSpans(snap.spans)
      const snapped = snap.guides.length + snap.spans.length > 0
      if (snapped && !current.snapped) tick()
      current.snapped = snapped
    }

    /** Runs for the whole drag, because a finger held still at the edge sends no events. */
    const startEdgeScroll = (current: Drag) => {
      const node = current.leader
      const stage = node.getStage()!
      const from = stage.getPointerPosition()?.x ?? 0
      let last = performance.now()
      let frame = 0
      const step = (now: number) => {
        frame = requestAnimationFrame(step)
        // Capped, so that one slow frame cannot throw the canvas a whole slide along.
        const seconds = Math.min(now - last, 50) / 1000
        last = now
        const pointer = stage.getPointerPosition()
        if (!pointer) return
        const { viewport: view, screen: size, history, setViewport } = editor()
        const { width } = artboardSize(history.present)
        const speed = edgeScrollSpeed(pointer.x, from, view, width, size.width)
        current.scrolling = speed !== 0
        if (speed === 0) return
        const x = view.x + speed * seconds
        // The canvas slides under the finger, so the element moves the other way to stay with it.
        node.x((pointer.x + current.grip - x) / view.scale)
        stage.x(x)
        setViewport({ ...view, x })
        // Snapping while everything is on the move would only make it stutter.
        place(current, false)
      }
      frame = requestAnimationFrame(step)
      stopEdgeScroll.current = () => cancelAnimationFrame(frame)
    }

    return {
      onClick: open,
      onTap: open,
      onDblClick: edit,
      onDblTap: edit,
      onDragStart: (event: Konva.KonvaEventObject<DragEvent>) => {
        // The others in a selection report their own drags, which the leader's already covers.
        if (drag.current?.leader.isDragging()) return
        const leader = event.currentTarget
        const id = leader.id()
        if (!editor().selectedIds.includes(id)) {
          if (adds(event.evt)) editor().selectMore(withGroups(editor().history.present, [id]))
          else editor().select(id)
        }
        const { selectedIds, history } = editor()
        const current = history.present
        const moving = current.elements.filter(
          (element) => selectedIds.includes(element.id) && !element.locked && !element.hidden,
        )
        const neighbours = current.elements.filter(
          (element) => !moving.includes(element) && !element.hidden,
        )
        const next: Drag = {
          leader,
          items: moving.flatMap((element) => {
            const node = leader
              .getLayer()
              ?.findOne((child: Konva.Node) => child.id() === element.id)
            return node ? { node, start: { x: element.x, y: element.y } } : []
          }),
          box: boundsOf(moving),
          by: { x: 0, y: 0 },
          targets: snapTargets(
            current.slides.length,
            current.rows,
            slideHeight(current),
            neighbours.map(boundingBox),
          ),
          snapped: false,
          scrolling: false,
          grip: 0,
        }
        drag.current = next
        setBusy(true)
        // Started here because the Transformer would first move them a second time.
        for (const { node } of next.items) if (node !== leader) node.startDrag(event)
        startEdgeScroll(next)
      },
      onDragMove: (event: Konva.KonvaEventObject<DragEvent>) => {
        const node = event.currentTarget
        const current = drag.current
        if (current?.leader !== node) return
        // Konva has just put the node exactly where the finger wants it, before any snapping.
        const pointer = node.getStage()?.getPointerPosition()
        if (pointer) current.grip = node.absolutePosition().x - pointer.x
        place(current, useView.getState().snapping && !event.evt.altKey && !current.scrolling)
      },
      onDragEnd: (event: Konva.KonvaEventObject<DragEvent>) => {
        const current = drag.current
        if (current?.leader !== event.currentTarget) return
        drag.current = null
        stopEdgeScroll.current?.()
        setGuides([])
        setSpans([])
        setBusy(false)
        const { items, by } = current
        // Konva may have moved the others since, and React skips values it thinks are unchanged.
        for (const { node, start } of items) node.position({ x: start.x + by.x, y: start.y + by.y })
        const ids = items.map(({ node }) => node.id())
        if (by.x !== 0 || by.y !== 0) editor().apply((doc) => moveElements(doc, ids, by.x, by.y))
      },
      onTransform: (event: Konva.KonvaEventObject<Event>) => {
        const node = event.currentTarget
        const element = liveRef.current.get(node.id()) ?? findElement(node.id())
        if (!element) return
        const fromSide = transformerRef.current?.getActiveAnchor()?.startsWith('middle') ?? false
        const next = {
          ...resize(element, node.scaleX(), node.scaleY(), fromSide),
          x: node.x(),
          y: node.y(),
          rotation: node.rotation(),
        }
        node.scale({ x: 1, y: 1 })
        liveRef.current.set(element.id, next)
        // Each selected node reports in turn. Drawing once, after the last, keeps big groups smooth.
        if (node !== transformerRef.current?.nodes().at(-1)) return
        const matching = !useView.getState().snapping
          ? []
          : matchingSizes(next, transformerRef.current.getActiveAnchor())
        if (matching.length > 0 && !sized.current) tick()
        sized.current = matching.length > 0
        // Konva measures the nodes again on the next move, so they have to be redrawn by then.
        flushSync(() => {
          setBusy(true)
          setLive(new Map(liveRef.current))
          setSpans(matching)
        })
      },
      onTransformEnd: () => {
        const next = liveRef.current
        // The first node to report commits them all, as one undo step.
        if (next.size === 0) return
        liveRef.current = new Map()
        setLive(liveRef.current)
        setSpans([])
        sized.current = false
        setBusy(false)
        editor().apply((doc) => ({
          ...doc,
          elements: doc.elements.map((element) => next.get(element.id) ?? element),
        }))
      },
    }
  }, [onPickPhoto, onEditText])

  // --- Viewport and crop gestures ---

  const toLocal = (client: { clientX: number; clientY: number }): Point => {
    const box = containerRef.current!.getBoundingClientRect()
    return { x: client.clientX - box.left, y: client.clientY - box.top }
  }

  const changeCrop = (change: (element: PhotoElement, photo: Photo) => PhotoElement['crop']) => {
    if (!croppingPhoto?.assetId) return
    const element = findElement(croppingPhoto.id)
    const photo = photos.get(croppingPhoto.assetId)
    if (element?.type !== 'photo' || !photo) return
    editor().previewPatch(element.id, { crop: change(element, photo) })
  }

  /** Zooms the photo in crop mode, and the canvas otherwise. */
  const zoomBy = (factor: number, at: Point) => {
    if (croppingPhoto) {
      changeCrop((element, photo) =>
        clampCrop({ ...element.crop, zoom: element.crop.zoom * factor }, photo, windowOf(element)),
      )
      return
    }
    const view = editor().viewport
    editor().setViewport(keepVisible(zoomAt(view, at, view.scale * factor), board, screen))
  }

  const handleWheel = ({ evt }: Konva.KonvaEventObject<WheelEvent>) => {
    evt.preventDefault()
    const sideways = Math.abs(evt.deltaX) > Math.abs(evt.deltaY) || evt.shiftKey
    if (sideways && !evt.ctrlKey && !croppingPhoto) {
      const view = editor().viewport
      const x = view.x - (evt.deltaX || evt.deltaY)
      editor().setViewport(keepVisible({ ...view, x }, board, screen))
      return
    }
    // Trackpad pinches arrive as ctrl + small deltas; mouse wheels as large ones.
    const speed = evt.ctrlKey ? 0.01 : 0.0015
    zoomBy(Math.exp(-evt.deltaY * speed), toLocal(evt))
  }

  const pinch = useRef<{ distance: number; middle: Point } | null>(null)

  const handleTouchMove = ({ evt, target }: Konva.KonvaEventObject<TouchEvent>) => {
    const [a, b] = evt.touches
    if (!a || !b) return
    evt.preventDefault()
    target.getStage()?.stopDrag()
    for (const node of transformerRef.current?.nodes() ?? []) node.stopDrag()
    cropDrag.current = null

    const first = toLocal(a)
    const second = toLocal(b)
    const distance = Math.hypot(first.x - second.x, first.y - second.y)
    const middle = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
    const last = pinch.current
    pinch.current = { distance, middle }
    if (!last) return
    if (!croppingPhoto) {
      const view = editor().viewport
      editor().setViewport({
        ...view,
        x: view.x + middle.x - last.middle.x,
        y: view.y + middle.y - last.middle.y,
      })
    }
    zoomBy(distance / last.distance, middle)
  }

  const cropDrag = useRef<{ at: Point; moved: boolean } | null>(null)

  const handlePointerMove = ({ evt }: Konva.KonvaEventObject<PointerEvent>) => {
    const pan = cropDrag.current
    if (!croppingPhoto || !pan) return
    const at = toLocal(evt)
    const dx = (at.x - pan.at.x) / viewport.scale
    const dy = (at.y - pan.at.y) / viewport.scale
    if (Math.hypot(at.x - pan.at.x, at.y - pan.at.y) < 3 && !pan.moved) return
    cropDrag.current = { at, moved: true }
    // Turn the screen movement into the frame's own axes, so tilted frames pan naturally.
    const angle = (-croppingPhoto.rotation * Math.PI) / 180
    const delta = {
      x: dx * Math.cos(angle) - dy * Math.sin(angle),
      y: dx * Math.sin(angle) + dy * Math.cos(angle),
    }
    changeCrop((element, photo) => panCrop(element.crop, delta, photo, windowOf(element), element))
  }

  const handlePointerUp = ({ target }: Konva.KonvaEventObject<PointerEvent>) => {
    const moved = cropDrag.current?.moved
    cropDrag.current = null
    // A tap outside the photo leaves crop mode.
    if (croppingPhoto && !moved && !multiTouch.current && target === target.getStage())
      editor().setCropping(false)
  }

  const clearSelection = ({ target, evt }: Konva.KonvaEventObject<Event>) => {
    if (target !== target.getStage() || cropping || multiTouch.current) return
    // A near miss while collecting things must not lose them all.
    if (adds(evt)) return
    // The first tap lets go of what is selected. Only then does one reach for an overlay, or an overlay
    // over the whole slide would leave nowhere to tap to select nothing.
    const view = editor().viewport
    const at = target.getStage()!.getPointerPosition()
    const overlay =
      selection.length === 0 && at
        ? overlayAt(doc, { x: (at.x - view.x) / view.scale, y: (at.y - view.y) / view.scale })
        : undefined
    editor().select(overlay?.id ?? null)
  }

  /** Draws a selection box with the mouse. Listens to the window, so it can end off the canvas. */
  const startBox = ({ target, evt }: Konva.KonvaEventObject<PointerEvent>) => {
    if (evt.pointerType !== 'mouse' || evt.button !== 0 || cropping || !adds(evt)) return
    // Things that can be dragged, and the resize handles, keep doing their own job.
    for (let node: Konva.Node | null = target; node && node !== target.getStage();) {
      if (node.draggable()) return
      node = node.getParent()
    }
    const toBoard = (event: PointerEvent): Point => {
      const at = toLocal(event)
      const view = editor().viewport
      return { x: (at.x - view.x) / view.scale, y: (at.y - view.y) / view.scale }
    }
    const from = toBoard(evt)
    let drawn: Box | null = null
    const ends = new AbortController()
    const { signal } = ends
    const finish = (keep: boolean) => {
      ends.abort()
      boxing.current = false
      setBox(null)
      if (keep && drawn) editor().selectMore(elementsTouching(editor().history.present, drawn))
    }
    boxing.current = true
    window.addEventListener(
      'pointermove',
      (event) => {
        const to = toBoard(event)
        const next = {
          x: Math.min(from.x, to.x),
          y: Math.min(from.y, to.y),
          width: Math.abs(to.x - from.x),
          height: Math.abs(to.y - from.y),
        }
        // Less than this is a click, which Konva reports by itself.
        if (!drawn && Math.max(next.width, next.height) * editor().viewport.scale < 4) return
        drawn = next
        setBox(next)
      },
      { signal },
    )
    window.addEventListener('pointerup', () => finish(true), { signal })
    window.addEventListener('pointercancel', () => finish(false), { signal })
  }

  const photoOf = (element: Element) =>
    element.type === 'photo' && element.assetId ? photos.get(element.assetId) : undefined

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 touch-none overflow-hidden"
      data-testid="stage"
    >
      <Stage
        width={screen.width}
        height={screen.height}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.scale}
        scaleY={viewport.scale}
        draggable={!cropping}
        dragBoundFunc={(position) => {
          const view = editor().viewport
          // The canvas stays put while a selection box is drawn over it.
          if (boxing.current) return { x: view.x, y: view.y }
          return keepVisible({ ...position, scale: view.scale }, board, screen)
        }}
        onDragEnd={(event) => {
          const stage = event.target
          if (stage === stage.getStage()) {
            editor().setViewport({ ...editor().viewport, x: stage.x(), y: stage.y() })
          }
        }}
        onWheel={handleWheel}
        onTouchStart={({ evt }) => {
          multiTouch.current = evt.touches.length > 1
        }}
        onTouchMove={handleTouchMove}
        onTouchEnd={() => {
          pinch.current = null
        }}
        onPointerDown={(event) => {
          if (croppingPhoto) cropDrag.current = { at: toLocal(event.evt), moved: false }
          startBox(event)
        }}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={clearSelection}
        onTap={clearSelection}
      >
        <Layer
          ref={contentRef}
          clipX={0}
          clipY={0}
          clipWidth={board.width}
          clipHeight={board.height}
          opacity={croppingPhoto ? 0.15 : 1}
          listening={!croppingPhoto}
        >
          <BackgroundView doc={doc} photos={photos} />
          {doc.elements
            .filter((element) => !element.hidden)
            .map((element) => (
              <ElementView
                key={element.id}
                element={
                  comparing && element.type === 'photo' && selection.includes(element)
                    ? { ...element, adjustments: NO_ADJUSTMENTS, look: null }
                    : (live.get(element.id) ?? element)
                }
                photo={photoOf(element)}
                emptyFrames="button"
                draggable={
                  !element.locked && ((hasMouse && !selecting) || selection.includes(element))
                }
                events={events}
                listening={element.type !== 'overlay' || selection.includes(element)}
              />
            ))}
        </Layer>
        <Layer>
          {croppingPhoto && <CropOverlay element={croppingPhoto} photo={photoOf(croppingPhoto)} />}
          {safeZones && <SafeZones doc={doc} />}
          <CutLines doc={doc} scale={viewport.scale} lines={cutLines} />
          {selection
            .filter((element) => !element.hidden && (element.locked || (several && !busy)))
            .map((element) => (
              <Outline key={element.id} element={element} />
            ))}
          {box && (
            <Rect
              {...box}
              fill={`${ACCENT}22`}
              stroke={ACCENT}
              strokeWidth={1}
              strokeScaleEnabled={false}
              listening={false}
            />
          )}
          <Transformer
            ref={transformerRef}
            shouldOverdrawWholeArea={selectedFromLayers}
            onDblClick={events.onDblClick}
            onDblTap={events.onDblTap}
            onClick={selected?.type === 'overlay' ? events.onClick : undefined}
            onTap={selected?.type === 'overlay' ? events.onTap : undefined}
            ignoreStroke
            flipEnabled={false}
            keepRatio={!selected || !stretchesFreely(selected)}
            enabledAnchors={
              several
                ? ['top-left', 'top-right', 'bottom-left', 'bottom-right']
                : selected?.type === 'text' && selected.flow !== 'straight'
                  ? // Its box fits the letters, so there is nothing for the sides to change.
                    ['top-left', 'top-right', 'bottom-left', 'bottom-right']
                  : selected?.type === 'text'
                    ? [
                        'top-left',
                        'top-right',
                        'bottom-left',
                        'bottom-right',
                        'middle-left',
                        'middle-right',
                      ]
                    : selected && isThin(selected) && selected.height * viewport.scale < THIN
                      ? ['middle-left', 'middle-right']
                      : undefined
            }
            rotationSnaps={snapping ? ROTATION_DETENTS : []}
            rotationSnapTolerance={4}
            rotateAnchorOffset={26}
            borderStroke={ACCENT}
            borderStrokeWidth={1.5}
            anchorStroke={ACCENT}
            anchorFill="#ffffff"
            anchorSize={hasMouse ? 10 : 14}
            anchorCornerRadius={7}
            anchorStyleFunc={(anchor: Konva.Rect) => anchor.hitStrokeWidth(hasMouse ? 12 : 26)}
            boundBoxFunc={(before, after) => {
              // Something already thinner than this, such as a line, can still be made longer.
              const small = (side: 'width' | 'height', least: number) =>
                Math.abs(after[side]) < Math.min(least, Math.abs(before[side]) - 0.01)
              if (small('width', 14) || small('height', 8)) return before
              const anchor = transformerRef.current?.getActiveAnchor()
              return snapping && selected && anchor
                ? snapResize(selected, anchor, before, after)
                : after
            }}
          />
          {/* After the resize box, which would cover the mark on the element itself. */}
          <SnapGuides doc={doc} guides={guides} spans={spans} />
        </Layer>
      </Stage>
      <Eyedropper layer={contentRef} />
    </div>
  )
}

/**
 * Shows what is selected when the resize box does not: each thing in a multiple selection, and
 * locked ones (dashed), which have no handles because they cannot be moved.
 */
function Outline({ element }: { element: Element }) {
  return (
    <Rect
      x={element.x}
      y={element.y}
      offsetX={element.width / 2}
      offsetY={element.height / 2}
      width={element.width}
      height={element.height}
      rotation={element.rotation}
      stroke={ACCENT}
      strokeWidth={element.locked ? 2 : 1.5}
      strokeScaleEnabled={false}
      dash={element.locked ? [2, 4] : undefined}
      listening={false}
    />
  )
}

const GRID_LINE = { stroke: '#ffffff', strokeWidth: 1, strokeScaleEnabled: false, opacity: 0.6 }

/** The whole photo, faint, with the framed part at full strength on top. */
function CropOverlay({ element, photo }: { element: PhotoElement; photo: Photo | undefined }) {
  // The vignette belongs to the framed part, not to the photo as a whole.
  const image = useAdjusted(photo?.image, { ...settingsOf(element), vignette: 0 })
  if (!photo || !image) return null
  const window = windowOf(element)
  const middle = { x: window.x + window.width / 2, y: window.y + window.height / 2 }
  return (
    <>
      <Group x={element.x} y={element.y} rotation={element.rotation}>
        <Group {...middle} rotation={element.crop.angle}>
          <Group scaleX={element.flipX ? -1 : 1} scaleY={element.flipY ? -1 : 1}>
            <Image image={image} {...photoPlacement(element.crop, photo, window)} opacity={0.45} />
          </Group>
        </Group>
      </Group>
      {/* Plain, or it would blend with the faint copy of itself. */}
      <ElementView
        element={{ ...element, opacity: 1, blend: 'normal', shadow: undefined }}
        photo={photo}
        emptyFrames="hidden"
      />
      <Group x={element.x} y={element.y} rotation={element.rotation} listening={false}>
        {/* The edges, and thirds to line up a horizon or a face. */}
        {[0, 1 / 3, 2 / 3, 1].flatMap((part) => [
          <Line
            key={`x${part}`}
            {...GRID_LINE}
            points={[
              ...[window.x + window.width * part, window.y],
              ...[window.x + window.width * part, window.y + window.height],
            ]}
          />,
          <Line
            key={`y${part}`}
            {...GRID_LINE}
            points={[
              ...[window.x, window.y + window.height * part],
              ...[window.x + window.width, window.y + window.height * part],
            ]}
          />,
        ])}
      </Group>
    </>
  )
}

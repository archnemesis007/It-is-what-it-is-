import type { Rect } from '@/core/geometry'
import type { Adjustments } from '@/core/types'
import type { Photo } from './photo'
import { BLUR, DEVELOP, VERTEX } from './shaders'

/** Big photos are drawn in tiles, because some phones quietly shrink a large WebGL canvas. */
const TILE = 2048
/** Longest side of a blurred copy. Nobody can see that it is smaller, and it saves a lot of memory. */
const BLUR_EDGE = 2048
/** A blurred copy is shrunk until its blur is no wider than this, so a strong blur costs no more. */
const MAX_SIGMA = 3

/** How far each reaches, as a fraction of the photo's longest side. */
const blurSigma = (amount: number) => (amount > 0 ? 0.0004 + 0.02 * (amount / 100) ** 1.5 : 0)
const SHARPEN_SIGMA = 0.001

export interface BakeSettings {
  adjustments: Adjustments
  /** What shows, which the vignette follows: its middle and size as fractions of the photo. */
  frame: Rect & { angle: number }
}

interface Program {
  start: () => void
  uniform: (name: string) => WebGLUniformLocation | null
}

interface Target {
  texture: WebGLTexture
  framebuffer: WebGLFramebuffer
  width: number
  height: number
}

interface Darkroom {
  gl: WebGL2RenderingContext
  develop: Program
  blur: Program
  photo: WebGLTexture
  blurred: Target
  softer: Target
  /** Holds a blur between its two halves. */
  halfway: Target
  /** The proxy already on the graphics card, so that moving a slider does not send it again. */
  loaded: Photo['image'] | null
  /** Whether that one has smaller copies too, which blurring reads. */
  shrunk: boolean
}

/** Browsers allow only a few WebGL contexts, so every photo shares this one. */
let darkroom: Darkroom | null = null

function createProgram(gl: WebGL2RenderingContext, fragment: string): Program | null {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  const locations = new Map<string, WebGLUniformLocation | null>()
  return {
    start: () => gl.useProgram(program),
    uniform: (name) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name))
      return locations.get(name)!
    },
  }
}

function createTexture(gl: WebGL2RenderingContext): WebGLTexture {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return texture
}

function resize(gl: WebGL2RenderingContext, target: Target, width: number, height: number) {
  if (target.width === width && target.height === height) return
  gl.bindTexture(gl.TEXTURE_2D, target.texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  Object.assign(target, { width, height })
}

function createTarget(gl: WebGL2RenderingContext): Target {
  const target = {
    texture: createTexture(gl),
    framebuffer: gl.createFramebuffer(),
    width: 0,
    height: 0,
  }
  resize(gl, target, 1, 1)
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.framebuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target.texture, 0)
  return target
}

function openDarkroom(): Darkroom | null {
  if (darkroom && !darkroom.gl.isContextLost()) return darkroom
  darkroom = null
  const gl = document.createElement('canvas').getContext('webgl2', { antialias: false })
  if (!gl) return null
  const develop = createProgram(gl, DEVELOP)
  const blur = createProgram(gl, BLUR)
  if (!develop || !blur) return null
  // Matches what an ImageBitmap already holds, so transparent photos come out the same either way.
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  darkroom = {
    gl,
    develop,
    blur,
    photo: createTexture(gl),
    blurred: createTarget(gl),
    softer: createTarget(gl),
    halfway: createTarget(gl),
    loaded: null,
    shrunk: false,
  }
  return darkroom
}

/** Whether this browser can adjust photos at all. */
export const canBake = (): boolean => openDarkroom() !== null

let failures = 0
/** Goes up whenever a photo had to be drawn unadjusted. Export compares it, so as not to hide that. */
export const bakeFailures = (): number => failures

/** Fills `target` with the loaded photo, blurred. `sigma` is a fraction of its longest side. */
function blurInto(room: Darkroom, target: Target, size: Photo['image'], sigma: number) {
  const { gl, blur, halfway } = room
  const longest = Math.max(size.width, size.height)
  const edge = Math.min(longest, BLUR_EDGE, MAX_SIGMA / sigma)
  const width = Math.max(1, Math.round((size.width * edge) / longest))
  const height = Math.max(1, Math.round((size.height * edge) / longest))
  resize(gl, halfway, width, height)
  resize(gl, target, width, height)

  gl.bindTexture(gl.TEXTURE_2D, room.photo)
  if (edge < longest && !room.shrunk) {
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    room.shrunk = true
  }
  blur.start()
  gl.viewport(0, 0, width, height)
  gl.uniform2f(blur.uniform('target'), width, height)
  gl.uniform1f(blur.uniform('sigma'), sigma * edge)
  for (const [from, to, x, level] of [
    [room.photo, halfway, 1, Math.log2(longest / edge)],
    [halfway.texture, target, 0, 0],
  ] as const) {
    gl.bindTexture(gl.TEXTURE_2D, from)
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.framebuffer)
    gl.uniform2f(blur.uniform('direction'), x, 1 - x)
    gl.uniform1f(blur.uniform('level'), level)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
}

function load(room: Darkroom, image: Photo['image']) {
  if (room.loaded === image) return
  const { gl } = room
  gl.bindTexture(gl.TEXTURE_2D, room.photo)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
  room.loaded = image
  room.shrunk = false
}

function develop(
  image: Photo['image'],
  { adjustments, frame }: BakeSettings,
): HTMLCanvasElement | null {
  const room = openDarkroom()
  if (!room) return null
  const { gl } = room
  const { start, uniform } = room.develop
  const { width, height } = image
  gl.activeTexture(gl.TEXTURE0)
  load(room, image)
  const sigma = blurSigma(adjustments.blur)
  if (sigma > 0) blurInto(room, room.blurred, image, sigma)
  // Compared with what is drawn, which may be blurred already.
  if (adjustments.sharpen > 0) {
    blurInto(room, room.softer, image, Math.hypot(sigma, SHARPEN_SIGMA))
  }

  start()
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  ;[
    ['photo', room.photo] as const,
    ['blurred', room.blurred.texture] as const,
    ['softer', room.softer.texture] as const,
  ].forEach(([name, texture], unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.uniform1i(uniform(name), unit)
  })
  gl.activeTexture(gl.TEXTURE0)
  gl.uniform2f(uniform('size'), width, height)
  gl.uniform4f(uniform('frame'), frame.x, frame.y, frame.width, frame.height)
  gl.uniform1f(uniform('tilt'), (frame.angle * Math.PI) / 180)
  for (const [name, value] of Object.entries(adjustments)) {
    gl.uniform1f(uniform(name), value / 100)
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')!
  for (let y = 0; y < height; y += TILE) {
    for (let x = 0; x < width; x += TILE) {
      const w = Math.min(TILE, width - x)
      const h = Math.min(TILE, height - y)
      if (gl.canvas.width !== w) gl.canvas.width = w
      if (gl.canvas.height !== h) gl.canvas.height = h
      gl.viewport(0, 0, w, h)
      gl.uniform2i(uniform('origin'), x, y)
      gl.uniform1i(uniform('tileHeight'), h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      context.drawImage(gl.canvas, x, y)
    }
  }

  const failed = gl.getError() !== gl.NO_ERROR || gl.isContextLost()
  if (image instanceof HTMLCanvasElement) {
    // Only export passes canvases. They can be 60 MB, so do not keep a copy on the graphics card.
    gl.deleteTexture(room.photo)
    room.photo = createTexture(gl)
    room.loaded = null
    for (const target of [room.blurred, room.softer, room.halfway]) resize(gl, target, 1, 1)
  }
  if (!failed) return canvas
  canvas.width = canvas.height = 0
  darkroom = null
  return null
}

/**
 * Applies a photo's adjustments and returns a new canvas of the same size. Null if the browser cannot
 * do it. Tries twice, as phones drop WebGL when an app is left.
 */
export function bake(image: Photo['image'], settings: BakeSettings): HTMLCanvasElement | null {
  const canvas = develop(image, settings) ?? develop(image, settings)
  if (!canvas) failures += 1
  return canvas
}

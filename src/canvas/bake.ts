import type { Adjustments } from '@/core/types'
import type { Photo } from './photo'

/**
 * Applies a photo's adjustments and returns a new canvas of the same size.
 *
 * The editor bakes 1200 px proxies and export bakes originals, both through this one shader, so their
 * colours cannot differ. Anything added here that has a size (grain, blur, vignette) must be scaled by
 * the size of the photo, or the two will stop matching.
 */

/** Big photos are drawn in tiles, because some phones quietly shrink a large WebGL canvas. */
const TILE = 2048

const VERTEX = `#version 300 es
void main() {
  // One triangle that covers the whole tile.
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D photo;
/** Where this tile starts in the photo. */
uniform ivec2 origin;
uniform int tileHeight;
uniform float exposure;
uniform float contrast;
uniform float saturation;
out vec4 result;

vec3 expose(vec3 color) {
  // Light adds up in linear light, so 100 is two stops, as on a camera.
  float gain = exp2(exposure * 2.0);
  vec3 light = pow(color, vec3(2.2));
  // Brightening bends towards white instead of hitting it, so skies and skin keep their detail.
  light = gain > 1.0 ? light * gain / (1.0 + (gain - 1.0) * light) : light * gain;
  return pow(light, vec3(1.0 / 2.2));
}

vec3 stretch(vec3 color) {
  if (contrast <= 0.0) return 0.5 + (color - 0.5) * (1.0 + contrast * 0.5);
  // An S-curve: black and white stay where they are, and nothing is cut off.
  float power = exp2(contrast);
  vec3 low = 0.5 * pow(2.0 * color, vec3(power));
  vec3 high = 1.0 - 0.5 * pow(2.0 * (1.0 - color), vec3(power));
  return mix(low, high, step(0.5, color));
}

void main() {
  // WebGL counts rows from the bottom, photos from the top.
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 texel = texelFetch(photo, origin + ivec2(at.x, tileHeight - 1 - at.y), 0);
  vec3 color = texel.a > 0.0 ? min(texel.rgb / texel.a, 1.0) : vec3(0.0);
  color = stretch(expose(color));
  float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = clamp(mix(vec3(grey), color, 1.0 + saturation), 0.0, 1.0);
  result = vec4(color * texel.a, texel.a);
}`

interface Darkroom {
  gl: WebGL2RenderingContext
  uniform: (name: string) => WebGLUniformLocation | null
  /** The proxy already on the graphics card, so that moving a slider does not send it again. */
  loaded: Photo['image'] | null
}

/** Browsers allow only a few WebGL contexts, so every photo shares this one. */
let darkroom: Darkroom | null = null

function openDarkroom(): Darkroom | null {
  if (darkroom && !darkroom.gl.isContextLost()) return darkroom
  darkroom = null
  const gl = document.createElement('canvas').getContext('webgl2', { antialias: false })
  if (!gl) return null
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  // Matches what an ImageBitmap already holds, so transparent photos come out the same either way.
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  darkroom = { gl, uniform: (name) => gl.getUniformLocation(program, name), loaded: null }
  return darkroom
}

/** Whether this browser can adjust photos at all. */
export const canBake = (): boolean => openDarkroom() !== null

let failures = 0
/** Goes up whenever a photo had to be drawn unadjusted. Export compares it, so as not to hide that. */
export const bakeFailures = (): number => failures

function develop(image: Photo['image'], adjustments: Adjustments): HTMLCanvasElement | null {
  const room = openDarkroom()
  if (!room) return null
  const { gl, uniform } = room
  const { width, height } = image

  if (room.loaded !== image) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
    room.loaded = image
  }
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    room.loaded = null
  }
  if (!failed) return canvas
  canvas.width = canvas.height = 0
  darkroom = null
  return null
}

/** null if the browser cannot do it. Tries twice, as phones drop WebGL when an app is left. */
export function bake(image: Photo['image'], adjustments: Adjustments): HTMLCanvasElement | null {
  const canvas = develop(image, adjustments) ?? develop(image, adjustments)
  if (!canvas) failures += 1
  return canvas
}

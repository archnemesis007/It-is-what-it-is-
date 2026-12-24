/**
 * The programs that `bake` runs on the graphics card.
 *
 * Anything with a size (grain, blur, sharpen) is a fraction of the photo's longest side, never a number
 * of pixels: the editor bakes a small copy and export bakes the original, and both must look the same.
 */

export const VERTEX = `#version 300 es
void main() {
  // One triangle that covers the whole target.
  gl_Position = vec4(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0, 0.0, 1.0);
}`

/** Half of a Gaussian blur: run once along each axis. */
export const BLUR = `#version 300 es
precision highp float;
uniform sampler2D source;
/** Size of what is being drawn into. */
uniform vec2 target;
uniform vec2 direction;
/** In target pixels. */
uniform float sigma;
/** Which of the source's ready-made smaller copies to read. */
uniform float level;
out vec4 result;

void main() {
  vec2 at = gl_FragCoord.xy / target;
  vec4 sum = vec4(0.0);
  float total = 0.0;
  int reach = int(ceil(sigma * 3.0));
  for (int i = -reach; i <= reach; i++) {
    float weight = exp(-0.5 * float(i * i) / (sigma * sigma));
    sum += weight * textureLod(source, at + direction * float(i) / target, level);
    total += weight;
  }
  result = sum / total;
}`

/** Every other adjustment. Settings arrive divided by 100, so they run from -1 to 1. */
export const DEVELOP = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D photo;
/** The photo after the Blur slider. */
uniform sampler2D blurred;
/** Slightly softer than what is being drawn. What it lacks is the fine detail that Sharpen adds. */
uniform sampler2D softer;
uniform vec2 size;
/** Where this tile starts in the photo. */
uniform ivec2 origin;
uniform int tileHeight;
/** The part of the photo that shows: middle x and y, width, height, from 0 to 1. */
uniform vec4 frame;
/** How far the photo is turned inside its frame. */
uniform float tilt;

uniform float exposure;
uniform float brightness;
uniform float contrast;
uniform float highlights;
uniform float shadows;
uniform float saturation;
uniform float vibrance;
uniform float warmth;
uniform float tint;
uniform float fade;
uniform float grain;
uniform float vignette;
uniform float sharpen;
uniform float blur;
out vec4 result;

const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722);

vec3 balance(vec3 color) {
  vec3 gain = vec3(1.0 + 0.2 * warmth, 1.0, 1.0 - 0.2 * warmth);
  gain *= vec3(1.0 + 0.08 * tint, 1.0 - 0.1 * tint, 1.0 + 0.08 * tint);
  // Changes the colour of the light, not how much there is.
  return min(color * gain / dot(gain, LUMA), 1.0);
}

vec3 expose(vec3 color) {
  // Light adds up in linear light, so 100 is two stops, as on a camera.
  float gain = exp2(exposure * 2.0);
  vec3 light = pow(color, vec3(2.2));
  // Brightening bends towards white instead of hitting it, so skies and skin keep their detail.
  light = gain > 1.0 ? light * gain / (1.0 + (gain - 1.0) * light) : light * gain;
  return pow(light, vec3(1.0 / 2.2));
}

/** Lifts or deepens the darker tones only. Black and white stay put, and tones never swap order. */
float shade(float tone, float amount) {
  float rest = 1.0 - tone;
  return tone + tone * rest * rest * rest * (amount > 0.0 ? amount * 2.0 : amount);
}

vec3 recover(vec3 color) {
  float before = dot(color, LUMA);
  float after = 1.0 - shade(1.0 - shade(before, shadows), -highlights);
  return min(color * after / max(before, 0.0001), 1.0);
}

vec3 stretch(vec3 color) {
  if (contrast <= 0.0) return 0.5 + (color - 0.5) * (1.0 + contrast * 0.5);
  // An S-curve: black and white stay where they are, and nothing is cut off.
  float power = exp2(contrast);
  vec3 low = 0.5 * pow(2.0 * color, vec3(power));
  vec3 high = 1.0 - 0.5 * pow(2.0 * (1.0 - color), vec3(power));
  return mix(low, high, step(0.5, color));
}

vec3 enrich(vec3 color) {
  float strongest = max(color.r, max(color.g, color.b));
  float vivid = strongest - min(color.r, min(color.g, color.b));
  // Vibrance leaves colours alone that are strong already.
  float amount = (1.0 + saturation) * (1.0 + vibrance * (1.0 - vivid));
  return clamp(mix(vec3(dot(color, LUMA)), color, amount), 0.0, 1.0);
}

/** The same random number for the same cell on every device, from -1 to 1. */
float speck(ivec2 cell) {
  uint n = uint(cell.x) * 374761393u + uint(cell.y) * 668265263u;
  n = (n ^ (n >> 13)) * 1274126177u;
  n ^= n >> 16;
  return float(n & 0xffffu) / 32767.5 - 1.0;
}

/** Soft specks, 'cells' of them along the longest side. */
float specks(vec2 at, float cells) {
  float longest = max(size.x, size.y);
  vec2 place = at / longest * cells;
  ivec2 cell = ivec2(floor(place));
  vec2 part = smoothstep(0.0, 1.0, fract(place));
  float value = mix(
    mix(speck(cell), speck(cell + ivec2(1, 0)), part.x),
    mix(speck(cell + ivec2(0, 1)), speck(cell + ivec2(1, 1)), part.x),
    part.y
  );
  // In a small copy one pixel covers several specks, which would average out.
  return value * min(longest / cells, 1.0);
}

void main() {
  // WebGL counts rows from the bottom, photos from the top.
  ivec2 pixel = origin + ivec2(int(gl_FragCoord.x), tileHeight - 1 - int(gl_FragCoord.y));
  vec2 at = vec2(pixel) + 0.5;
  vec4 texel = blur > 0.0 ? texture(blurred, at / size) : texelFetch(photo, pixel, 0);
  if (sharpen > 0.0) {
    // Brightness only: sharpening the colours as well would leave coloured edges.
    float detail = dot(texel.rgb - texture(softer, at / size).rgb, LUMA);
    texel.rgb = clamp(texel.rgb + detail * sharpen * 1.6, 0.0, texel.a);
  }
  vec3 color = texel.a > 0.0 ? min(texel.rgb / texel.a, 1.0) : vec3(0.0);

  color = expose(balance(color));
  color = pow(color, vec3(exp2(-brightness)));
  color = enrich(stretch(recover(color)));
  color = color * (1.0 - 0.25 * fade) + 0.17 * fade;

  if (vignette > 0.0) {
    vec2 away = at - frame.xy * size;
    away = vec2(away.x * cos(tilt) - away.y * sin(tilt), away.x * sin(tilt) + away.y * cos(tilt));
    vec2 fromCentre = away / (frame.zw * size) * 2.0;
    color *= 1.0 - 0.8 * vignette * smoothstep(0.4, 1.4, length(fromCentre));
  }
  if (grain > 0.0) {
    float noise = specks(at, 600.0) + 0.7 * specks(at + size.x * 0.37, 1130.0);
    // Film shows its grain most in the middle tones.
    float middle = 1.0 - 0.6 * abs(2.0 * dot(color, LUMA) - 1.0);
    color = clamp(color + noise * middle * grain * 0.22, 0.0, 1.0);
  }
  result = vec4(color * texel.a, texel.a);
}`

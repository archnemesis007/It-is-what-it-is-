import type { GradientBackground } from './types'

export const MAX_STOPS = 6

export interface Stop {
  color: string
  /** 0 to 100, from the start of the gradient to its end. */
  at: number
}

/** The colours with their places, in order. Without places of their own they are spread evenly. */
export const stopsOf = ({ stops, at }: Pick<GradientBackground, 'stops' | 'at'>): Stop[] =>
  stops.map((color, i) => ({
    color,
    at: at?.[i] ?? (stops.length > 1 ? (i / (stops.length - 1)) * 100 : 0),
  }))

export const withStops = (gradient: GradientBackground, stops: Stop[]): GradientBackground => ({
  ...gradient,
  stops: stops.map(({ color }) => color),
  at: stops.map(({ at }) => at),
})

const channels = (color: string) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))

/** A colour between two, by default halfway. */
export function mix(a: string, b: string, part = 0.5): string {
  const other = channels(b)
  return `#${channels(a)
    .map((value, i) =>
      Math.round(value + (other[i]! - value) * part)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

/** Adds a colour halfway to the next one, so that at first the gradient hardly changes. */
export function addStop(
  gradient: GradientBackground,
  after: number,
): { gradient: GradientBackground; index: number } {
  const stops = stopsOf(gradient)
  if (stops.length >= MAX_STOPS) return { gradient, index: after }
  const from = Math.min(after, stops.length - 2)
  const [a, b] = [stops[from]!, stops[from + 1]!]
  const middle = { color: mix(a.color, b.color), at: Math.round((a.at + b.at) / 2) }
  return { gradient: withStops(gradient, stops.toSpliced(from + 1, 0, middle)), index: from + 1 }
}

/** A gradient needs two colours, so the last two stay. */
export const removeStop = (gradient: GradientBackground, index: number): GradientBackground =>
  gradient.stops.length <= 2 ? gradient : withStops(gradient, stopsOf(gradient).toSpliced(index, 1))

/** Changes one colour. It cannot be moved past the ones on either side. */
export function setStop(
  gradient: GradientBackground,
  index: number,
  change: Partial<Stop>,
): GradientBackground {
  const stops = stopsOf(gradient)
  const next = { ...stops[index]!, ...change }
  const low = stops[index - 1]?.at ?? 0
  const high = stops[index + 1]?.at ?? 100
  next.at = Math.min(Math.max(next.at, low), high)
  return withStops(gradient, stops.with(index, next))
}

/** The part of a straight gradient that one slide shows, so that slides still join up. */
export function gradientSlice(
  gradient: GradientBackground,
  index: number,
  count: number,
  size: { width: number; height: number },
): GradientBackground {
  if (gradient.radial || count === 1) return gradient
  const angle = (gradient.angle * Math.PI) / 180
  const [cos, down] = [Math.cos(angle), Math.abs(size.height * Math.sin(angle))]
  const whole = Math.abs(size.width * count * cos) + down
  const middle = 50 + (((index + 0.5 - count / 2) * size.width * cos) / whole) * 100
  const reach = ((Math.abs(size.width * cos) + down) / whole) * 50
  // Places outside 0 to 100 cannot be drawn, so work out the colour at each end.
  const [from, to] = [middle - reach, middle + reach]
  const stops = stopsOf(gradient)
  const inside = stops.filter(({ at }) => at > from && at < to)
  return withStops(
    gradient,
    [
      { color: colorAt(stops, from), at: from },
      ...inside,
      { color: colorAt(stops, to), at: to },
    ].map(({ color, at }) => ({ color, at: ((at - from) / (to - from)) * 100 })),
  )
}

function colorAt(stops: Stop[], at: number): string {
  const next = stops.findIndex((stop) => stop.at >= at)
  if (next === -1) return stops.at(-1)!.color
  if (next === 0) return stops[0]!.color
  const [a, b] = [stops[next - 1]!, stops[next]!]
  return mix(a.color, b.color, (at - a.at) / (b.at - a.at))
}

export function cssGradient(gradient: GradientBackground): string {
  const stops = stopsOf(gradient)
    .map(({ color, at }) => `${color} ${at}%`)
    .join(', ')
  return gradient.radial
    ? `radial-gradient(circle farthest-corner, ${stops})`
    : `linear-gradient(${gradient.angle + 90}deg, ${stops})`
}

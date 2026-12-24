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

/** The colour halfway between two. */
export function mix(a: string, b: string): string {
  const other = channels(b)
  return `#${channels(a)
    .map((value, i) =>
      Math.round((value + other[i]!) / 2)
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

export function cssGradient(gradient: GradientBackground): string {
  const stops = stopsOf(gradient)
    .map(({ color, at }) => `${color} ${at}%`)
    .join(', ')
  return gradient.radial
    ? `radial-gradient(circle farthest-corner, ${stops})`
    : `linear-gradient(${gradient.angle + 90}deg, ${stops})`
}

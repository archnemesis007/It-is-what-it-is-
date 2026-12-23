type Rgb = [number, number, number]

const toHex = (rgb: Rgb): string =>
  '#' + rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')

/** Dominant colours by median cut, most common first. `pixels` is RGBA, as in ImageData.data. */
export function extractPalette(pixels: ArrayLike<number>, count = 6): string[] {
  const colors: Rgb[] = []
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! > 200) colors.push([pixels[i]!, pixels[i + 1]!, pixels[i + 2]!])
  }
  if (colors.length === 0) return []

  const spread = (bucket: Rgb[], channel: 0 | 1 | 2) => {
    let min = 255
    let max = 0
    for (const color of bucket) {
      min = Math.min(min, color[channel])
      max = Math.max(max, color[channel])
    }
    return max - min
  }

  let buckets: Rgb[][] = [colors]
  while (buckets.length < count) {
    let widest = { index: -1, channel: 0 as 0 | 1 | 2, spread: 0 }
    buckets.forEach((bucket, index) => {
      for (const channel of [0, 1, 2] as const) {
        const value = spread(bucket, channel)
        if (bucket.length > 1 && value > widest.spread) widest = { index, channel, spread: value }
      }
    })
    if (widest.index < 0) break
    const bucket = buckets[widest.index]!.toSorted((a, b) => a[widest.channel] - b[widest.channel])
    const middle = Math.floor(bucket.length / 2)
    buckets = buckets.toSpliced(widest.index, 1, bucket.slice(0, middle), bucket.slice(middle))
  }

  const averages = buckets
    .toSorted((a, b) => b.length - a.length)
    .map((bucket) => {
      const sum = bucket.reduce<Rgb>(
        (total, color) => [total[0] + color[0], total[1] + color[1], total[2] + color[2]],
        [0, 0, 0],
      )
      return toHex(sum.map((channel) => channel / bucket.length) as Rgb)
    })
  return [...new Set(averages)]
}

/** Whether dark text or white text reads better on top of this #rrggbb colour. */
export function isLight(color: string): boolean {
  const [red, green, blue] = [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16))
  return red! * 0.299 + green! * 0.587 + blue! * 0.114 > 150
}

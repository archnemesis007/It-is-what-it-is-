import { Capacitor, registerPlugin } from '@capacitor/core'
import { toBase64 } from './base64'

/** Whether this is the Android app, not a web page. */
export const isApp = Capacitor.isNativePlatform()

/** The other half is android/app/src/main/java/app/seamless/carouselstudio/SlidesPlugin.java. */
interface SlidesPlugin {
  save(picture: Picture): Promise<{ uri: string }>
  remove(saved: { uri: string }): Promise<void>
  stage(picture: Picture & { first: boolean }): Promise<{ file: string }>
  share(pictures: { files: string[]; type: string }): Promise<void>
}

interface Picture {
  name: string
  type: string
  /** Base64. */
  data: string
}

const Slides = registerPlugin<SlidesPlugin>('Slides')

/**
 * Saves all the slides to the gallery, or none. The last goes in first: galleries and Instagram put the
 * newest picture first, so slide 1 then comes before slide 2.
 */
export async function saveToGallery(files: File[], prefix: string): Promise<void> {
  const saved: { uri: string }[] = []
  try {
    for (const file of files.toReversed()) {
      const name = file.name.replace(/^[^-]*/, prefix)
      saved.push(await Slides.save({ name, type: file.type, data: await toBase64(file) }))
    }
  } catch (error) {
    await Promise.allSettled(saved.map((picture) => Slides.remove(picture)))
    throw error
  }
}

/** Opens Android's share sheet. */
export async function shareSlides(files: File[]): Promise<void> {
  const names: string[] = []
  for (const [i, file] of files.entries()) {
    const picture = { name: file.name, type: file.type, data: await toBase64(file) }
    names.push((await Slides.stage({ ...picture, first: i === 0 })).file)
  }
  await Slides.share({ files: names, type: files[0]!.type })
}

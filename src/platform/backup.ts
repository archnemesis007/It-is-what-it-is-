import { registerPlugin } from '@capacitor/core'
import { toBase64 } from './base64'

/** The other half is android/app/src/main/java/app/seamless/carouselstudio/BackupPlugin.java. */
interface BackupPlugin {
  open(file: { name: string }): Promise<void>
  write(piece: { data: string }): Promise<void>
  close(): Promise<{ uri: string }>
  cancel(): Promise<void>
  share(saved: { uri: string }): Promise<void>
}

const Backup = registerPlugin<BackupPlugin>('Backup')

const PIECE = 3 * 2 ** 20

/** Saves the file to Android's Downloads folder, which stays when the app is removed. Returns its address. */
export async function saveToDownloads(
  file: Blob,
  name: string,
  onProgress: (part: number) => void,
  signal: AbortSignal,
): Promise<string> {
  await Backup.open({ name })
  try {
    for (let at = 0; at < file.size; at += PIECE) {
      signal.throwIfAborted()
      await Backup.write({ data: await toBase64(file.slice(at, at + PIECE)) })
      onProgress(Math.min((at + PIECE) / file.size, 1))
    }
    return (await Backup.close()).uri
  } catch (error) {
    await Backup.cancel().catch(() => undefined)
    throw error
  }
}

/** Opens Android's share sheet, to put a copy somewhere other than the phone. */
export const shareBackup = (uri: string): Promise<void> => Backup.share({ uri })

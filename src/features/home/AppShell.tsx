import { Download } from 'lucide-react'
import { useState } from 'react'
import { APP_NAME } from '@/config/app'
import { installUpdate, promptInstall, useAppShell } from '@/state/appShell'
import { Button } from '@/ui/Button'
import { Dialog } from '@/ui/Dialog'

/** Lives on the home screen only, where every draft is already saved and a restart is harmless. */
export function UpdateNotice() {
  const waiting = useAppShell((state) => state.waiting)
  return (
    <div role="status">
      {waiting && (
        <div className="mb-6 flex items-center justify-between gap-4 rounded-lg bg-wash px-4 py-3">
          <p className="text-sm">A new version is ready. Your drafts stay as they are.</p>
          <Button onClick={installUpdate}>Update</Button>
        </div>
      )}
    </div>
  )
}

const isInstalled = () => matchMedia('(display-mode: standalone)').matches

// iPads present themselves as Macs, but no Mac has a touch screen.
const isAppleMobile = () =>
  /iPhone|iPad/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)

export function InstallButton() {
  const canPrompt = useAppShell((state) => state.installPrompt !== null)
  const [explaining, setExplaining] = useState(false)
  // Apple offers no install prompt, so the steps have to be explained.
  const byHand = isAppleMobile()
  if (isInstalled() || (!canPrompt && !byHand)) return null

  return (
    <>
      <Button onClick={() => (canPrompt ? void promptInstall() : setExplaining(true))}>
        <Download size={18} aria-hidden /> Install
      </Button>
      {explaining && (
        <Dialog title={`Install ${APP_NAME}`} onClose={() => setExplaining(false)}>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>Tap your browser’s Share button.</li>
            <li>Choose “Add to Home Screen”.</li>
            <li>Tap “Add”, then open the app from its new icon.</li>
          </ol>
          <p className="mt-4 text-sm text-muted">
            Install before you start designing. Drafts made in the browser may not appear in the
            installed app.
          </p>
        </Dialog>
      )}
    </>
  )
}

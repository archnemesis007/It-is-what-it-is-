import { create } from 'zustand'
import { isApp } from '@/platform/slides'

/** Chrome's install prompt. Not in TypeScript's DOM types because Safari and Firefox lack it. */
interface InstallPrompt extends Event {
  prompt(): Promise<unknown>
}

interface AppShell {
  /** A newer version has been downloaded and is waiting to start. */
  waiting: ServiceWorker | null
  installPrompt: InstallPrompt | null
}

export const useAppShell = create<AppShell>(() => ({ waiting: null, installPrompt: null }))

/** Starts offline support and update checks. Call once, before rendering. */
export function startAppShell() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    useAppShell.setState({ installPrompt: event as InstallPrompt })
  })
  window.addEventListener('appinstalled', () => useAppShell.setState({ installPrompt: null }))

  // In development a saved copy would hide the change you just made. The Android app has its files inside
  // it, and a saved copy would go on showing the old version after an update.
  if (import.meta.env.PROD && !isApp && 'serviceWorker' in navigator) {
    // Without offline support the app still works, so a failure here needs no message.
    void watchForUpdates().catch(() => {})
  }
}

async function watchForUpdates() {
  const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
  const check = () => {
    // On the very first visit there is no older version to replace, so nothing to announce.
    if (navigator.serviceWorker.controller) useAppShell.setState({ waiting: registration.waiting })
  }
  check()
  registration.addEventListener('updatefound', () => {
    registration.installing?.addEventListener('statechange', check)
  })
  // A phone app can stay open for days, so also look whenever someone comes back to it.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void registration.update().catch(() => {})
  })
}

/** Switches to the waiting version and restarts. Only offer it where nothing is unsaved. */
export function installUpdate() {
  const { waiting } = useAppShell.getState()
  if (!waiting) return
  navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
    once: true,
  })
  waiting.postMessage('update')
}

export async function promptInstall() {
  const { installPrompt } = useAppShell.getState()
  // The browser allows each prompt to be shown once.
  useAppShell.setState({ installPrompt: null })
  await installPrompt?.prompt()
}

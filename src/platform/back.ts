import { useEffect, useRef } from 'react'

const handlers: (() => void)[] = []

// MainActivity.java sends this when the phone's Back button is pressed or swiped. If nothing cancels it,
// the app goes to the background, as Android apps do from their first screen.
window.addEventListener('nativeback', (event) => {
  const handler = handlers.at(-1)
  if (!handler) return
  event.preventDefault()
  handler()
})

/** What the phone's Back button does while this is on screen. The one opened last goes first. */
export function useBackButton(handler: () => void) {
  const latest = useRef(handler)
  useEffect(() => {
    latest.current = handler
  })
  useEffect(() => {
    const entry = () => latest.current()
    handlers.push(entry)
    return () => {
      handlers.splice(handlers.indexOf(entry), 1)
    }
  }, [])
}

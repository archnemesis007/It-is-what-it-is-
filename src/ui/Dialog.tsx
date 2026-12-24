import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useBackButton } from '@/platform/back'
import { IconButton } from './Button'

interface DialogProps {
  title: string
  onClose: () => void
  children: ReactNode
  className?: string
}

/** Native modal dialog: focus trapping, Escape and inert background come from the browser. */
export function Dialog({ title, onClose, children, className = 'max-w-md' }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useBackButton(onClose)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        // Leaving a file chooser inside the dialog also ends up here.
        if (event.target !== ref.current) return
        event.preventDefault()
        onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className={`m-auto max-h-[92dvh] w-[calc(100%-2rem)] overflow-auto rounded-xl bg-panel text-ink shadow-2xl ${className}`}
    >
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <IconButton icon={X} label="Close" onClick={onClose} className="-mr-2" />
        </div>
        {children}
      </div>
    </dialog>
  )
}

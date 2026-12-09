import { motion, useIsPresent, useReducedMotion } from 'motion/react'
import { slideIn } from '../../lib/motion'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function RecordDrawer({ title, description, onClose, children }: {
  title: string
  description: string
  onClose: () => void
  children: ReactNode
}) {
  const reduced = useReducedMotion()
  const present = useIsPresent()
  const sheet = window.matchMedia('(max-width: 800px)').matches
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = ref.current
    const trigger = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus()
    }
  }, [])

  return <motion.dialog ref={ref} data-exiting={!present} inert={!present}
    variants={slideIn(sheet, Boolean(reduced))} initial={reduced ? false : 'hidden'} animate="shown" exit="away" className="record-drawer" aria-labelledby={titleId} aria-describedby={descriptionId}
    onCancel={(event) => { event.preventDefault(); if (present) onClose() }}>
    <header className="record-drawer-header">
      <div><h2 id={titleId}>{title}</h2><p id={descriptionId}>{description}</p></div>
      <button type="button" aria-label="Close drawer" onClick={onClose}><X size={19} aria-hidden /></button>
    </header>
    {children}
  </motion.dialog>
}

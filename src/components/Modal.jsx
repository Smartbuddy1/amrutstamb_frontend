import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

export default function Modal({ isOpen, onClose, title, children, className = '' }) {
  const ref = useRef(null)
  const titleId = useId()
  useEffect(() => {
    if (!isOpen) return
    const previous = document.activeElement
    const dialog = ref.current
    dialog.showModal()
    return () => {
      if (dialog.open) dialog.close()
      previous?.focus()
    }
  }, [isOpen])
  if (!isOpen) return null
  return createPortal(<dialog ref={ref} className={`modal-content glass-modal demo-dialog ${className}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onClose?.() }}
    onClick={event => { if (event.target === event.currentTarget) onClose?.() }}>
    <div className="modal-header"><h3 id={titleId}>{title}</h3>
      <button type="button" disabled={!onClose} onClick={onClose} className="modal-close-btn" aria-label="Close"><X size={20} /></button></div>
    <div className="modal-body">{children}</div>
  </dialog>, document.body)
}


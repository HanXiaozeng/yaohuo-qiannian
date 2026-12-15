import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  onClose?: () => void
  className?: string
  closing?: boolean
}

export default function Modal({ children, onClose, className = '', closing = false }: Props) {
  return (
    <div className={`modal-layer ${closing ? 'is-closing' : ''}`}>
      <div className="modal-scrim" onClick={onClose} />
      <div className={`modal-card ${className}`}>{children}</div>
    </div>
  )
}

import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  onClose?: () => void
  className?: string
}

export default function Modal({ children, onClose, className = '' }: Props) {
  return (
    <div className="modal-layer">
      <div className="modal-scrim" onClick={onClose} />
      <div className={`modal-card ${className}`}>{children}</div>
    </div>
  )
}

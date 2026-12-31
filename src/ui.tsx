import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { LoaderCircle, X, type LucideIcon, Info, AlertCircle } from 'lucide-react'
import { condition, title, type Level } from './lib/domain'

export function Logo() {
  return (
    <Link className="brand" to="/" aria-label="HydroVision home">
      <img src="/hydrovision.png?v=2" alt="HydroVision" width="1400" height="432" />
    </Link>
  )
}
export function Loading({ full = false, text = 'Loading…' }: { full?: boolean; text?: string }) {
  return (
    <div className={'loading ' + (full ? 'full' : '')} role="status">
      <LoaderCircle className="spin" />
      {text}
    </div>
  )
}
export function Dialog({
  name,
  close,
  children,
  wide = false,
}: {
  name: string
  close: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      aria-label={name}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="dialog-box">
        <div className="dialog-heading">
          <h2>{name}</h2>
          <button type="button" className="icon-btn" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function RiskBadge({ level }: { level: Level }) {
  return (
    <span className={'badge ' + level}>
      <i />
      {title(level)}
    </span>
  )
}
export function Status({ days, target }: { days: number; target: number }) {
  const status = condition(days, target)
  return (
    <span className={'badge ' + status.toLowerCase()}>
      <i />
      {status}
    </span>
  )
}
export function Stat({
  name,
  value,
  icon: Icon,
  tone = 'blue',
  children,
}: {
  name: string
  value: ReactNode
  icon: LucideIcon
  tone?: string
  children?: ReactNode
}) {
  return (
    <div className="card stat">
      <div>
        <span>{name}</span>
        <span className={'tile ' + tone}>
          <Icon size={19} />
        </span>
      </div>
      <strong>{value}</strong>
      {children && <small>{children}</small>}
    </div>
  )
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="notice">
      <Info size={16} />
      <div>{children}</div>
    </div>
  )
}
export function ErrorLine({ text }: { text: string }) {
  return text ? (
    <div role="alert" className="error-line">
      <AlertCircle size={16} />
      {text}
    </div>
  ) : null
}
export function Progress({ ratio, green = false }: { ratio: number; green?: boolean }) {
  return (
    <div className={'progress ' + (green ? 'green-bar' : '')}>
      <i style={{ width: Math.min(100, Math.max(0, ratio * 100)) + '%' }} />
    </div>
  )
}
export function Field({
  label,
  hint,
  children,
  className = '',
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={'field ' + className}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

import type { ReactNode } from 'react'

export function Segmented<T extends string | number>(props: {
  value: T
  options: { value: T; label: string; disabled?: boolean; title?: string }[]
  onChange: (v: T) => void
  disabled?: boolean
  ariaLabel: string
}): ReactNode {
  return (
    <div className="segmented" role="radiogroup" aria-label={props.ariaLabel}>
      {props.options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={props.value === o.value}
          className={props.value === o.value ? 'active' : ''}
          disabled={props.disabled || o.disabled}
          title={o.title}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle(props: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  disabled?: boolean
}): ReactNode {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      aria-label={props.label}
      className={`toggle ${props.checked ? 'on' : ''}`}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.checked)}
    >
      <span className="knob" />
    </button>
  )
}

/** Segmented LED-style level meter. */
export function LevelMeter({ level, segments = 24 }: { level: number; segments?: number }): ReactNode {
  const lit = Math.round(level * segments)
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
      {Array.from({ length: segments }, (_, i) => {
        const zone = i >= segments * 0.85 ? 'hot' : i >= segments * 0.65 ? 'warm' : 'ok'
        return <span key={i} className={`seg ${zone} ${i < lit ? 'lit' : ''}`} />
      })}
    </div>
  )
}

export function Card(props: { title: string; icon?: ReactNode; action?: ReactNode; children: ReactNode }): ReactNode {
  return (
    <section className="card">
      <header className="card-head">
        <h3>
          {props.icon}
          {props.title}
        </h3>
        {props.action}
      </header>
      {props.children}
    </section>
  )
}

export function Field(props: { label: string; hint?: string; children: ReactNode }): ReactNode {
  return (
    <div className="field">
      <div className="field-label">
        <span>{props.label}</span>
        {props.hint && <small>{props.hint}</small>}
      </div>
      {props.children}
    </div>
  )
}

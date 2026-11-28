import type { ReactNode } from 'react'

interface Action {
  label: string
  onClick: () => void
}

interface Props {
  tone: 'blue' | 'red' | 'gold'
  title: string
  subtitle?: string
  badge?: string
  stats: { label: string; value: ReactNode }[]
  primary: Action
  secondary: Action
}

export function ResultModal({ tone, title, subtitle, badge, stats, primary, secondary }: Props) {
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className={`modal__card modal__card--${tone}`}>
        {badge && <div className="modal__badge">{badge}</div>}
        <h2 className="modal__title">{title}</h2>
        {subtitle && <p className="modal__subtitle">{subtitle}</p>}
        <dl className="modal__stats">
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
        <div className="modal__actions">
          <button type="button" className="btn btn--primary" onClick={primary.onClick}>
            {primary.label}
          </button>
          <button type="button" className="btn btn--ghost" onClick={secondary.onClick}>
            {secondary.label}
          </button>
        </div>
      </div>
    </div>
  )
}

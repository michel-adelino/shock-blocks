import { ATTACK_HINT, ATTACK_LABEL, attackForCombo } from '../game/battle'
import { COMBO_WINDOW } from '../game/scoring'
import type { ComboState } from '../game/scoring'
import type { Side } from '../game/types'

interface Props {
  side: Side
  combo: ComboState
  /** Show which battle effect the next combo step will fire. */
  hint?: boolean
}

export function ComboMeter({ side, combo, hint = false }: Props) {
  const active = combo.combo > 0
  const movesLeft = COMBO_WINDOW - combo.dry
  const next = attackForCombo(combo.combo + 1)
  return (
    <div className={`combo combo--${side}${active ? ' is-active' : ''}${combo.combo >= 3 ? ' is-hot' : ''}`}>
      <div className="combo__row">
        <span className="combo__label">COMBO</span>
        <span key={combo.combo} className="combo__value">
          x{combo.combo}
        </span>
      </div>
      <div className="combo__fuse" title="Moves left before the combo breaks">
        {Array.from({ length: COMBO_WINDOW }, (_, i) => (
          <i key={i} className={active && i < movesLeft ? 'on' : ''} />
        ))}
      </div>
      {hint && (
        <div className="combo__hint" title={next ? ATTACK_HINT[next] : undefined}>
          {next ? (
            <>
              next ⚡ <b>{ATTACK_LABEL[next]}</b>
            </>
          ) : (
            'clear a line to charge'
          )}
        </div>
      )}
    </div>
  )
}

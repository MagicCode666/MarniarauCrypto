import type { BacktestResult } from '../lib/backtest'
import { toPointsOnScale } from '../lib/chart'
import { formatEur } from '../lib/format'

const W = 640
const H = 260
const PAD = 12

function dayLabel(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  })
}

const asLine = (pts: { x: number; y: number }[]) =>
  pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

/**
 * Valeur du portefeuille au fil du temps : stratégie (trait plein) et « acheter et garder »
 * (pointillés). Les achats (▲) et ventes (▼) sont repérés sur la courbe de la stratégie ; les deux
 * courbes se distinguent par le style de trait, pas par la couleur seule.
 */
export function BacktestChart({ result }: { result: BacktestResult }) {
  const { curve, trades } = result
  const strategy = curve.map((c) => c.strategyEur)
  const hold = curve.map((c) => c.holdEur)
  const all = [...strategy, ...hold]
  const min = Math.min(...all)
  const max = Math.max(...all)
  const sPts = toPointsOnScale(strategy, min, max, W, H, PAD)
  const hPts = toPointsOnScale(hold, min, max, W, H, PAD)
  const indexByDay = new Map(curve.map((c, i) => [c.day, i]))

  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Valeur du portefeuille sur ${curve.length} jours : la stratégie passe de ${formatEur(strategy[0])} à ${formatEur(result.finalValueEur)}, en gardant la crypto de ${formatEur(hold[0])} à ${formatEur(result.holdFinalValueEur)}. ${trades.length} opérations.`}
      >
        <polyline
          points={asLine(hPts)}
          fill="none"
          stroke="var(--color-muted)"
          strokeWidth="2"
          strokeDasharray="6 4"
          strokeLinejoin="round"
        />
        <polyline
          points={asLine(sPts)}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {trades.map((t) => {
          const i = indexByDay.get(t.day)
          if (i === undefined) return null
          const { x, y } = sPts[i]
          return t.type === 'buy' ? (
            <polygon
              key={`${t.day}-buy`}
              points={`${x},${y - 9} ${x - 6},${y + 1} ${x + 6},${y + 1}`}
              fill="var(--color-up)"
              stroke="var(--color-bg)"
            />
          ) : (
            <polygon
              key={`${t.day}-sell`}
              points={`${x},${y + 9} ${x - 6},${y - 1} ${x + 6},${y - 1}`}
              fill="var(--color-down)"
              stroke="var(--color-bg)"
            />
          )
        })}
      </svg>
      <figcaption className="flex flex-col gap-1 text-xs text-muted">
        <span className="flex flex-wrap gap-x-4">
          <span>━ Stratégie</span>
          <span>╌ Acheter et garder</span>
          <span>▲ Achat</span>
          <span>▼ Vente</span>
        </span>
        <span className="flex flex-wrap justify-between gap-x-4">
          <span>{dayLabel(curve[0].day)}</span>
          <span>
            Plus bas {formatEur(min)} · Plus haut {formatEur(max)}
          </span>
          <span>{dayLabel(curve[curve.length - 1].day)}</span>
        </span>
      </figcaption>
    </figure>
  )
}

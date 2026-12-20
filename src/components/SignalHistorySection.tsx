import { useMemo } from 'react'
import { useHistory } from '../hooks/useHistory'
import { toPoints } from '../lib/chart'
import { formatEur } from '../lib/format'
import type { SignalLevel } from '../lib/indicators'
import type { HistoryPoint } from '../lib/market'
import {
  FEW_CASES,
  HORIZONS,
  signalHistory,
  type LevelStats,
  type SignalHistory,
} from '../lib/signalHistory'
import { SIGNAL_LABELS } from '../lib/signalTexts'
import { Change } from './Change'

/** Jours d'historique analysés : le maximum offert par la formule gratuite de CoinGecko. */
export const SIGNAL_HISTORY_DAYS = 365

const LEVELS: SignalLevel[] = ['strong_buy', 'buy', 'neutral', 'sell', 'strong_sell']

/** Libellés courts du tableau (le libellé complet est en info-bulle) ; le symbole reste collé au mot. */
const SHORT: Record<SignalLevel, string> = {
  strong_buy: '▲▲\u00a0Fort haussier',
  buy: '▲\u00a0Haussier',
  neutral: '─\u00a0Neutre',
  sell: '▼\u00a0Baissier',
  strong_sell: '▼▼\u00a0Fort baissier',
}

const CELL = 'px-1.5 py-2 sm:px-3'

const W = 560
const H = 180
const PAD = 10

function pct(v: number): string {
  return `${Math.round(v).toLocaleString('fr-FR')} %`
}

function Row({
  label,
  title,
  stats,
  current,
}: {
  label: string
  title?: string
  stats: LevelStats
  current?: boolean
}) {
  return (
    <tr className={`border-t border-line ${current ? 'bg-accent/10 font-semibold' : ''}`}>
      <th scope="row" className={`${CELL} text-left font-medium`} title={title}>
        {label}
        {current && <span className="block text-xs font-normal text-accent">actuel</span>}
      </th>
      <td className={`${CELL} text-right tabular-nums`}>{stats.days}</td>
      {HORIZONS.map((h) => {
        const s = stats.horizons[h]
        return (
          <td key={h} className={`${CELL} text-right tabular-nums`}>
            {s.count === 0 || s.meanPct === null || s.upPct === null ? (
              <span className="text-muted">—</span>
            ) : (
              <>
                <Change pct={s.meanPct} />
                <div className="text-xs font-normal text-muted">
                  {pct(s.upPct)} en hausse
                  {s.count < FEW_CASES && (
                    <span title="Trop peu de cas pour conclure"> · peu de cas</span>
                  )}
                </div>
              </>
            )}
          </td>
        )
      })}
    </tr>
  )
}

function dayLabel(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  })
}

/** Prix sur l'historique, avec ▲ aux entrées en zone haussière et ▼ aux entrées en zone baissière. */
function SignalChart({ points, history }: { points: HistoryPoint[]; history: SignalHistory }) {
  const pts = toPoints(
    points.map((p) => p.close),
    W,
    H,
    PAD,
  )
  const ups = history.changes.filter((c) => c.direction === 'up').length
  const downs = history.changes.length - ups
  return (
    <figure className="flex flex-col gap-1">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Prix sur ${points.length} jours, avec ${ups} passages en signal haussier et ${downs} passages en signal baissier`}
      >
        <polyline
          points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
          fill="none"
          stroke="var(--color-muted)"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {history.changes.map(({ index, direction }) => {
          const { x, y } = pts[index]
          return direction === 'up' ? (
            <polygon
              key={index}
              points={`${x},${y + 2} ${x - 5},${y + 11} ${x + 5},${y + 11}`}
              fill="var(--color-up)"
            />
          ) : (
            <polygon
              key={index}
              points={`${x},${y - 2} ${x - 5},${y - 11} ${x + 5},${y - 11}`}
              fill="var(--color-down)"
            />
          )
        })}
      </svg>
      <figcaption className="flex flex-col gap-1 text-xs text-muted">
        <span className="flex flex-wrap gap-x-4">
          <span>▲ passage en signal haussier</span>
          <span>▼ passage en signal baissier</span>
        </span>
        <span className="flex flex-wrap justify-between gap-x-4">
          <span>{dayLabel(points[0].day)}</span>
          <span>{formatEur(points[points.length - 1].close)}</span>
          <span>{dayLabel(points[points.length - 1].day)}</span>
        </span>
      </figcaption>
    </figure>
  )
}

/** « Ce signal par le passé » : ce qu'a fait le prix après chaque niveau de signal. */
export function SignalHistorySection({
  coinId,
  current,
}: {
  coinId: string
  current: SignalLevel
}) {
  const state = useHistory(coinId, SIGNAL_HISTORY_DAYS)
  const points = useMemo(() => (state.status === 'ready' ? state.points : []), [state])
  const history = useMemo(() => signalHistory(points), [points])

  return (
    <section aria-label="Ce signal par le passé" className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">Ce signal par le passé</h3>
      {state.status === 'loading' && (
        <p className="text-sm text-muted">Chargement de l’historique…</p>
      )}
      {state.status === 'error' && (
        <p role="alert" className="text-sm text-down">
          Historique indisponible pour le moment.
        </p>
      )}
      {state.status === 'ready' && history.all.days === 0 && (
        <p className="text-sm text-muted">Pas encore assez d’historique pour juger ce signal.</p>
      )}
      {state.status === 'ready' && history.all.days > 0 && (
        <>
          <p className="text-sm text-muted">
            Pour chaque niveau : le nombre de jours où il était affiché, puis la variation moyenne
            du prix 7 et 30 jours plus tard. Un signal utile fait mieux que la ligne de référence «
            Tous les jours ».
          </p>
          <div className="relative overflow-x-auto rounded-lg border border-line">
            <table className="w-full border-collapse text-xs sm:text-sm">
              <thead className="bg-surface">
                <tr className="text-xs uppercase text-muted">
                  <th scope="col" className={`${CELL} text-left font-medium`}>
                    Niveau
                  </th>
                  <th scope="col" className={`${CELL} text-right font-medium`}>
                    Jours
                  </th>
                  {HORIZONS.map((h) => (
                    <th key={h} scope="col" className={`${CELL} text-right font-medium`}>
                      À {h} jours
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((l) => (
                  <Row
                    key={l}
                    label={SHORT[l]}
                    title={SIGNAL_LABELS[l]}
                    stats={history.byLevel[l]}
                    current={l === current}
                  />
                ))}
                <Row
                  label="Tous les jours"
                  title="Référence : tous les jours, quel que soit le signal"
                  stats={history.all}
                />
              </tbody>
            </table>
          </div>
          <SignalChart points={points} history={history} />
          <p className="text-xs text-muted">
            Calculé sur {points.length} jours de clôtures, avec la variation depuis la veille à la
            place de la variation sur 24 h. Des jours qui se suivent ne sont pas des essais
            indépendants, et un an d’historique reste court : ces chiffres décrivent le passé, ils
            ne prédisent rien.
          </p>
        </>
      )}
    </section>
  )
}

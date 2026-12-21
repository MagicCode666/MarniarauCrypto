// « Ce signal par le passé » : ce qu'a fait le prix après chaque niveau de signal, sur l'historique
// disponible. Calcul pur, testé dans signalHistory.test.ts.

import { levelOf, scoreSeries, type SignalLevel } from './indicators'
import type { HistoryPoint } from './market'
import { trendSeries, type TrendPosition } from './trend'

/** Horizons mesurés, en jours après le signal. */
export const HORIZONS = [7, 30] as const
export type Horizon = (typeof HORIZONS)[number]

/** Sous ce nombre de jours, un résultat est affiché mais signalé comme peu fiable. */
export const FEW_CASES = 10

export type HorizonStats = {
  /** Jours pour lesquels le prix `h` jours plus tard est connu. */
  count: number
  /** Variation moyenne du prix, en %. Null si count = 0. */
  meanPct: number | null
  /** Part des cas où le prix était plus haut, en %. Null si count = 0. */
  upPct: number | null
}

export type LevelStats = {
  /** Jours où ce niveau était affiché (horizon connu ou non). */
  days: number
  horizons: Record<Horizon, HorizonStats>
}

export type SignalHistory = {
  /** Niveau de chaque jour (null tant que les indicateurs manquent), aligné sur les points. */
  levels: (SignalLevel | null)[]
  byLevel: Record<SignalLevel, LevelStats>
  /** Référence : tous les jours qui ont un niveau, quel qu'il soit. */
  all: LevelStats
  /** Jours où le signal entre en zone haussière (▲) ou baissière (▼). */
  changes: { index: number; direction: 'up' | 'down' }[]
  /** Position de chaque jour par rapport à sa moyenne 200 jours (null tant qu'elle manque). */
  trends: (TrendPosition | null)[]
  /** Jours avec un niveau, par tendance de fond (quel que soit le filtre demandé). */
  regimeDays: Record<Exclude<Regime, 'all'>, number>
}

/** Filtre des statistiques : tous les jours, ou seulement ceux d'une tendance de fond. */
export type Regime = 'all' | 'above' | 'below'

const LEVELS: SignalLevel[] = ['strong_buy', 'buy', 'neutral', 'sell', 'strong_sell']

function stats(indices: number[], closes: number[]): LevelStats {
  const horizons = {} as Record<Horizon, HorizonStats>
  for (const h of HORIZONS) {
    const moves = indices
      .filter((i) => i + h < closes.length)
      .map((i) => ((closes[i + h] - closes[i]) / closes[i]) * 100)
    horizons[h] = {
      count: moves.length,
      meanPct: moves.length === 0 ? null : moves.reduce((a, b) => a + b, 0) / moves.length,
      upPct: moves.length === 0 ? null : (moves.filter((m) => m > 0).length / moves.length) * 100,
    }
  }
  return { days: indices.length, horizons }
}

const zone = (l: SignalLevel | null) =>
  l === 'strong_buy' || l === 'buy' ? 'up' : l === 'sell' || l === 'strong_sell' ? 'down' : null

/**
 * Statistiques par niveau de signal. Avec `regime` = 'above' ou 'below', seuls comptent les jours
 * où le prix était au-dessus (ou en dessous) de sa moyenne 200 jours ; les autres tableaux
 * (niveaux, passages, tendances) restent ceux de tout l'historique.
 */
export function signalHistory(points: HistoryPoint[], regime: Regime = 'all'): SignalHistory {
  const closes = points.map((p) => p.close)
  const levels = scoreSeries(closes).map((s) => (s === null ? null : levelOf(s)))
  const trends = trendSeries(closes)
  const leveled = levels.flatMap((l, i) => (l === null || closes[i] <= 0 ? [] : [i]))
  const withLevel = regime === 'all' ? leveled : leveled.filter((i) => trends[i] === regime)

  const byLevel = {} as Record<SignalLevel, LevelStats>
  for (const level of LEVELS) {
    byLevel[level] = stats(
      withLevel.filter((i) => levels[i] === level),
      closes,
    )
  }

  const changes: SignalHistory['changes'] = []
  for (let i = 1; i < levels.length; i++) {
    const z = zone(levels[i])
    if (z !== null && levels[i - 1] !== null && zone(levels[i - 1]) !== z)
      changes.push({ index: i, direction: z })
  }

  const regimeDays = {
    above: leveled.filter((i) => trends[i] === 'above').length,
    below: leveled.filter((i) => trends[i] === 'below').length,
  }

  return { levels, byLevel, all: stats(withLevel, closes), changes, trends, regimeDays }
}

// Tendance de fond : position du prix par rapport à sa moyenne mobile simple sur 200 jours, et
// sens de cette moyenne sur le dernier mois. Calcul pur, testé dans trend.test.ts.
//
// Ce n'est PAS un point du score des Signaux : c'est un contexte affiché à côté.

/** Jours de la moyenne de tendance de fond (la référence la plus suivie des marchés). */
export const TREND_PERIOD = 200

/** Recul, en jours, pour dire si la moyenne monte ou descend (environ un mois). */
export const SLOPE_DAYS = 30

export type TrendPosition = 'above' | 'below' | 'on'
export type TrendSlope = 'up' | 'down' | 'flat'

export type Trend =
  | { status: 'insufficient'; closes: number; needed: number }
  | {
      status: 'ok'
      /** Moyenne simple des 200 dernières clôtures. */
      sma: number
      /** Écart du dernier prix à la moyenne, en %. */
      gapPct: number
      position: TrendPosition
      /** Sens de la moyenne sur SLOPE_DAYS jours ; null s'il manque ce recul. */
      slope: TrendSlope | null
      /** Variation de la moyenne sur SLOPE_DAYS jours, en % ; null avec slope. */
      slopePct: number | null
    }

/**
 * Moyenne mobile simple pour chaque jour : la case i vaut la moyenne de values[i - period + 1..i].
 * Les `period - 1` premières cases valent null. Chaque moyenne est recalculée en entier (un an
 * d'historique = quelques dizaines de milliers d'additions) : pas de dérive d'arrondi.
 */
export function smaSeries(values: number[], period: number): (number | null)[] {
  return values.map((_, i) => {
    if (period < 1 || i < period - 1) return null
    let sum = 0
    for (let k = i - period + 1; k <= i; k++) sum += values[k]
    return sum / period
  })
}

function positionOf(close: number, sma: number): TrendPosition {
  return close > sma ? 'above' : close < sma ? 'below' : 'on'
}

/**
 * Position de chaque jour par rapport à sa moyenne 200 jours (null tant qu'elle n'existe pas).
 * Sert à séparer les statistiques de « Ce signal par le passé » selon la tendance de fond.
 */
export function trendSeries(closes: number[]): (TrendPosition | null)[] {
  return smaSeries(closes, TREND_PERIOD).map((s, i) =>
    s === null || s <= 0 ? null : positionOf(closes[i], s),
  )
}

/** Tendance de fond au dernier jour de la série. */
export function trend(closes: number[]): Trend {
  const smas = smaSeries(closes, TREND_PERIOD)
  const last = closes.length - 1
  const sma = smas[last]
  if (sma === null || sma === undefined || sma <= 0) {
    return { status: 'insufficient', closes: closes.length, needed: TREND_PERIOD }
  }
  const close = closes[last]
  const before = smas[last - SLOPE_DAYS]
  const slopePct =
    before === null || before === undefined || before <= 0 ? null : ((sma - before) / before) * 100
  return {
    status: 'ok',
    sma,
    gapPct: ((close - sma) / sma) * 100,
    position: positionOf(close, sma),
    slope: slopePct === null ? null : slopePct > 0 ? 'up' : slopePct < 0 ? 'down' : 'flat',
    slopePct,
  }
}

/** Libellés courts (tableau) et longs (fiche), avec le symbole pour ne pas dépendre de la couleur. */
export const TREND_SHORT: Record<TrendPosition, string> = {
  above: '▲\u00a0Au-dessus',
  below: '▼\u00a0En dessous',
  on: '─\u00a0Sur la moyenne',
}

export const TREND_LABELS: Record<TrendPosition, string> = {
  above: '▲ Au-dessus de sa moyenne 200 jours',
  below: '▼ En dessous de sa moyenne 200 jours',
  on: '─ Sur sa moyenne 200 jours',
}

export const SLOPE_LABELS: Record<TrendSlope, string> = {
  up: '▲ en hausse',
  down: '▼ en baisse',
  flat: '─ stable',
}

/** Écart signé, arrondi au dixième (« +12,3 % », « −4,0 % »). */
export function formatGap(pct: number): string {
  const r = Math.round(Math.abs(pct) * 10) / 10
  const sign = r === 0 ? '' : pct > 0 ? '+' : '−'
  return `${sign}${r.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`
}

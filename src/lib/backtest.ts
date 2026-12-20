// Backtest : rejoue une stratégie sur les clôtures quotidiennes passées. Calcul pur, sans réseau,
// testé dans backtest.test.ts. Règles reprises du prototype, sauf deux points signalés ci-dessous.

import { ema, macdSeries, rsiSeries, scoreSeries } from './indicators'
import type { HistoryPoint } from './market'

export type StrategyId = 'rsi' | 'golden_cross' | 'macd_cross' | 'score' | 'dca'

export const STRATEGIES: {
  id: StrategyId
  label: string
  /** Nom court, pour le tableau de comparaison. */
  short: string
  description: string
}[] = [
  {
    id: 'rsi',
    short: 'RSI',
    label: 'RSI (achat < 30, vente > 70)',
    description:
      'Achète tout le capital quand le RSI passe sous 30 (survendu) et revend tout quand il passe au-dessus de 70 (suracheté).',
  },
  {
    id: 'golden_cross',
    short: 'Golden Cross',
    label: 'Golden Cross (EMA 20 / EMA 50)',
    description:
      'Achète quand la moyenne mobile exponentielle 20 jours passe au-dessus de celle de 50 jours, et revend quand elle repasse en dessous.',
  },
  {
    id: 'macd_cross',
    short: 'Croisement MACD',
    label: 'Croisement MACD (MACD / ligne de signal)',
    description:
      'Achète quand le MACD passe au-dessus de sa ligne de signal, et revend quand il repasse en dessous.',
  },
  {
    id: 'score',
    short: 'Score des Signaux',
    label: 'Score des Signaux (haussier / baissier)',
    description:
      'Achète quand le score de l’onglet Signaux devient haussier (+1 ou plus) et revend quand il devient baissier (−1 ou moins). La variation sur 24 h y est remplacée par la variation depuis la veille.',
  },
  {
    id: 'dca',
    short: 'Achat régulier',
    label: 'Achat régulier (chaque semaine)',
    description:
      'Découpe le capital en achats égaux, un tous les 7 jours à partir de la date de début, et ne vend jamais.',
  },
]

/** Intervalle entre deux achats de la stratégie « achat régulier », en jours. */
export const DCA_EVERY_DAYS = 7

/** Frais appliqués à chaque achat et chaque vente : ceux du portefeuille simulé (0,5 %). */
export const BACKTEST_FEE_RATE = 0.005

export type Trade = {
  day: string
  type: 'buy' | 'sell'
  priceEur: number
  quantity: number
  feeEur: number
  /** Valeur du portefeuille juste après l'opération (frais déduits). */
  valueEur: number
  /** Vente seulement : résultat net du cycle achat → vente, frais compris, en %. */
  cycleReturnPct?: number
}

export type CurvePoint = { day: string; strategyEur: number; holdEur: number }

export type BacktestResult = {
  trades: Trade[]
  curve: CurvePoint[]
  capitalEur: number
  finalValueEur: number
  returnPct: number
  holdFinalValueEur: number
  holdReturnPct: number
  maxDrawdownPct: number
  /** Ventes terminées en gain, et ventes terminées (0 vente : pas de taux de réussite). */
  wins: number
  sells: number
  /** Vrai si une position est encore ouverte à la fin (valorisée au dernier prix, sans frais de vente). */
  openPosition: boolean
  /** Premier jour de la période où la stratégie dispose de ses indicateurs. */
  readyDay: string | null
}

export type BacktestInput = {
  points: HistoryPoint[]
  strategy: StrategyId
  startDay: string
  endDay: string
  capitalEur: number
}

export type BacktestError = 'invalid-capital' | 'no-data' | 'too-short'

export type BacktestOutcome =
  { status: 'ok'; result: BacktestResult } | { status: 'error'; error: BacktestError }

export const ERROR_TEXTS: Record<BacktestError, string> = {
  'invalid-capital': 'Le capital de départ doit être un montant positif.',
  'no-data': 'Aucune donnée de prix disponible pour cette période.',
  'too-short': 'La période est trop courte : il faut au moins 2 jours de prix.',
}

/**
 * Rejoue la stratégie. Les indicateurs sont calculés sur tout l'historique disponible jusqu'à la
 * date de fin (la période de « chauffe » avant la date de début sert à les stabiliser) ; seules les
 * opérations de la période sont simulées.
 *
 * - Signal et exécution ont lieu à la clôture du même jour (comme le prototype) : c'est
 *   optimiste, un vrai ordre passé le lendemain s'exécuterait à un autre prix.
 * - Le capital est investi en entier à l'achat et revendu en entier à la vente.
 * - Différence avec le prototype : une vente est « gagnante » si le résultat NET du cycle (frais
 *   d'achat et de vente compris) est positif, et pas seulement si le prix de vente dépasse celui
 *   d'achat.
 */
export function runBacktest(input: BacktestInput): BacktestOutcome {
  const { strategy, startDay, endDay, capitalEur } = input
  if (!Number.isFinite(capitalEur) || capitalEur <= 0)
    return { status: 'error', error: 'invalid-capital' }

  const points = input.points.filter((p) => p.day <= endDay && p.close > 0)
  const startIdx = points.findIndex((p) => p.day >= startDay)
  if (startIdx === -1) return { status: 'error', error: 'no-data' }
  if (points.length - startIdx < 2) return { status: 'error', error: 'too-short' }

  const closes = points.map((p) => p.close)
  const rsi = strategy === 'rsi' ? rsiSeries(closes) : []
  const fast = strategy === 'golden_cross' ? ema(closes, 20) : []
  const slow = strategy === 'golden_cross' ? ema(closes, 50) : []
  const m = strategy === 'macd_cross' ? macdSeries(closes) : { line: [], signal: [] }
  const score = strategy === 'score' ? scoreSeries(closes) : []
  const span = points.length - startIdx
  const dcaBuys = Math.ceil(span / DCA_EVERY_DAYS)

  // Décision du jour i : 'buy', 'sell' ou rien
  const signal = (i: number, inPosition: boolean): 'buy' | 'sell' | null => {
    if (strategy === 'dca') return (i - startIdx) % DCA_EVERY_DAYS === 0 ? 'buy' : null
    if (strategy === 'score') {
      const sc = score[i]
      if (sc === null) return null
      if (!inPosition && sc >= 1) return 'buy'
      if (inPosition && sc <= -1) return 'sell'
      return null
    }
    if (strategy === 'macd_cross') {
      const l = m.line[i]
      const sg = m.signal[i]
      const pl = m.line[i - 1]
      const ps = m.signal[i - 1]
      if (i === 0 || l === null || sg === null || pl == null || ps == null) return null
      if (!inPosition && pl <= ps && l > sg) return 'buy'
      if (inPosition && pl >= ps && l < sg) return 'sell'
      return null
    }
    if (strategy === 'rsi') {
      const r = rsi[i]
      if (r === null) return null
      if (!inPosition && r < 30) return 'buy'
      if (inPosition && r > 70) return 'sell'
      return null
    }
    const f = fast[i]
    const s = slow[i]
    const pf = fast[i - 1]
    const ps = slow[i - 1]
    if (i === 0 || f === null || s === null || pf == null || ps == null) return null
    if (!inPosition && pf <= ps && f > s) return 'buy'
    if (inPosition && pf >= ps && f < s) return 'sell'
    return null
  }

  const readyIdx = (() => {
    for (let i = startIdx; i < points.length; i++) {
      const ready =
        strategy === 'dca'
          ? true
          : strategy === 'score'
            ? score[i] !== null
            : strategy === 'macd_cross'
              ? i > 0 && m.signal[i] !== null && m.signal[i - 1] !== null
              : strategy === 'rsi'
                ? rsi[i] !== null
                : fast[i] !== null && slow[i] !== null && i > 0
      if (ready) return i
    }
    return -1
  })()

  let cash = capitalEur
  let quantity = 0
  let cashBeforeBuy = capitalEur
  const trades: Trade[] = []
  const curve: CurvePoint[] = []
  let wins = 0
  let sells = 0
  let peak = capitalEur
  let maxDrawdown = 0

  // Référence « acheter au premier jour et ne plus toucher » : un seul achat, frais compris
  const holdPrice = closes[startIdx]
  const holdQty = (capitalEur * (1 - BACKTEST_FEE_RATE)) / holdPrice

  for (let i = startIdx; i < points.length; i++) {
    const price = closes[i]
    // L'achat régulier achète même s'il détient déjà : seul le capital restant compte
    const action = signal(i, strategy === 'dca' ? false : quantity > 0)
    if (action === 'buy') {
      // Achat régulier : une part égale du capital (la dernière part prend le reste exact)
      const spend = strategy === 'dca' ? Math.min(cash, capitalEur / dcaBuys) : cash
      const fee = spend * BACKTEST_FEE_RATE
      cashBeforeBuy = spend
      const bought = (spend - fee) / price
      quantity += bought
      cash = Math.max(0, cash - spend)
      trades.push({
        day: points[i].day,
        type: 'buy',
        priceEur: price,
        quantity: bought,
        feeEur: fee,
        valueEur: cash + quantity * price,
      })
    } else if (action === 'sell') {
      const gross = quantity * price
      const fee = gross * BACKTEST_FEE_RATE
      const sold = quantity
      cash = gross - fee
      quantity = 0
      sells++
      const cycle = ((cash - cashBeforeBuy) / cashBeforeBuy) * 100
      if (cash > cashBeforeBuy) wins++
      trades.push({
        day: points[i].day,
        type: 'sell',
        priceEur: price,
        quantity: sold,
        feeEur: fee,
        valueEur: cash,
        cycleReturnPct: cycle,
      })
    }

    const value = cash + quantity * price
    if (value > peak) peak = value
    const drawdown = peak > 0 ? ((peak - value) / peak) * 100 : 0
    if (drawdown > maxDrawdown) maxDrawdown = drawdown
    curve.push({ day: points[i].day, strategyEur: value, holdEur: holdQty * price })
  }

  const last = curve[curve.length - 1]
  return {
    status: 'ok',
    result: {
      trades,
      curve,
      capitalEur,
      finalValueEur: last.strategyEur,
      returnPct: ((last.strategyEur - capitalEur) / capitalEur) * 100,
      holdFinalValueEur: last.holdEur,
      holdReturnPct: ((last.holdEur - capitalEur) / capitalEur) * 100,
      maxDrawdownPct: maxDrawdown,
      wins,
      sells,
      openPosition: quantity > 0,
      readyDay: readyIdx === -1 ? null : points[readyIdx].day,
    },
  }
}

export type ComparisonRow = { strategy: StrategyId; outcome: BacktestOutcome }

/** Rejoue toutes les stratégies sur la même crypto, la même période et le même capital. */
export function compareStrategies(input: Omit<BacktestInput, 'strategy'>): ComparisonRow[] {
  return STRATEGIES.map((s) => ({
    strategy: s.id,
    outcome: runBacktest({ ...input, strategy: s.id }),
  }))
}

/** Écart de rendement avec « acheter et garder », en points de pourcentage, avec ▲ / ▼. */
export function verdictText(returnPct: number, holdPct: number): string {
  const diff = roundDiff(returnPct, holdPct)
  if (diff === 0) return '─ Autant qu’acheter et garder'
  const n = Math.abs(diff).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
  const unit = Math.abs(diff) < 2 ? 'point' : 'points'
  return diff > 0
    ? `▲ ${n} ${unit} de plus qu’acheter et garder`
    : `▼ ${n} ${unit} de moins qu’acheter et garder`
}

/** Écart en points arrondi au dixième, de la même façon pour un écart positif ou négatif. */
export function roundDiff(returnPct: number, holdPct: number): number {
  const d = returnPct - holdPct
  return (Math.sign(d) * Math.round(Math.abs(d) * 10)) / 10
}

/** Écart court avec « acheter et garder », pour un tableau : « ▲ +30,5 pts ». */
export function diffShort(returnPct: number, holdPct: number): string {
  const diff = roundDiff(returnPct, holdPct)
  if (diff === 0) return '─ 0 pt'
  const n = Math.abs(diff).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
  const unit = Math.abs(diff) < 2 ? 'pt' : 'pts'
  return diff > 0 ? `▲ +${n} ${unit}` : `▼ −${n} ${unit}`
}

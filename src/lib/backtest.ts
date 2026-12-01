// Backtest : rejoue une stratégie sur les clôtures quotidiennes passées. Calcul pur, sans réseau,
// testé dans backtest.test.ts. Règles reprises du prototype, sauf deux points signalés ci-dessous.

import { ema, rsiSeries } from './indicators'
import type { HistoryPoint } from './market'

export type StrategyId = 'rsi' | 'golden_cross'

export const STRATEGIES: { id: StrategyId; label: string; description: string }[] = [
  {
    id: 'rsi',
    label: 'RSI (achat < 30, vente > 70)',
    description:
      'Achète tout le capital quand le RSI passe sous 30 (survendu) et revend tout quand il passe au-dessus de 70 (suracheté).',
  },
  {
    id: 'golden_cross',
    label: 'Golden Cross (EMA 20 / EMA 50)',
    description:
      'Achète quand la moyenne mobile exponentielle 20 jours passe au-dessus de celle de 50 jours, et revend quand elle repasse en dessous.',
  },
]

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

  // Décision du jour i : 'buy', 'sell' ou rien
  const signal = (i: number, inPosition: boolean): 'buy' | 'sell' | null => {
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
        strategy === 'rsi' ? rsi[i] !== null : fast[i] !== null && slow[i] !== null && i > 0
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
    const action = signal(i, quantity > 0)
    if (action === 'buy') {
      const fee = cash * BACKTEST_FEE_RATE
      cashBeforeBuy = cash
      quantity = (cash - fee) / price
      cash = 0
      trades.push({
        day: points[i].day,
        type: 'buy',
        priceEur: price,
        quantity,
        feeEur: fee,
        valueEur: quantity * price,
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

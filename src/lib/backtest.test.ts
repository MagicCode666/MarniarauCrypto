import { describe, expect, it } from 'vitest'
import {
  BACKTEST_FEE_RATE,
  compareStrategies,
  runBacktest,
  diffShort,
  verdictText,
  type BacktestInput,
} from './backtest'
import { analyze, macd, rsi, rsiSeries } from './indicators'
import type { HistoryPoint } from './market'

const F = BACKTEST_FEE_RATE

function days(closes: number[], first = '2026-01-01'): HistoryPoint[] {
  const t0 = new Date(`${first}T00:00:00Z`).getTime()
  return closes.map((close, i) => ({
    day: new Date(t0 + i * 86400000).toISOString().slice(0, 10),
    close,
  }))
}

const run = (over: Partial<BacktestInput> & { points: HistoryPoint[] }) => {
  const out = runBacktest({
    strategy: 'rsi',
    startDay: over.points[0].day,
    endDay: over.points[over.points.length - 1].day,
    capitalEur: 1000,
    ...over,
  })
  if (out.status !== 'ok') throw new Error(`erreur inattendue : ${out.error}`)
  return out.result
}

// Série pseudo-aléatoire stable (pas de Math.random : le test doit être reproductible)
function wave(n: number): number[] {
  return Array.from({ length: n }, (_, i) => 100 + 30 * Math.sin(i / 6) + 10 * Math.sin(i / 2.3))
}

describe('rsiSeries', () => {
  it('donne à chaque jour le même RSI que le calcul sur l’historique jusqu’à ce jour', () => {
    const closes = wave(120)
    const series = rsiSeries(closes)
    for (let i = 0; i < closes.length; i++) {
      expect(series[i]).toBe(rsi(closes.slice(0, i + 1)))
    }
  })

  it('reste null tant que 15 clôtures ne sont pas disponibles', () => {
    const series = rsiSeries(wave(30))
    expect(series.slice(0, 14).every((v) => v === null)).toBe(true)
    expect(series[14]).not.toBeNull()
  })
})

describe('runBacktest · RSI', () => {
  // Chute puis remontée : le RSI passe sous 30 (achat) puis dépasse 70 (vente)
  const closes = [
    ...Array.from({ length: 20 }, (_, i) => 100 - i * 2), // chute régulière : RSI 0
    ...Array.from({ length: 25 }, (_, i) => 62 + i * 3), // remontée : RSI > 70
  ]

  it('achète quand le RSI passe sous 30 et vend au-dessus de 70, frais compris', () => {
    const points = days(closes)
    const r = run({ points })
    expect(r.trades.map((t) => t.type)).toEqual(['buy', 'sell'])
    const [buy, sell] = r.trades
    // premier jour où le RSI est défini (15e clôture, indice 14) : il vaut 0
    expect(buy.day).toBe(points[14].day)
    expect(buy.priceEur).toBe(closes[14])
    expect(buy.feeEur).toBeCloseTo(1000 * F, 10)
    expect(buy.quantity).toBeCloseTo((1000 * (1 - F)) / closes[14], 10)
    // la vente rend tout, moins les frais de vente
    expect(sell.feeEur).toBeCloseTo(buy.quantity * sell.priceEur * F, 8)
    expect(r.finalValueEur).toBeCloseTo(buy.quantity * sell.priceEur * (1 - F), 8)
    expect(r.openPosition).toBe(false)
    expect(r.sells).toBe(1)
    expect(r.wins).toBe(1)
    expect(sell.cycleReturnPct).toBeCloseTo(((r.finalValueEur - 1000) / 1000) * 100, 8)
    expect(r.returnPct).toBeCloseTo(sell.cycleReturnPct as number, 8)
  })

  it('compte une vente comme perdante quand les frais effacent un petit gain brut', () => {
    // 14 petites baisses (RSI 0, achat à 100), puis +0,05 % : RSI > 70, vente. Le gain brut de
    // 0,05 % ne couvre pas les frais aller-retour (~1 %) : le cycle est perdant.
    const fall = Array.from({ length: 15 }, (_, i) => 100.014 - i * 0.001)
    const r = run({ points: days([...fall, 100.05]) })
    expect(r.trades.map((t) => t.type)).toEqual(['buy', 'sell'])
    expect(r.trades[1].priceEur).toBeGreaterThan(r.trades[0].priceEur)
    expect(r.sells).toBe(1)
    expect(r.wins).toBe(0)
    expect(r.trades[1].cycleReturnPct).toBeLessThan(0)
    expect(r.finalValueEur).toBeLessThan(1000)
  })

  it('achète dès que le RSI passe sous 30, sans attendre qu’il soit à zéro', () => {
    // 14 variations : +1 une fois, −3/13 treize fois : RSI = 100 × 1 / (1 + 3) = 25
    const mild = [100, 101, ...Array.from({ length: 13 }, (_, i) => 101 - ((i + 1) * 3) / 13)]
    const points = days(mild)
    expect(rsiSeries(mild)[14]).toBe(25)
    const r = run({ points })
    expect(r.trades.map((t) => t.type)).toEqual(['buy'])
    expect(r.trades[0].day).toBe(points[14].day)
  })

  it('laisse la position ouverte, valorisée au dernier prix sans frais de vente', () => {
    const r = run({ points: days(closes.slice(0, 30)) })
    expect(r.trades.map((t) => t.type)).toEqual(['buy'])
    expect(r.openPosition).toBe(true)
    const buy = r.trades[0]
    expect(r.finalValueEur).toBeCloseTo(buy.quantity * closes[29], 8)
  })

  it('n’opère jamais avant la date de début mais utilise l’historique d’avant pour le RSI', () => {
    const points = days(closes)
    // début au jour 30 : l'achat (jour 14) est avant la période, donc ignoré
    const r = run({ points, startDay: points[30].day })
    expect(r.trades.every((t) => t.day >= points[30].day)).toBe(true)
    expect(r.curve[0].day).toBe(points[30].day)
  })

  it('ignore les prix après la date de fin', () => {
    const points = days(closes)
    const r = run({ points, endDay: points[20].day })
    expect(r.curve[r.curve.length - 1].day).toBe(points[20].day)
  })

  it('sans signal : capital intact, pas de baisse, aucune vente', () => {
    const flat = days(Array.from({ length: 40 }, (_, i) => 100 + (i % 2)))
    const r = run({ points: flat })
    expect(r.trades).toEqual([])
    expect(r.finalValueEur).toBe(1000)
    expect(r.returnPct).toBe(0)
    expect(r.maxDrawdownPct).toBe(0)
    expect(r.sells).toBe(0)
  })

  it('calcule la référence « acheter et garder » avec un seul achat et ses frais', () => {
    const points = days(closes)
    const r = run({ points })
    const last = closes[closes.length - 1]
    expect(r.holdFinalValueEur).toBeCloseTo(((1000 * (1 - F)) / closes[0]) * last, 8)
    expect(r.holdReturnPct).toBeCloseTo(((r.holdFinalValueEur - 1000) / 1000) * 100, 8)
  })

  it('mesure la baisse maximale depuis le plus haut', () => {
    const points = days(closes)
    const r = run({ points })
    let peak = 1000
    let worst = 0
    for (const c of r.curve) {
      peak = Math.max(peak, c.strategyEur)
      worst = Math.max(worst, ((peak - c.strategyEur) / peak) * 100)
    }
    expect(r.maxDrawdownPct).toBeCloseTo(worst, 10)
    expect(r.maxDrawdownPct).toBeGreaterThan(0)
  })
})

describe('runBacktest · Golden Cross', () => {
  // Plateau, forte hausse (EMA 20 passe au-dessus de EMA 50), puis forte baisse (repasse dessous)
  const closes = [
    ...Array.from({ length: 60 }, () => 100),
    ...Array.from({ length: 30 }, (_, i) => 100 + (i + 1) * 3),
    ...Array.from({ length: 50 }, (_, i) => 190 - (i + 1) * 3),
  ]

  it('achète au croisement haussier et vend au croisement baissier', () => {
    const points = days(closes)
    const r = run({ points, strategy: 'golden_cross' })
    expect(r.trades.map((t) => t.type)).toEqual(['buy', 'sell'])
    const [buy, sell] = r.trades
    const buyIdx = points.findIndex((p) => p.day === buy.day)
    const sellIdx = points.findIndex((p) => p.day === sell.day)
    expect(buyIdx).toBeGreaterThanOrEqual(60)
    expect(buyIdx).toBeLessThan(90)
    expect(sellIdx).toBeGreaterThan(90)
    expect(buy.priceEur).toBe(closes[buyIdx])
  })

  it('n’émet aucun signal tant que EMA 50 n’est pas calculable', () => {
    const points = days(closes.slice(0, 40))
    const r = run({ points, strategy: 'golden_cross' })
    expect(r.trades).toEqual([])
    expect(r.readyDay).toBeNull()
  })

  it('indique le premier jour où les indicateurs existent dans la période', () => {
    const points = days(closes)
    const r = run({ points, strategy: 'golden_cross' })
    expect(r.readyDay).toBe(points[49].day)
  })

  it('un croisement déjà en place au départ ne déclenche pas d’achat', () => {
    // Hausse continue : EMA 20 est déjà au-dessus de EMA 50 bien avant le début
    const up = days(Array.from({ length: 150 }, (_, i) => 100 + i))
    const r = run({ points: up, strategy: 'golden_cross', startDay: up[120].day })
    expect(r.trades).toEqual([])
  })
})

describe('runBacktest · erreurs', () => {
  const points = days(wave(60))

  it('refuse un capital invalide', () => {
    for (const capitalEur of [0, -5, NaN]) {
      expect(
        runBacktest({
          points,
          strategy: 'rsi',
          startDay: points[0].day,
          endDay: points[59].day,
          capitalEur,
        }),
      ).toEqual({ status: 'error', error: 'invalid-capital' })
    }
  })

  it('signale l’absence de données', () => {
    expect(
      runBacktest({
        points,
        strategy: 'rsi',
        startDay: '2030-01-01',
        endDay: '2030-02-01',
        capitalEur: 1000,
      }),
    ).toEqual({ status: 'error', error: 'no-data' })
    expect(
      runBacktest({
        points: [],
        strategy: 'rsi',
        startDay: '2026-01-01',
        endDay: '2026-02-01',
        capitalEur: 1000,
      }),
    ).toEqual({ status: 'error', error: 'no-data' })
  })

  it('exige au moins 2 jours dans la période', () => {
    expect(
      runBacktest({
        points,
        strategy: 'rsi',
        startDay: points[59].day,
        endDay: points[59].day,
        capitalEur: 1000,
      }),
    ).toEqual({ status: 'error', error: 'too-short' })
  })
})

describe('runBacktest · nouvelles stratégies', () => {
  // Série assez longue et irrégulière pour croiser plusieurs fois
  const closes = Array.from(
    { length: 200 },
    (_, i) => 100 + 25 * Math.sin(i / 9) + 8 * Math.sin(i / 2.7) + i * 0.1,
  )
  const points = days(closes)
  const start = points[60].day

  it('croisement MACD : achète et vend exactement aux croisements calculés jour par jour', () => {
    const r = run({ points, strategy: 'macd_cross', startDay: start })
    // Oracle indépendant : MACD et ligne de signal recalculés sur l'historique de chaque jour
    const expected: { day: string; type: 'buy' | 'sell' }[] = []
    let inPos = false
    for (let i = 60; i < closes.length; i++) {
      const now = macd(closes.slice(0, i + 1))
      const before = macd(closes.slice(0, i))
      if (!now || !before || now.signalLine === null || before.signalLine === null) continue
      if (!inPos && before.macd <= before.signalLine && now.macd > now.signalLine) {
        expected.push({ day: points[i].day, type: 'buy' })
        inPos = true
      } else if (inPos && before.macd >= before.signalLine && now.macd < now.signalLine) {
        expected.push({ day: points[i].day, type: 'sell' })
        inPos = false
      }
    }
    expect(expected.length).toBeGreaterThan(3)
    expect(r.trades.map((t) => ({ day: t.day, type: t.type }))).toEqual(expected)
  })

  it('score des Signaux : achète à +1 ou plus, vend à −1 ou moins (score de chaque jour)', () => {
    const r = run({ points, strategy: 'score', startDay: start })
    const expected: { day: string; type: 'buy' | 'sell' }[] = []
    let inPos = false
    for (let i = 60; i < closes.length; i++) {
      const change = ((closes[i] - closes[i - 1]) / closes[i - 1]) * 100
      const a = analyze(closes.slice(0, i + 1), change)
      if (a.status !== 'ok') continue
      if (!inPos && a.score >= 1) {
        expected.push({ day: points[i].day, type: 'buy' })
        inPos = true
      } else if (inPos && a.score <= -1) {
        expected.push({ day: points[i].day, type: 'sell' })
        inPos = false
      }
    }
    expect(expected.length).toBeGreaterThan(3)
    expect(r.trades.map((t) => ({ day: t.day, type: t.type }))).toEqual(expected)
  })

  it('achat régulier : une part égale tous les 7 jours, tout le capital investi, aucune vente', () => {
    const p = days([10, 11, 12, 13, 14, 15, 16, 20, 21, 22, 23, 24, 25, 26, 8])
    const r = run({ points: p, strategy: 'dca' })
    // 15 jours → achats aux jours 0, 7 et 14
    expect(r.trades.map((t) => t.day)).toEqual([p[0].day, p[7].day, p[14].day])
    expect(r.trades.every((t) => t.type === 'buy')).toBe(true)
    expect(r.sells).toBe(0)
    const part = 1000 / 3
    const qty = (part * (1 - F)) / 10 + (part * (1 - F)) / 20 + (part * (1 - F)) / 8
    expect(r.trades.reduce((s, t) => s + t.feeEur, 0)).toBeCloseTo(1000 * F, 9)
    expect(r.finalValueEur).toBeCloseTo(qty * 8, 9)
    expect(r.openPosition).toBe(true)
    // Entre deux achats, la part non investie reste comptée dans la valeur
    expect(r.curve[1].strategyEur).toBeCloseTo(((part * (1 - F)) / 10) * 11 + 2 * part, 9)
    expect(r.readyDay).toBe(p[0].day)
    // Valeur après chaque achat : crypto détenue + part pas encore investie
    expect(r.trades[0].valueEur).toBeCloseTo(part * (1 - F) + 2 * part, 9)
  })

  it('comparaison : rejoue les 5 stratégies avec les mêmes réglages', () => {
    const rows = compareStrategies({
      points,
      startDay: start,
      endDay: points[points.length - 1].day,
      capitalEur: 1000,
    })
    expect(rows.map((r) => r.strategy)).toEqual([
      'rsi',
      'golden_cross',
      'macd_cross',
      'score',
      'dca',
    ])
    for (const row of rows) {
      const alone = runBacktest({
        points,
        strategy: row.strategy,
        startDay: start,
        endDay: points[points.length - 1].day,
        capitalEur: 1000,
      })
      expect(row.outcome).toEqual(alone)
    }
  })
})

describe('verdictText', () => {
  it('donne l’écart avec « acheter et garder » en points, avec ▲ ou ▼', () => {
    expect(verdictText(10, 2)).toBe('▲ 8 points de plus qu’acheter et garder')
    expect(verdictText(-5.25, 7)).toBe('▼ 12,3 points de moins qu’acheter et garder')
    expect(verdictText(1, 2)).toBe('▼ 1 point de moins qu’acheter et garder')
    expect(verdictText(2.04, 2)).toBe('─ Autant qu’acheter et garder')
  })
})

describe('diffShort', () => {
  it('écrit l’écart en points de façon compacte', () => {
    expect(diffShort(10, 2)).toBe('▲ +8 pts')
    expect(diffShort(-5.25, 7)).toBe('▼ −12,3 pts')
    expect(diffShort(3, 2)).toBe('▲ +1 pt')
    expect(diffShort(2.04, 2)).toBe('─ 0 pt')
  })
})

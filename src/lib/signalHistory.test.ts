import { describe, expect, it } from 'vitest'
import { analyze, levelOf, macd, macdSeries, scoreSeries, type SignalLevel } from './indicators'
import type { HistoryPoint } from './market'
import { HORIZONS, signalHistory } from './signalHistory'

function days(closes: number[]): HistoryPoint[] {
  const t0 = Date.UTC(2026, 0, 1)
  return closes.map((close, i) => ({
    day: new Date(t0 + i * 86400000).toISOString().slice(0, 10),
    close,
  }))
}

const closes = Array.from(
  { length: 240 },
  (_, i) => 50 + 15 * Math.sin(i / 8) + 6 * Math.sin(i / 2.1) + 3 * Math.cos(i / 1.3),
)

// Oracle : niveau de chaque jour recalculé par `analyze` sur l'historique jusqu'à ce jour
const oracleLevel = (i: number): SignalLevel | null => {
  const change = i > 0 ? ((closes[i] - closes[i - 1]) / closes[i - 1]) * 100 : null
  const a = analyze(closes.slice(0, i + 1), change)
  return a.status === 'ok' ? a.level : null
}

describe('séries jour par jour', () => {
  it('macdSeries redonne le MACD et la ligne de signal de chaque historique partiel', () => {
    const s = macdSeries(closes)
    for (let i = 0; i < closes.length; i++) {
      const m = macd(closes.slice(0, i + 1))
      if (m === null) {
        expect(s.line[i]).toBeNull()
        continue
      }
      expect(s.line[i]).toBeCloseTo(m.macd, 9)
      if (m.signalLine === null) expect(s.signal[i]).toBeNull()
      else expect(s.signal[i]).toBeCloseTo(m.signalLine, 9)
    }
  })

  it('scoreSeries donne le même score que analyze avec la variation depuis la veille', () => {
    const s = scoreSeries(closes)
    for (let i = 0; i < closes.length; i++) {
      const lvl = oracleLevel(i)
      expect(s[i] === null ? null : levelOf(s[i] as number)).toBe(lvl)
    }
  })
})

describe('signalHistory', () => {
  const h = signalHistory(days(closes))

  it('compte les jours par niveau et calcule les variations à 7 et 30 jours', () => {
    const levels = closes.map((_, i) => oracleLevel(i))
    expect(h.levels).toEqual(levels)
    for (const level of ['strong_buy', 'buy', 'neutral', 'sell', 'strong_sell'] as const) {
      const idx = levels.flatMap((l, i) => (l === level ? [i] : []))
      expect(h.byLevel[level].days).toBe(idx.length)
      for (const hz of HORIZONS) {
        const moves = idx
          .filter((i) => i + hz < closes.length)
          .map((i) => closes[i + hz] / closes[i] - 1)
        const st = h.byLevel[level].horizons[hz]
        expect(st.count).toBe(moves.length)
        if (moves.length === 0) {
          expect(st.meanPct).toBeNull()
          expect(st.upPct).toBeNull()
        } else {
          expect(st.meanPct).toBeCloseTo((moves.reduce((a, b) => a + b, 0) / moves.length) * 100, 9)
          expect(st.upPct).toBeCloseTo((moves.filter((m) => m > 0).length / moves.length) * 100, 9)
        }
      }
    }
    // La référence couvre tous les jours qui ont un niveau
    expect(h.all.days).toBe(levels.filter((l) => l !== null).length)
    expect(h.all.horizons[7].count).toBe(
      levels.filter((l, i) => l !== null && i + 7 < closes.length).length,
    )
  })

  it('repère les entrées en zone haussière et baissière, pas les changements internes', () => {
    const zone = (l: SignalLevel | null) =>
      l === 'buy' || l === 'strong_buy' ? 'up' : l === 'sell' || l === 'strong_sell' ? 'down' : null
    const expected = h.levels.flatMap((l, i) => {
      const z = zone(l)
      return i > 0 && z !== null && h.levels[i - 1] !== null && zone(h.levels[i - 1]) !== z
        ? [{ index: i, direction: z }]
        : []
    })
    expect(expected.length).toBeGreaterThan(4)
    expect(h.changes).toEqual(expected)
    // ▲ puis ▲▲ n'est pas une nouvelle entrée
    for (const c of h.changes) expect(zone(h.levels[c.index - 1])).not.toBe(c.direction)
  })

  it('sans assez d’historique : aucun niveau, statistiques vides', () => {
    const short = signalHistory(days(closes.slice(0, 20)))
    expect(short.levels.every((l) => l === null)).toBe(true)
    expect(short.all.days).toBe(0)
    expect(short.all.horizons[7].meanPct).toBeNull()
    expect(short.changes).toEqual([])
  })

  it('n’annonce pas de passage au premier jour où un niveau existe', () => {
    const first = h.levels.findIndex((l) => l !== null)
    expect(h.changes.some((c) => c.index === first)).toBe(false)
    // Série qui démarre directement en zone haussière : aucun passage le premier jour
    const up = signalHistory(days(Array.from({ length: 60 }, (_, i) => 10 + i * 0.5)))
    const f = up.levels.findIndex((l) => l !== null)
    expect(up.levels[f] === 'buy' || up.levels[f] === 'sell').toBe(true)
    expect(up.changes.some((c) => c.index === f)).toBe(false)
  })

  it('un prix inchangé ne compte pas comme une hausse', () => {
    // Montée puis prix figé : les variations à 7 jours deviennent exactement nulles
    const flat = [...Array.from({ length: 40 }, (_, i) => 20 + i), ...Array(30).fill(60)]
    const s = signalHistory(days(flat))
    const idx = s.levels.flatMap((l, i) => (l !== null && i + 7 < flat.length ? [i] : []))
    const ups = idx.filter((i) => flat[i + 7] > flat[i]).length
    expect(idx.some((i) => flat[i + 7] === flat[i])).toBe(true)
    expect(s.all.horizons[7].upPct).toBeCloseTo((ups / idx.length) * 100, 9)
  })
})

describe('signalHistory par tendance de fond', () => {
  // Longue série : la moyenne 200 jours existe sur ~200 jours, des deux côtés du prix
  const long = Array.from(
    { length: 400 },
    (_, i) => 100 + 30 * Math.sin(i / 30) + 8 * Math.sin(i / 2.7) + 4 * Math.cos(i / 1.3),
  )
  const sma = (i: number) =>
    i < 199 ? null : long.slice(i - 199, i + 1).reduce((a, b) => a + b, 0) / 200
  const pos = (i: number) => {
    const s = sma(i)
    return s === null ? null : long[i] > s ? 'above' : long[i] < s ? 'below' : 'on'
  }
  const base = signalHistory(days(long))

  it('garde les mêmes niveaux et passages, et compte les jours de chaque tendance', () => {
    for (const regime of ['above', 'below'] as const) {
      const h = signalHistory(days(long), regime)
      expect(h.levels).toEqual(base.levels)
      expect(h.changes).toEqual(base.changes)
      expect(h.trends).toEqual(long.map((_, i) => pos(i)))
      const n = base.levels.filter((l, i) => l !== null && pos(i) === regime).length
      expect(n).toBeGreaterThan(20)
      expect(h.regimeDays[regime]).toBe(n)
      expect(h.all.days).toBe(n)
    }
    expect(base.all.days).toBe(base.levels.filter((l) => l !== null).length)
    // Les compteurs des boutons ne dépendent pas du filtre choisi
    expect(signalHistory(days(long), 'above').regimeDays).toEqual(base.regimeDays)
    expect(signalHistory(days(long), 'below').regimeDays).toEqual(base.regimeDays)
  })

  it('ne compte que les jours de la tendance choisie, par niveau et à chaque horizon', () => {
    for (const regime of ['above', 'below'] as const) {
      const h = signalHistory(days(long), regime)
      for (const level of ['strong_buy', 'buy', 'neutral', 'sell', 'strong_sell'] as const) {
        const idx = base.levels.flatMap((l, i) => (l === level && pos(i) === regime ? [i] : []))
        expect(h.byLevel[level].days).toBe(idx.length)
        for (const hz of HORIZONS) {
          const moves = idx
            .filter((i) => i + hz < long.length)
            .map((i) => long[i + hz] / long[i] - 1)
          const st = h.byLevel[level].horizons[hz]
          expect(st.count).toBe(moves.length)
          if (moves.length > 0)
            expect(st.meanPct).toBeCloseTo(
              (moves.reduce((a, b) => a + b, 0) / moves.length) * 100,
              9,
            )
        }
      }
    }
  })

  it('sans 200 jours d’historique : aucun jour dans une tendance', () => {
    const h = signalHistory(days(closes.slice(0, 150)), 'above')
    expect(h.regimeDays).toEqual({ above: 0, below: 0 })
    expect(h.all.days).toBe(0)
    expect(h.levels.some((l) => l !== null)).toBe(true)
  })
})

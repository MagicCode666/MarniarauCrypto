import { describe, expect, it } from 'vitest'
import { formatGap, SLOPE_DAYS, smaSeries, trend, TREND_PERIOD, trendSeries } from './trend'

// Oracle : moyenne recalculée naïvement sur la fenêtre
const naive = (v: number[], i: number, p: number) =>
  i < p - 1 ? null : v.slice(i - p + 1, i + 1).reduce((a, b) => a + b, 0) / p

const wave = Array.from(
  { length: 300 },
  (_, i) => 100 + 30 * Math.sin(i / 25) + 8 * Math.sin(i / 3.3) + i * 0.1,
)

describe('smaSeries', () => {
  it('donne la moyenne des `period` dernières valeurs, null avant', () => {
    expect(smaSeries([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4])
    expect(smaSeries([1, 2], 3)).toEqual([null, null])
    expect(smaSeries([7], 1)).toEqual([7])
    const s = smaSeries(wave, TREND_PERIOD)
    for (let i = 0; i < wave.length; i++) {
      const o = naive(wave, i, TREND_PERIOD)
      if (o === null) expect(s[i]).toBeNull()
      else expect(s[i]).toBeCloseTo(o, 9)
    }
  })
})

describe('trend', () => {
  it('dit « données insuffisantes » sous 200 clôtures', () => {
    expect(trend(wave.slice(0, 199))).toEqual({ status: 'insufficient', closes: 199, needed: 200 })
    expect(trend([])).toEqual({ status: 'insufficient', closes: 0, needed: 200 })
  })

  it('calcule l’écart à la moyenne et la position, sans sens de pente sous 230 clôtures', () => {
    const c = wave.slice(0, 200)
    const t = trend(c)
    const sma = naive(c, 199, 200) as number
    expect(t).toMatchObject({ status: 'ok', slope: null, slopePct: null })
    if (t.status !== 'ok') throw new Error()
    expect(t.sma).toBeCloseTo(sma, 9)
    expect(t.gapPct).toBeCloseTo(((c[199] - sma) / sma) * 100, 9)
    expect(t.position).toBe(c[199] > sma ? 'above' : 'below')
    // 229 clôtures : la moyenne d'il y a 30 jours n'existe pas encore
    expect(trend(wave.slice(0, 229))).toMatchObject({ slope: null })
  })

  it('donne le sens de la moyenne sur 30 jours dès 230 clôtures', () => {
    const c = wave.slice(0, 260)
    const t = trend(c)
    if (t.status !== 'ok') throw new Error()
    const now = naive(c, 259, 200) as number
    const before = naive(c, 259 - SLOPE_DAYS, 200) as number
    expect(t.slopePct).toBeCloseTo(((now - before) / before) * 100, 9)
    expect(t.slope).toBe(now > before ? 'up' : 'down')
    expect(trend(wave.slice(0, 230))).toMatchObject({
      status: 'ok',
      slope: expect.stringMatching(/^(up|down)$/),
    })
  })

  it('distingue au-dessus, en dessous, sur la moyenne, et la pente montante, descendante, plate', () => {
    const up = Array.from({ length: 240 }, (_, i) => 10 + i)
    expect(trend(up)).toMatchObject({ position: 'above', slope: 'up' })
    const down = Array.from({ length: 240 }, (_, i) => 500 - i)
    expect(trend(down)).toMatchObject({ position: 'below', slope: 'down' })
    const flat = Array.from({ length: 240 }, () => 3)
    expect(trend(flat)).toMatchObject({ position: 'on', slope: 'flat', gapPct: 0, slopePct: 0 })
  })

  it('ignore une moyenne nulle ou négative (données aberrantes)', () => {
    expect(trend(Array.from({ length: 240 }, () => 0)).status).toBe('insufficient')
  })
})

describe('trendSeries', () => {
  it('donne la position de chaque jour par rapport à sa propre moyenne', () => {
    const s = trendSeries(wave)
    for (let i = 0; i < wave.length; i++) {
      const o = naive(wave, i, TREND_PERIOD)
      if (o === null) expect(s[i]).toBeNull()
      else expect(s[i]).toBe(wave[i] > o ? 'above' : wave[i] < o ? 'below' : 'on')
    }
    expect(s.filter((x) => x === 'above').length).toBeGreaterThan(0)
    expect(s.filter((x) => x === 'below').length).toBeGreaterThan(0)
  })

  it('ne donne aucune position quand la moyenne est nulle (données aberrantes)', () => {
    expect(trendSeries(Array.from({ length: 210 }, () => 0)).every((x) => x === null)).toBe(true)
  })
})

describe('formatGap', () => {
  it('écrit un écart signé au dixième, avec le vrai signe moins', () => {
    expect(formatGap(12.34)).toBe('+12,3 %')
    expect(formatGap(-4)).toBe('−4,0 %')
    expect(formatGap(-12.25)).toBe('−12,3 %')
    expect(formatGap(0.04)).toBe('0,0 %')
    expect(formatGap(-0.04)).toBe('0,0 %')
  })
})

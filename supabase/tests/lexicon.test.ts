import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FAMILIES, PROFILES, TERMS } from '../../src/lib/lexicon'

const migrations = join(import.meta.dirname, '..', 'migrations')
const seed = readFileSync(join(migrations, '20261122100000_market.sql'), 'utf8')
const hidden = readFileSync(join(migrations, '20261201100000_hidden_coins.sql'), 'utf8')
// Cryptos retirées du catalogue par une migration ultérieure : delete … where coin_id = 'tether'
const removed = new Set(
  readdirSync(migrations)
    .filter((n) => n.endsWith('.sql'))
    .flatMap((n) => [
      ...readFileSync(join(migrations, n), 'utf8').matchAll(
        /delete from public\.coins where coin_id = '([a-z0-9-]+)'/g,
      ),
    ])
    .map((m) => m[1]),
)

// Cryptos du catalogue de départ : ('bitcoin', 'BTC', 'Bitcoin', '{"Réserve de valeur"}')
const rows = [...seed.matchAll(/\('([a-z0-9-]+)', '[A-Z]+', '[^']+', '\{([^}]*)\}'\)/g)].map(
  (m) => ({
    id: m[1],
    categories: [...m[2].matchAll(/"([^"]+)"/g)].map((c) => c[1]),
  }),
)

describe('lexique', () => {
  it('lit bien les 9 cryptos de départ dans la migration', () => {
    expect(rows.map((r) => r.id)).toEqual([
      'bitcoin',
      'ethereum',
      'solana',
      'binancecoin',
      'ripple',
      'cardano',
      'tether',
      'tron',
      'dogecoin',
    ])
  })

  it('voit le retrait de Tether', () => {
    expect([...removed]).toEqual(['tether'])
  })

  it('a une fiche complète pour chaque crypto du catalogue, et aucune pour une crypto retirée', () => {
    for (const id of removed) expect(PROFILES[id], id).toBeUndefined()
    for (const { id } of rows.filter((r) => !removed.has(r.id))) {
      const p = PROFILES[id]
      expect(p, id).toBeDefined()
      for (const text of [p.founders, p.idea, p.strength, p.risk, p.btcCorrelation]) {
        expect(text.trim().length, id).toBeGreaterThan(0)
      }
      expect(p.created, id).toBeGreaterThan(2008)
    }
  })

  it('décrit chaque famille utilisée par le catalogue (migrations comprises)', () => {
    const names = new Set(FAMILIES.map((f) => f.name))
    const used = new Set(rows.flatMap((r) => r.categories))
    // la migration « Mes coins » range Tether dans les stablecoins
    if (hidden.includes('"Stablecoins"')) used.add('Stablecoins')
    expect(used.size).toBeGreaterThan(3)
    for (const c of used) expect(names.has(c), c).toBe(true)
  })

  it('n’a pas de doublon de terme ni de famille', () => {
    expect(new Set(TERMS.map((t) => t.term)).size).toBe(TERMS.length)
    expect(new Set(FAMILIES.map((f) => f.name)).size).toBe(FAMILIES.length)
  })
})

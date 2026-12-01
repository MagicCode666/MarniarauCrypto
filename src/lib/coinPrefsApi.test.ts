import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: string[] = []
let result: { data?: unknown; error: { code?: string } | null } = { data: [], error: null }

// Imite le client Supabase : chaque étape de la chaîne est enregistrée, la fin renvoie `result`
vi.mock('./supabase', () => {
  const chain =
    (name: string) =>
    (...args: unknown[]) => {
      calls.push(`${name}(${args.map((a) => JSON.stringify(a)).join(',')})`)
      return builder
    }
  const builder: Record<string, unknown> = {
    select: chain('select'),
    insert: chain('insert'),
    delete: chain('delete'),
    eq: chain('eq'),
    then: (resolve: (v: unknown) => unknown) => resolve(result),
  }
  return { supabase: { from: chain('from') } }
})

import { loadHiddenCoins, setCoinHidden } from './coinPrefsApi'

describe('coinPrefsApi', () => {
  beforeEach(() => {
    calls.length = 0
    result = { data: [], error: null }
  })

  it('lit les identifiants des cryptos masquées', async () => {
    result = { data: [{ coin_id: 'tron' }, { coin_id: 'dogecoin' }], error: null }
    expect(await loadHiddenCoins()).toEqual(['tron', 'dogecoin'])
    expect(calls).toEqual(['from("hidden_coins")', 'select("coin_id")'])
  })

  it('propage une erreur de lecture', async () => {
    result = { error: { code: '42501' } }
    await expect(loadHiddenCoins()).rejects.toEqual({ code: '42501' })
  })

  it('masque en insérant la seule crypto, réaffiche en supprimant la ligne', async () => {
    await setCoinHidden('tron', true)
    expect(calls).toEqual(['from("hidden_coins")', 'insert({"coin_id":"tron"})'])
    calls.length = 0
    await setCoinHidden('tron', false)
    expect(calls).toEqual(['from("hidden_coins")', 'delete()', 'eq("coin_id","tron")'])
  })

  it('accepte « déjà masquée » (autre appareil) mais propage les autres erreurs', async () => {
    result = { error: { code: '23505' } }
    await expect(setCoinHidden('tron', true)).resolves.toBeUndefined()
    result = { error: { code: '42501' } }
    await expect(setCoinHidden('tron', true)).rejects.toEqual({ code: '42501' })
  })
})

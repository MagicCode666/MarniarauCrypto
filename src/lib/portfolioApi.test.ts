import { beforeEach, describe, expect, it, vi } from 'vitest'

let rpcResult: { data: unknown; error: null } = { data: [], error: null }
let tableResult: { data: unknown; error: null } = { data: [], error: null }

// Imite le client Supabase : les appels renvoient le résultat configuré par chaque test
vi.mock('./supabase', () => {
  const table: Record<string, unknown> = {}
  for (const m of ['select', 'eq', 'order']) table[m] = () => table
  table.then = (resolve: (v: unknown) => unknown) => resolve(tableResult)
  return { supabase: { rpc: () => Promise.resolve(rpcResult), from: () => table } }
})

import { listInvitations, listPortfolios, loadMembers, toTransaction } from './portfolioApi'

const tx = {
  id: 1,
  user_id: 'u1',
  coin_id: 'bitcoin',
  side: 'buy',
  quantity: 1,
  price_eur: 100,
  fee_eur: 0.5,
  total_eur: 100.5,
  note: null,
  created_at: '2026-12-01T10:00:00Z',
}

const portfolio = {
  id: 'p1',
  name: 'Perso',
  kind: 'personal',
  role: 'owner',
  initial_cash: '10000',
  fee_rate: '0.005',
  member_count: 1,
}

describe('valeurs venant de la base', () => {
  beforeEach(() => {
    rpcResult = { data: [], error: null }
    tableResult = { data: [], error: null }
  })

  it('convertit une transaction', () => {
    expect(toTransaction(tx)).toMatchObject({ side: 'buy', coinId: 'bitcoin', totalEur: 100.5 })
    expect(toTransaction({ ...tx, side: 'sell' }).side).toBe('sell')
  })

  it('refuse un sens de transaction inconnu plutôt que de le croire', () => {
    expect(() => toTransaction({ ...tx, side: 'swap' })).toThrow(/sens de la transaction/)
  })

  it('lit les portefeuilles et refuse un type ou un rôle inconnu', async () => {
    rpcResult = { data: [portfolio], error: null }
    expect(await listPortfolios()).toEqual([
      {
        id: 'p1',
        name: 'Perso',
        kind: 'personal',
        role: 'owner',
        initialCash: 10000,
        feeRate: 0.005,
        memberCount: 1,
      },
    ])
    rpcResult = { data: [{ ...portfolio, kind: 'public' }], error: null }
    await expect(listPortfolios()).rejects.toThrow(/type de portefeuille/)
    rpcResult = { data: [{ ...portfolio, role: 'admin' }], error: null }
    await expect(listPortfolios()).rejects.toThrow(/rôle/)
  })

  it('lit les membres et refuse un rôle inconnu', async () => {
    rpcResult = { data: [{ user_id: 'u1', pseudo: 'Nico', role: 'editor' }], error: null }
    expect(await loadMembers('p1')).toEqual([{ userId: 'u1', pseudo: 'Nico', role: 'editor' }])
    rpcResult = { data: [{ user_id: 'u1', pseudo: 'Nico', role: 'root' }], error: null }
    await expect(loadMembers('p1')).rejects.toThrow(/rôle/)
  })

  it('lit les invitations : seuls éditeur et lecteur sont possibles', async () => {
    const inv = {
      id: 'i1',
      role: 'viewer',
      created_at: 'a',
      expires_at: 'b',
      used_at: null,
      revoked_at: null,
    }
    tableResult = { data: [inv], error: null }
    expect((await listInvitations('p1'))[0].role).toBe('viewer')
    tableResult = { data: [{ ...inv, role: 'owner' }], error: null }
    await expect(listInvitations('p1')).rejects.toThrow(/rôle de l’invitation/)
  })
})

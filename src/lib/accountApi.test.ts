import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: string[] = []
const state = {
  signIn: { error: null as unknown },
  rpc: { data: [] as unknown, error: null as unknown },
}

vi.mock('./supabase', () => ({
  supabase: {
    auth: {
      signInWithPassword: (creds: { email: string; password: string }) => {
        calls.push(`signIn:${creds.email}:${creds.password}`)
        return Promise.resolve(state.signIn)
      },
      signOut: (opts: unknown) => {
        calls.push(`signOut:${JSON.stringify(opts)}`)
        return Promise.resolve({ error: null })
      },
    },
    rpc: (name: string) => {
      calls.push(`rpc:${name}`)
      return Promise.resolve(state.rpc)
    },
  },
}))

import { deleteMyAccount, loadDeletionBlockers, WrongPasswordError } from './accountApi'

describe('accountApi', () => {
  beforeEach(() => {
    calls.length = 0
    state.signIn = { error: null }
    state.rpc = { data: [], error: null }
  })

  it('liste les portefeuilles qui bloquent la suppression', async () => {
    state.rpc = {
      data: [{ portfolio_id: 'p1', name: 'Famille', member_count: '3' }],
      error: null,
    }
    expect(await loadDeletionBlockers()).toEqual([
      { portfolioId: 'p1', name: 'Famille', memberCount: 3 },
    ])
    expect(calls).toEqual(['rpc:account_deletion_blockers'])
  })

  it('vérifie le mot de passe, supprime, puis ferme la session locale', async () => {
    await deleteMyAccount('nico@example.org', 'secret')
    expect(calls).toEqual([
      'signIn:nico@example.org:secret',
      'rpc:delete_my_account',
      'signOut:{"scope":"local"}',
    ])
  })

  it('ne supprime rien si le mot de passe est faux', async () => {
    state.signIn = { error: { message: 'Invalid login credentials' } }
    await expect(deleteMyAccount('nico@example.org', 'faux')).rejects.toBeInstanceOf(
      WrongPasswordError,
    )
    expect(calls).toEqual(['signIn:nico@example.org:faux'])
  })

  it('propage l’erreur de la base sans fermer la session', async () => {
    state.rpc = { data: null, error: { message: 'Archive d’abord tes portefeuilles' } }
    await expect(deleteMyAccount('nico@example.org', 'secret')).rejects.toEqual({
      message: 'Archive d’abord tes portefeuilles',
    })
    expect(calls).not.toContain('signOut:{"scope":"local"}')
  })
})

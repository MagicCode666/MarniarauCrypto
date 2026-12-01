import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../lib/supabase', () => ({ supabase: {} }))
vi.mock('../auth/AuthProvider', () => ({
  useAuth: () => ({ session: { user: { id: 'u1' } }, loading: false }),
}))
const load = vi.fn()
const save = vi.fn()
vi.mock('../lib/coinPrefsApi', () => ({
  loadHiddenCoins: () => load(),
  setCoinHidden: (...args: unknown[]) => save(...args),
}))

import { useCoinPrefs } from '../hooks/useHiddenCoins'
import { CoinPrefsProvider } from './CoinPrefsProvider'

const wrapper = ({ children }: { children: ReactNode }) => (
  <CoinPrefsProvider>{children}</CoinPrefsProvider>
)

describe('CoinPrefsProvider', () => {
  beforeEach(() => {
    load.mockReset()
    save.mockReset()
  })

  it('charge les cryptos masquées du compte', async () => {
    load.mockResolvedValue(['dogecoin'])
    const { result } = renderHook(() => useCoinPrefs(), { wrapper })
    await waitFor(() => expect(result.current.hidden.has('dogecoin')).toBe(true))
  })

  it('met à jour la liste après un enregistrement réussi', async () => {
    load.mockResolvedValue([])
    save.mockResolvedValue(undefined)
    const { result } = renderHook(() => useCoinPrefs(), { wrapper })
    await act(() => result.current.setHidden('tron', true))
    expect(save).toHaveBeenCalledWith('tron', true)
    expect(result.current.hidden.has('tron')).toBe(true)
    await act(() => result.current.setHidden('tron', false))
    expect(result.current.hidden.has('tron')).toBe(false)
  })

  it('ne change rien si l’enregistrement échoue', async () => {
    load.mockResolvedValue([])
    save.mockRejectedValue(new Error('réseau'))
    const { result } = renderHook(() => useCoinPrefs(), { wrapper })
    await expect(act(() => result.current.setHidden('tron', true))).rejects.toThrow('réseau')
    expect(result.current.hidden.has('tron')).toBe(false)
  })

  it('affiche tout si la lecture échoue', async () => {
    load.mockRejectedValue(new Error('réseau'))
    const { result } = renderHook(() => useCoinPrefs(), { wrapper })
    await waitFor(() => expect(load).toHaveBeenCalled())
    expect(result.current.hidden.size).toBe(0)
  })
})

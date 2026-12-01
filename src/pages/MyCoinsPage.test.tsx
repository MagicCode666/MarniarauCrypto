import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CoinPrefsContext } from '../hooks/useHiddenCoins'
import type { CoinView } from '../lib/market'

vi.mock('../lib/supabase', () => ({ supabase: {} }))

import { MyCoinsPage } from './MyCoinsPage'

const coin = (id: string, name: string, categories: string[] = []): CoinView => ({
  coinId: id,
  symbol: name.slice(0, 3).toUpperCase(),
  name,
  categories,
  priceEur: 100,
  change24hPct: 0,
  marketCapEur: 1,
  volume24hEur: 1,
  updatedAt: new Date().toISOString(),
  recent: [],
})

function renderPage(hidden: string[], setHidden = vi.fn().mockResolvedValue(undefined)) {
  const state = {
    status: 'ready' as const,
    market: {
      coins: [coin('bitcoin', 'Bitcoin', ['Réserve de valeur']), coin('dogecoin', 'Dogecoin')],
      updatedAt: new Date().toISOString(),
    },
  }
  render(
    <CoinPrefsContext.Provider value={{ hidden: new Set(hidden), setHidden }}>
      <MemoryRouter initialEntries={['/mes-coins']}>
        <Routes>
          <Route element={<Outlet context={state} />}>
            <Route path="mes-coins" element={<MyCoinsPage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </CoinPrefsContext.Provider>,
  )
  return setHidden
}

describe('MyCoinsPage', () => {
  it('liste le catalogue, les familles en texte et le décompte', () => {
    renderPage(['dogecoin'])
    expect(screen.getByText('Bitcoin')).toBeTruthy()
    expect(screen.getByText('Réserve de valeur')).toBeTruthy()
    expect(document.body.textContent).toContain('1 affichée sur 2')
    expect(screen.getByRole('button', { name: 'Masquer Bitcoin' }).textContent).toContain(
      'Affichée',
    )
    expect(screen.getByRole('button', { name: 'Afficher Dogecoin' }).textContent).toContain(
      'Masquée',
    )
  })

  it('masque une crypto', async () => {
    const setHidden = renderPage([])
    fireEvent.click(screen.getByRole('button', { name: 'Masquer Dogecoin' }))
    await waitFor(() => expect(setHidden).toHaveBeenCalledWith('dogecoin', true))
  })

  it('réaffiche une crypto masquée', async () => {
    const setHidden = renderPage(['dogecoin'])
    fireEvent.click(screen.getByRole('button', { name: 'Afficher Dogecoin' }))
    await waitFor(() => expect(setHidden).toHaveBeenCalledWith('dogecoin', false))
  })

  it('refuse de masquer la dernière crypto affichée', () => {
    const setHidden = renderPage(['dogecoin'])
    fireEvent.click(screen.getByRole('button', { name: 'Masquer Bitcoin' }))
    expect(setHidden).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toContain('au moins une crypto')
  })

  it('signale un enregistrement qui échoue', async () => {
    renderPage([], vi.fn().mockRejectedValue(new Error('réseau')))
    fireEvent.click(screen.getByRole('button', { name: 'Masquer Dogecoin' }))
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain('Impossible d’enregistrer'),
    )
  })
})

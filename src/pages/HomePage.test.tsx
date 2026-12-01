import { render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { CoinPrefsContext } from '../hooks/useHiddenCoins'
import type { CoinView } from '../lib/market'

vi.mock('../lib/supabase', () => ({ supabase: {} }))

import { HomePage } from './HomePage'

const coin = (id: string, name: string): CoinView => ({
  coinId: id,
  symbol: name.slice(0, 3).toUpperCase(),
  name,
  categories: [],
  priceEur: 100,
  change24hPct: 0,
  marketCapEur: 1,
  volume24hEur: 1,
  updatedAt: new Date().toISOString(),
  recent: [1, 2, 3],
})

function renderPage(hidden: string[]) {
  const state = {
    status: 'ready' as const,
    market: {
      coins: [coin('bitcoin', 'Bitcoin'), coin('dogecoin', 'Dogecoin')],
      updatedAt: new Date().toISOString(),
    },
  }
  render(
    <CoinPrefsContext.Provider
      value={{ hidden: new Set(hidden), setHidden: () => Promise.resolve() }}
    >
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route element={<Outlet context={state} />}>
            <Route index element={<HomePage />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </CoinPrefsContext.Provider>,
  )
}

describe('HomePage et « Mes coins »', () => {
  it('montre toutes les cryptos tant que rien n’est masqué', () => {
    renderPage([])
    expect(screen.getByText('Bitcoin')).toBeTruthy()
    expect(screen.getByText('Dogecoin')).toBeTruthy()
  })

  it('n’affiche pas les cryptos masquées', () => {
    renderPage(['dogecoin'])
    expect(screen.getByText('Bitcoin')).toBeTruthy()
    expect(screen.queryByText('Dogecoin')).toBeNull()
  })

  it('renvoie vers « Mes coins » si tout est masqué', () => {
    renderPage(['bitcoin', 'dogecoin'])
    expect(screen.queryByText('Bitcoin')).toBeNull()
    const link = screen.getByRole('link', { name: 'Mes coins' })
    expect(link.getAttribute('href')).toBe('/mes-coins')
  })
})

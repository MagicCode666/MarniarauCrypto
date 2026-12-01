import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { CoinView } from '../lib/market'
import { LexiconPage } from './LexiconPage'

const coin = (id: string, name: string): CoinView => ({
  coinId: id,
  symbol: name.slice(0, 3).toUpperCase(),
  name,
  categories: ['Memecoins'],
  priceEur: 1,
  change24hPct: 0,
  marketCapEur: 1,
  volume24hEur: 1,
  updatedAt: new Date().toISOString(),
  recent: [],
})

function renderPage() {
  const state = {
    status: 'ready' as const,
    market: {
      coins: [coin('dogecoin', 'Dogecoin'), coin('nouvelle-crypto', 'Nouvelle')],
      updatedAt: new Date().toISOString(),
    },
  }
  render(
    <MemoryRouter initialEntries={['/lexique']}>
      <Routes>
        <Route element={<Outlet context={state} />}>
          <Route path="lexique" element={<LexiconPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

describe('LexiconPage', () => {
  it('affiche d’abord les indicateurs', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: /RSI/ })).toBeTruthy()
    expect(screen.getByRole('heading', { name: /Golden Cross/ })).toBeTruthy()
    expect(screen.queryByText('Fiches par crypto')).toBeNull()
  })

  it('montre les familles et les fiches des cryptos du catalogue', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Cryptos & familles' }))
    expect(screen.getByRole('heading', { name: /Stablecoins/ })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Dogecoin' })).toBeTruthy()
    expect(document.body.textContent).toContain('Billy Markus')
  })

  it('renvoie vers CoinGecko pour une crypto sans fiche', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Cryptos & familles' }))
    expect(document.body.textContent).toContain('Fiche détaillée non disponible')
    const link = screen.getByRole('link', { name: /Consulte CoinGecko/ })
    expect(link.getAttribute('href')).toContain('nouvelle-crypto')
  })
})

import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HistoryState } from '../hooks/useHistory'
import type { CoinView } from '../lib/market'

vi.mock('../lib/supabase', () => ({ supabase: {} }))
const historyMock = vi.fn<() => HistoryState>()
vi.mock('../hooks/useHistory', () => ({ useHistory: () => historyMock() }))

import { BacktestPage } from './BacktestPage'

const coin: CoinView = {
  coinId: 'bitcoin',
  symbol: 'BTC',
  name: 'Bitcoin',
  categories: [],
  priceEur: 100,
  change24hPct: 0,
  marketCapEur: 1,
  volume24hEur: 1,
  updatedAt: new Date().toISOString(),
  recent: [],
}

function points(closes: number[]) {
  const t0 = Date.UTC(2026, 0, 1)
  return closes.map((close, i) => ({
    day: new Date(t0 + i * 86400000).toISOString().slice(0, 10),
    close,
  }))
}

function renderPage() {
  const state = {
    status: 'ready' as const,
    market: { coins: [coin], updatedAt: new Date().toISOString() },
  }
  return render(
    <MemoryRouter initialEntries={['/backtest']}>
      <Routes>
        <Route element={<Outlet context={state} />}>
          <Route path="backtest" element={<BacktestPage />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )
}

// Chute puis remontée : un achat puis une vente avec la stratégie RSI
const closes = [
  ...Array.from({ length: 20 }, (_, i) => 100 - i * 2),
  ...Array.from({ length: 25 }, (_, i) => 62 + i * 3),
]

describe('BacktestPage', () => {
  beforeEach(() => historyMock.mockReset())

  it('affiche le disclaimer et attend l’historique avant d’autoriser le lancement', () => {
    historyMock.mockReturnValue({ status: 'loading' })
    renderPage()
    expect(screen.getByText(/outil éducatif/)).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: /Chargement des prix/ }) as HTMLButtonElement).disabled,
    ).toBe(true)
  })

  it('signale un historique indisponible', () => {
    historyMock.mockReturnValue({ status: 'error' })
    renderPage()
    expect(screen.getByRole('alert').textContent).toContain('Historique indisponible')
  })

  it('lance le backtest et montre métriques, graphique et opérations', () => {
    historyMock.mockReturnValue({ status: 'ready', points: points(closes) })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le backtest' }))
    const result = screen.getByRole('region', { name: 'Résultat du backtest' })
    expect(result.textContent).toContain('Bitcoin')
    expect(result.textContent).toContain('Rendement de la stratégie')
    expect(result.textContent).toContain('Ventes gagnantes')
    expect(result.textContent).toContain('1 sur 1')
    const table = screen.getByRole('table')
    expect(within(table).getByText('▲ Achat')).toBeTruthy()
    expect(within(table).getByText('▼ Vente')).toBeTruthy()
    expect(screen.getByRole('img', { name: /Valeur du portefeuille/ })).toBeTruthy()
  })

  it('explique l’absence de signal sans inventer d’opération', () => {
    historyMock.mockReturnValue({
      status: 'ready',
      points: points(Array.from({ length: 40 }, (_, i) => 100 + (i % 2))),
    })
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le backtest' }))
    expect(screen.getByText(/Aucun signal sur cette période/)).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('refuse un capital invalide avec un message lisible', () => {
    historyMock.mockReturnValue({ status: 'ready', points: points(closes) })
    renderPage()
    fireEvent.change(screen.getByLabelText(/Capital de départ/), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le backtest' }))
    expect(screen.getByRole('alert').textContent).toContain('capital de départ')
  })

  it('refuse une date de début postérieure à la date de fin', () => {
    historyMock.mockReturnValue({ status: 'ready', points: points(closes) })
    renderPage()
    fireEvent.change(screen.getByLabelText('Date de fin'), { target: { value: '2026-01-10' } })
    fireEvent.change(screen.getByLabelText('Date de début'), { target: { value: '2026-02-01' } })
    fireEvent.click(screen.getByRole('button', { name: 'Lancer le backtest' }))
    expect(screen.getByRole('alert').textContent).toContain('trop courte')
  })
})

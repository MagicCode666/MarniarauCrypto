import { render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { HistoryState } from '../hooks/useHistory'

const historyMock = vi.fn<() => HistoryState>()
vi.mock('../hooks/useHistory', () => ({ useHistory: () => historyMock() }))

import { SignalHistorySection } from './SignalHistorySection'

function points(closes: number[]) {
  const t0 = Date.UTC(2026, 0, 1)
  return closes.map((close, i) => ({
    day: new Date(t0 + i * 86400000).toISOString().slice(0, 10),
    close,
  }))
}

const wave = Array.from(
  { length: 200 },
  (_, i) => 50 + 15 * Math.sin(i / 8) + 6 * Math.sin(i / 2.1),
)

describe('SignalHistorySection', () => {
  it('montre chaque niveau, la référence, le niveau actuel et le graphique des passages', () => {
    historyMock.mockReturnValue({ status: 'ready', points: points(wave) })
    render(<SignalHistorySection coinId="bitcoin" current="buy" />)
    const section = screen.getByRole('region', { name: 'Ce signal par le passé' })
    const rows = within(section).getAllByRole('row').slice(1)
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      '▲▲ Fort signal haussier',
      '▲ Signal haussier(actuel)',
      '─ Neutre',
      '▼ Signal baissier',
      '▼▼ Fort signal baissier',
      'Tous les jours (référence)',
    ])
    expect(
      within(section)
        .getAllByRole('columnheader')
        .map((c) => c.textContent),
    ).toEqual(['Niveau', 'Jours', 'À 7 jours', 'À 30 jours'])
    expect(within(section).getByRole('img', { name: /passages en signal haussier/ })).toBeTruthy()
    expect(section.textContent).toContain('ne prédisent rien')
  })

  it('dit quand l’historique est trop court au lieu d’afficher un tableau vide', () => {
    historyMock.mockReturnValue({ status: 'ready', points: points(wave.slice(0, 20)) })
    render(<SignalHistorySection coinId="bitcoin" current="neutral" />)
    expect(screen.getByText(/Pas encore assez d’historique/)).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('signale un historique indisponible', () => {
    historyMock.mockReturnValue({ status: 'error' })
    render(<SignalHistorySection coinId="bitcoin" current="neutral" />)
    expect(screen.getByRole('alert').textContent).toContain('indisponible')
  })
})

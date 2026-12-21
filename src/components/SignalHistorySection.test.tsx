import { fireEvent, render, screen, within } from '@testing-library/react'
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
      '▲▲\u00a0Fort haussier',
      '▲\u00a0Haussieractuel',
      '─\u00a0Neutre',
      '▼\u00a0Baissier',
      '▼▼\u00a0Fort baissier',
      'Tous les jours',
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

  it('sans 200 jours : pas de filtre de tendance ni de moyenne, mais une explication', () => {
    historyMock.mockReturnValue({ status: 'ready', points: points(wave.slice(0, 150)) })
    render(<SignalHistorySection coinId="bitcoin" current="neutral" />)
    expect(screen.queryByRole('group', { name: 'Tendance de fond' })).toBeNull()
    expect(screen.queryByTestId('sma-line')).toBeNull()
    expect(screen.getByText(/apparaîtra quand l’historique dépassera 200/)).toBeTruthy()
  })

  it('filtre les statistiques selon la tendance de fond et trace la moyenne 200 jours', () => {
    const year = Array.from(
      { length: 365 },
      (_, i) => 100 + 30 * Math.sin(i / 30) + 8 * Math.sin(i / 2.7) + 4 * Math.cos(i / 1.3),
    )
    historyMock.mockReturnValue({ status: 'ready', points: points(year) })
    render(<SignalHistorySection coinId="bitcoin" current="neutral" />)
    const section = screen.getByRole('region', { name: 'Ce signal par le passé' })
    expect(within(section).getByTestId('sma-line')).toBeTruthy()
    expect(section.textContent).toContain('┄ moyenne 200 jours')
    const group = within(section).getByRole('group', { name: 'Tendance de fond' })
    const [all, above, below] = within(group).getAllByRole('button')
    expect(all.getAttribute('aria-pressed')).toBe('true')
    const n = (b: HTMLElement) => Number(/\((\d+) j\)/.exec(b.textContent ?? '')?.[1])
    expect(n(above)).toBeGreaterThan(0)
    expect(n(below)).toBeGreaterThan(0)

    const reference = () => within(section).getAllByRole('row').at(-1) as HTMLElement
    const days = () => Number(within(reference()).getAllByRole('cell')[0].textContent)
    const total = days()
    fireEvent.click(above)
    expect(above.getAttribute('aria-pressed')).toBe('true')
    expect(within(reference()).getByRole('rowheader').textContent).toBe('Tous ces jours')
    expect(days()).toBe(n(above))
    expect(section.textContent).toContain('au-dessus de sa moyenne 200')
    fireEvent.click(below)
    expect(days()).toBe(n(below))
    expect(n(above) + n(below)).toBeLessThan(total)
    fireEvent.click(all)
    expect(days()).toBe(total)
    expect(within(reference()).getByRole('rowheader').textContent).toBe('Tous les jours')
  })
})

import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./lib/supabase', () => ({ supabase: { auth: { signOut: vi.fn() } } }))
const useAuth = vi.fn()
vi.mock('./auth/AuthProvider', () => ({ useAuth: () => useAuth() }))
vi.mock('./hooks/usePseudo', () => ({
  usePseudo: () => ({ pseudo: 'Nico', userId: 'u1', reload: vi.fn() }),
}))
vi.mock('./hooks/usePortfolio', () => ({ SELECTED_KEY: 'marniarau:portfolio' }))
vi.mock('./components/CoinPrefsProvider', () => ({
  CoinPrefsProvider: ({ children }: { children: unknown }) => children,
}))
const closes = vi.fn()
vi.mock('./hooks/useCloses', () => ({ useCloses: () => closes() }))
const useMarket = vi.fn()
vi.mock('./hooks/useMarket', () => ({ useMarket: () => useMarket() }))

import { AppRoutes } from './App'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

const bitcoin = {
  coinId: 'bitcoin',
  symbol: 'BTC',
  name: 'Bitcoin',
  categories: ['Réserve de valeur'],
  priceEur: 55463,
  change24hPct: 0.94,
  marketCapEur: 1.1e12,
  volume24hEur: 2.9e10,
  updatedAt: new Date().toISOString(),
  recent: [50000, 52000, 55463],
}

describe('routes', () => {
  beforeEach(() => sessionStorage.clear())
  beforeEach(() =>
    closes.mockReturnValue({ bitcoin: Array.from({ length: 60 }, (_, i) => 10 + i) }),
  )

  it('envoie un visiteur non connecté vers la connexion', () => {
    useAuth.mockReturnValue({ session: null, loading: false })
    renderAt('/')
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeTruthy()
  })

  it('affiche les prix avec symbole de tendance et l’avertissement éducatif', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    useMarket.mockReturnValue({
      status: 'ready',
      market: { coins: [bitcoin], updatedAt: bitcoin.updatedAt },
    })
    renderAt('/')
    expect(screen.getByText('Bitcoin')).toBeTruthy()
    expect(screen.getByText('▲ +0,94 %')).toBeTruthy()
    expect(screen.getByText(/outil éducatif/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'CoinGecko' })).toBeTruthy()
    expect(screen.queryByText(/Données anciennes/)).toBeNull()
  })

  it('propose les onglets Prix et Signaux et affiche l’écran Signaux', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    useMarket.mockReturnValue({
      status: 'ready',
      market: { coins: [bitcoin], updatedAt: bitcoin.updatedAt },
    })
    renderAt('/signaux')
    expect(screen.getByRole('link', { name: 'Prix' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Signaux' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('columnheader', { name: /^Signal/ })).toBeTruthy()
  })

  it('renvoie un visiteur non connecté de /signaux vers la connexion', () => {
    useAuth.mockReturnValue({ session: null, loading: false })
    renderAt('/signaux')
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeTruthy()
  })

  it('signale des données anciennes quand la collecte est arrêtée', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    const old = new Date(Date.now() - 2 * 3600_000).toISOString()
    useMarket.mockReturnValue({
      status: 'ready',
      market: { coins: [{ ...bitcoin, updatedAt: old }], updatedAt: old },
    })
    renderAt('/')
    expect(screen.getByText(/Données anciennes/)).toBeTruthy()
  })

  it('garde les dernières valeurs et prévient quand l’actualisation échoue', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    useMarket.mockReturnValue({
      status: 'error',
      market: { coins: [bitcoin], updatedAt: bitcoin.updatedAt },
    })
    renderAt('/')
    expect(screen.getByText('Bitcoin')).toBeTruthy()
    expect(screen.getByText(/Actualisation impossible/)).toBeTruthy()
  })
  it('lien d’invitation ouvert sans être connecté : le code est gardé et la connexion proposée', () => {
    useAuth.mockReturnValue({ session: null, loading: false })
    renderAt('/rejoindre?code=abc123')
    expect(screen.getByRole('button', { name: 'Se connecter' })).toBeTruthy()
    expect(sessionStorage.getItem('marniarau:join-code')).toBe('abc123')
  })

  it('après la connexion, un code gardé propose de rejoindre, sans rejoindre automatiquement', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    useMarket.mockReturnValue({ status: 'ready', market: { coins: [], updatedAt: null } })
    sessionStorage.setItem('marniarau:join-code', 'garde42')
    renderAt('/')
    expect(screen.getByRole('heading', { name: 'Rejoindre un portefeuille partagé' })).toBeTruthy()
    expect((screen.getByLabelText(/Code d’invitation/) as HTMLInputElement).value).toBe('garde42')
  })

  it('affiche le pseudo dans l’en-tête et propose de le modifier', () => {
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    useMarket.mockReturnValue({ status: 'ready', market: { coins: [], updatedAt: null } })
    renderAt('/')
    expect(screen.getByRole('button', { name: 'Nico' })).toBeTruthy()
  })
})

describe('navigation mobile', () => {
  const realMatchMedia = window.matchMedia
  const signOut = vi.fn()
  beforeEach(() => {
    window.matchMedia = (query: string) =>
      ({
        ...realMatchMedia(query),
        matches: query.includes('max-width') || query.includes('dark'),
      }) as MediaQueryList
    useAuth.mockReturnValue({ session: { user: { id: 'u1' } }, loading: false })
    useMarket.mockReturnValue({
      status: 'ready',
      market: { coins: [bitcoin], updatedAt: bitcoin.updatedAt },
    })
    closes.mockReturnValue({ bitcoin: Array.from({ length: 60 }, (_, i) => 10 + i) })
  })
  afterEach(() => {
    window.matchMedia = realMatchMedia
    signOut.mockReset()
  })

  it('barre du bas : Marché actif sur Signaux, avec le sélecteur Prix | Signaux', () => {
    renderAt('/signaux')
    const bar = screen.getByRole('navigation', { name: 'Sections' })
    const links = within(bar).getAllByRole('link')
    expect(links.map((l) => l.textContent)).toEqual([
      'Marché',
      'Portefeuille',
      'Backtest',
      'Mes coins',
    ])
    expect(within(bar).getByRole('link', { name: 'Marché' }).getAttribute('aria-current')).toBe(
      'page',
    )
    const market = screen.getByRole('navigation', { name: 'Marché' })
    expect(within(market).getByRole('link', { name: 'Signaux' }).getAttribute('aria-current')).toBe(
      'page',
    )
    // L'en-tête ne porte plus les boutons de compte.
    expect(screen.queryByRole('button', { name: 'Nico' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Se déconnecter' })).toBeNull()
  })

  it('le sélecteur Prix | Signaux n’apparaît que dans le Marché', () => {
    renderAt('/backtest')
    expect(screen.queryByRole('navigation', { name: 'Marché' })).toBeNull()
    const bar = screen.getByRole('navigation', { name: 'Sections' })
    expect(within(bar).getByRole('link', { name: 'Backtest' }).getAttribute('aria-current')).toBe(
      'page',
    )
    expect(
      within(bar).getByRole('link', { name: 'Marché' }).getAttribute('aria-current'),
    ).toBeNull()
  })

  it('« Plus » ouvre Lexique, pseudo et déconnexion, et se ferme par Échap', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('button', { name: 'Plus' }))
    const sheet = screen.getByRole('dialog', { name: 'Plus' })
    expect(within(sheet).getByRole('link', { name: 'Lexique' })).toBeTruthy()
    expect(within(sheet).getByRole('button', { name: /Mon pseudo/ })).toBeTruthy()
    expect(within(sheet).getByRole('button', { name: 'Se déconnecter' })).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: 'Plus' })).toBeNull()
  })

  it('« Plus » → Lexique affiche le lexique et ferme le panneau', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('button', { name: 'Plus' }))
    fireEvent.click(screen.getByRole('link', { name: 'Lexique' }))
    expect(screen.queryByRole('dialog', { name: 'Plus' })).toBeNull()
    expect(screen.getByText('Lexique', { selector: 'p' })).toBeTruthy()
  })

  it('« Plus » → Mon pseudo ouvre la fenêtre du pseudo', () => {
    renderAt('/')
    fireEvent.click(screen.getByRole('button', { name: 'Plus' }))
    fireEvent.click(screen.getByRole('button', { name: /Mon pseudo/ }))
    expect(screen.queryByRole('dialog', { name: 'Plus' })).toBeNull()
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})

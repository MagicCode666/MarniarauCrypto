import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { CategoryTags } from '../components/CategoryTags'
import { MarketStatus } from '../components/MarketStatus'
import { useCoinPrefs } from '../hooks/useHiddenCoins'
import type { MarketState } from '../hooks/useMarket'
import { formatEur } from '../lib/format'

/** Écran « Mes coins » : le catalogue commun, et ce que chacun choisit d'afficher dans ses écrans. */
export function MyCoinsPage() {
  const state = useOutletContext<MarketState>()
  const { hidden, setHidden } = useCoinPrefs()
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const coins = state.market?.coins ?? []
  const shown = coins.filter((c) => !hidden.has(c.coinId)).length

  async function toggle(coinId: string, name: string, hide: boolean) {
    if (hide && shown <= 1) {
      setMessage('Garde au moins une crypto affichée.')
      return
    }
    setBusy(coinId)
    setMessage(null)
    try {
      await setHidden(coinId, hide)
    } catch {
      setMessage(`Impossible d’enregistrer ton choix pour ${name}. Réessaie dans un instant.`)
    } finally {
      setBusy(null)
    }
  }

  return (
    <main className="flex flex-col gap-5">
      <MarketStatus state={state} />
      <p className="text-sm text-muted">
        Choisis les cryptos que tu veux voir dans Prix, Signaux, Backtest et les achats du
        portefeuille. Ce choix est personnel : les autres membres ne le voient pas. Une position
        déjà achetée reste visible dans ton portefeuille même si tu masques la crypto.
      </p>

      <h2 className="text-lg font-semibold">
        Cryptos suivies{' '}
        <span className="text-sm font-normal text-muted">
          ({shown} affichée{shown > 1 ? 's' : ''} sur {coins.length})
        </span>
      </h2>

      {message && (
        <p role="alert" className="rounded-lg border border-line bg-surface p-3 text-sm text-down">
          {message}
        </p>
      )}

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {coins.map((coin) => {
          const isHidden = hidden.has(coin.coinId)
          return (
            <li
              key={coin.coinId}
              className={`flex flex-col gap-3 rounded-lg border border-line bg-surface p-4 ${isHidden ? 'opacity-70' : ''}`}
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-semibold">{coin.name}</span>
                <span className="text-xs text-muted">{coin.symbol}</span>
              </div>
              <span className="text-sm text-muted">
                {coin.priceEur === null ? '—' : formatEur(coin.priceEur)}
              </span>
              <CategoryTags names={coin.categories} />
              <button
                type="button"
                disabled={busy === coin.coinId}
                aria-pressed={!isHidden}
                aria-label={`${isHidden ? 'Afficher' : 'Masquer'} ${coin.name}`}
                onClick={() => void toggle(coin.coinId, coin.name, !isHidden)}
                className="mt-auto rounded border border-line px-3 py-1.5 text-sm disabled:opacity-50"
              >
                {isHidden ? '○ Masquée · Afficher' : '● Affichée · Masquer'}
              </button>
            </li>
          )
        })}
      </ul>

      <p className="border-t border-line pt-4 text-xs text-muted">
        Le catalogue est commun à tous les membres (20 cryptos au maximum) et géré par
        l’administrateur de l’application : les prix sont collectés une seule fois pour tout le
        monde.
      </p>
    </main>
  )
}

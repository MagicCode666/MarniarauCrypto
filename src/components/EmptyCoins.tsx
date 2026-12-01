import { Link } from 'react-router-dom'

/** Affiché quand toutes les cryptos sont masquées (ou que le catalogue est vide). */
export function EmptyCoins() {
  return (
    <p className="rounded-lg border border-line bg-surface p-4 text-sm text-muted">
      Aucune crypto à afficher. Réaffiche-en dans{' '}
      <Link to="/mes-coins" className="underline">
        Mes coins
      </Link>
      .
    </p>
  )
}

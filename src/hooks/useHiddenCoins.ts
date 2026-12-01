import { createContext, useContext, useMemo } from 'react'
import type { CoinView } from '../lib/market'

export type CoinPrefs = {
  /** Cryptos que cette personne a masquées de ses écrans. */
  hidden: ReadonlySet<string>
  /** Masque (true) ou réaffiche (false) une crypto ; lève une erreur si l'enregistrement échoue. */
  setHidden: (coinId: string, hidden: boolean) => Promise<void>
}

const NONE: CoinPrefs = { hidden: new Set(), setHidden: () => Promise.resolve() }
export const CoinPrefsContext = createContext<CoinPrefs>(NONE)

export function useCoinPrefs(): CoinPrefs {
  return useContext(CoinPrefsContext)
}

/** Les cryptos que la personne a choisi d'afficher (toutes, tant qu'elle n'en a masqué aucune). */
export function useVisibleCoins(coins: CoinView[]): CoinView[] {
  const { hidden } = useCoinPrefs()
  return useMemo(() => coins.filter((c) => !hidden.has(c.coinId)), [coins, hidden])
}

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { CoinPrefsContext } from '../hooks/useHiddenCoins'
import { loadHiddenCoins, setCoinHidden } from '../lib/coinPrefsApi'

/** Préférences « Mes coins » du compte connecté, partagées par tous les écrans. */
export function CoinPrefsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const [hidden, setHiddenIds] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    if (userId === null) return
    let cancelled = false
    loadHiddenCoins().then(
      (ids) => !cancelled && setHiddenIds(new Set(ids)),
      // En cas d'échec on affiche tout : mieux vaut trop de cryptos que des écrans vides
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [userId])

  const setHidden = useCallback(async (coinId: string, value: boolean) => {
    await setCoinHidden(coinId, value)
    setHiddenIds((prev) => {
      const next = new Set(prev)
      if (value) next.add(coinId)
      else next.delete(coinId)
      return next
    })
  }, [])

  const value = useMemo(() => ({ hidden, setHidden }), [hidden, setHidden])
  return <CoinPrefsContext.Provider value={value}>{children}</CoinPrefsContext.Provider>
}

import { useEffect, useState } from 'react'
import { loadHistory, type HistoryPoint } from '../lib/market'

export type HistoryState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; points: HistoryPoint[] }

/** Clôtures quotidiennes d'une crypto sur `days` jours (une seule lecture, pas de rafraîchissement). */
export function useHistory(coinId: string | null, days: number): HistoryState {
  const [loaded, setLoaded] = useState<{ key: string; state: HistoryState } | null>(null)
  const key = coinId === null ? '' : `${coinId}:${days}`

  useEffect(() => {
    if (coinId === null) return
    let cancelled = false
    loadHistory(coinId, days).then(
      (points) => !cancelled && setLoaded({ key, state: { status: 'ready', points } }),
      () => !cancelled && setLoaded({ key, state: { status: 'error' } }),
    )
    return () => {
      cancelled = true
    }
  }, [coinId, days, key])

  // Tant que la réponse ne correspond pas à la crypto demandée, on reste en chargement
  return loaded !== null && loaded.key === key ? loaded.state : { status: 'loading' }
}

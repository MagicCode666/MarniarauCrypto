import { useSyncExternalStore } from 'react'

/** Largeur sous laquelle on bascule sur la navigation mobile (barre en bas). Même seuil que `sm:` de Tailwind. */
export const MOBILE_QUERY = '(max-width: 639px)'

function subscribe(onChange: () => void) {
  const mql = window.matchMedia(MOBILE_QUERY)
  mql.addEventListener('change', onChange)
  return () => mql.removeEventListener('change', onChange)
}

/** Vrai sur un écran étroit (téléphone), mis à jour si la fenêtre change de taille. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(MOBILE_QUERY).matches,
    () => false,
  )
}

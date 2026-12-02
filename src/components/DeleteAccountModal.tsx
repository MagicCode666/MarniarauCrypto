import { useEffect, useState, type FormEvent } from 'react'
import {
  deleteMyAccount,
  loadDeletionBlockers,
  WrongPasswordError,
  type DeletionBlocker,
} from '../lib/accountApi'
import { errorMessage } from '../lib/portfolioApi'
import { Modal } from './Modal'

/** Suppression définitive du compte, après revérification du mot de passe. */
export function DeleteAccountModal({ email, onClose }: { email: string; onClose: () => void }) {
  const [blockers, setBlockers] = useState<DeletionBlocker[] | 'loading' | 'error'>('loading')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    loadDeletionBlockers().then(
      (list) => !cancelled && setBlockers(list),
      () => !cancelled && setBlockers('error'),
    )
    return () => {
      cancelled = true
    }
  }, [])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (password === '') return
    setBusy(true)
    setError(null)
    try {
      // Réussi : la session est fermée, l'application revient à l'écran de connexion
      await deleteMyAccount(email, password)
    } catch (err) {
      setError(err instanceof WrongPasswordError ? err.message : errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="Supprimer mon compte" onClose={onClose}>
      {blockers === 'loading' && <p className="mt-4 text-sm text-muted">Vérification…</p>}
      {blockers === 'error' && (
        <p role="alert" className="mt-4 text-sm text-down">
          Impossible de vérifier ton compte pour le moment. Réessaie dans un instant.
        </p>
      )}

      {Array.isArray(blockers) && blockers.length > 0 && (
        <div className="mt-4 flex flex-col gap-3 text-sm">
          <p role="alert" className="text-down">
            Tu ne peux pas supprimer ton compte pour l’instant : tu es propriétaire de portefeuilles
            partagés où d’autres personnes sont membres.
          </p>
          <ul className="list-disc pl-5">
            {blockers.map((b) => (
              <li key={b.portfolioId}>
                « {b.name} » ({b.memberCount} membres)
              </li>
            ))}
          </ul>
          <p className="text-muted">
            Archive-les d’abord (onglet Portefeuille, bouton « Membres », puis « Archiver ce
            portefeuille ») : cela les ferme pour tout le monde. Tu pourras ensuite supprimer ton
            compte.
          </p>
        </div>
      )}

      {Array.isArray(blockers) && blockers.length === 0 && (
        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3 text-sm">
          <p>
            Cette action est <strong>définitive</strong>. Seront supprimés :
          </p>
          <ul className="list-disc pl-5">
            <li>ton compte, ton pseudo et tes choix « Mes coins » ;</li>
            <li>
              ton portefeuille personnel et les anciens (remises à zéro), avec leurs transactions ;
            </li>
            <li>les portefeuilles partagés dont tu es le seul membre.</li>
          </ul>
          <p className="text-muted">
            Dans les portefeuilles partagés où d’autres restent membres, tes transactions sont
            conservées (auteur inconnu) pour que le solde des autres reste exact.
          </p>
          <label className="flex flex-col gap-1">
            Ton mot de passe, pour confirmer
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="rounded border border-line bg-bg p-2"
            />
          </label>
          {error && (
            <p role="alert" className="text-down">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || password === ''}
              className="rounded bg-down px-4 py-2 font-medium text-bg disabled:opacity-60"
            >
              {busy ? 'Suppression…' : 'Supprimer définitivement'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-line px-4 py-2"
            >
              Annuler
            </button>
          </div>
        </form>
      )}
    </Modal>
  )
}

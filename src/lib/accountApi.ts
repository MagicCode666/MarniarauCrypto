import { supabase } from './supabase'

/** Portefeuille partagé actif, avec d'autres membres, qui empêche la suppression du compte. */
export type DeletionBlocker = { portfolioId: string; name: string; memberCount: number }

export async function loadDeletionBlockers(): Promise<DeletionBlocker[]> {
  const { data, error } = await supabase.rpc('account_deletion_blockers')
  if (error) throw error
  return data.map((b) => ({
    portfolioId: b.portfolio_id,
    name: b.name,
    memberCount: Number(b.member_count),
  }))
}

export class WrongPasswordError extends Error {
  constructor() {
    super('Mot de passe incorrect.')
  }
}

/**
 * Supprime définitivement le compte connecté. Le mot de passe est revérifié par Supabase juste
 * avant : une session laissée ouverte ne suffit pas. Les erreurs de la base (portefeuilles à
 * archiver d'abord…) sont déjà rédigées en français.
 */
export async function deleteMyAccount(email: string, password: string): Promise<void> {
  const check = await supabase.auth.signInWithPassword({ email, password })
  if (check.error) throw new WrongPasswordError()
  const { error } = await supabase.rpc('delete_my_account')
  if (error) throw error
  // Le compte n'existe plus : on ferme seulement cette session, sans demander de révocation au serveur
  await supabase.auth.signOut({ scope: 'local' })
}

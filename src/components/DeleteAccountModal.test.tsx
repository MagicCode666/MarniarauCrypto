import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  loadDeletionBlockers: vi.fn(),
  deleteMyAccount: vi.fn(),
}))
vi.mock('../lib/accountApi', () => ({
  ...api,
  WrongPasswordError: class WrongPasswordError extends Error {
    constructor() {
      super('Mot de passe incorrect.')
    }
  },
}))
vi.mock('../lib/portfolioApi', () => ({
  errorMessage: (e: unknown) => (e as Error).message,
}))

import { WrongPasswordError } from '../lib/accountApi'
import { DeleteAccountModal } from './DeleteAccountModal'

const password = () => screen.findByLabelText(/mot de passe/i) as Promise<HTMLInputElement>
const submit = () => screen.getByRole('button', { name: 'Supprimer définitivement' })

beforeEach(() => {
  vi.clearAllMocks()
  api.loadDeletionBlockers.mockResolvedValue([])
  api.deleteMyAccount.mockResolvedValue(undefined)
})

describe('DeleteAccountModal', () => {
  it('explique ce qui est supprimé et ce qui est conservé', async () => {
    render(<DeleteAccountModal email="a@b.fr" onClose={vi.fn()} />)
    await password()
    expect(document.body.textContent).toContain('définitive')
    expect(document.body.textContent).toContain('ton portefeuille personnel')
    expect(document.body.textContent).toContain('auteur inconnu')
  })

  it('exige le mot de passe avant d’autoriser la suppression', async () => {
    render(<DeleteAccountModal email="a@b.fr" onClose={vi.fn()} />)
    const input = await password()
    expect((submit() as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(input, { target: { value: 'secret' } })
    expect((submit() as HTMLButtonElement).disabled).toBe(false)
  })

  it('supprime le compte avec l’email et le mot de passe saisis', async () => {
    render(<DeleteAccountModal email="a@b.fr" onClose={vi.fn()} />)
    fireEvent.change(await password(), { target: { value: 'secret' } })
    fireEvent.click(submit())
    await waitFor(() => expect(api.deleteMyAccount).toHaveBeenCalledWith('a@b.fr', 'secret'))
  })

  it('signale un mot de passe incorrect et permet de réessayer', async () => {
    api.deleteMyAccount.mockRejectedValue(new WrongPasswordError())
    render(<DeleteAccountModal email="a@b.fr" onClose={vi.fn()} />)
    fireEvent.change(await password(), { target: { value: 'faux' } })
    fireEvent.click(submit())
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('incorrect'))
    expect((submit() as HTMLButtonElement).disabled).toBe(false)
  })

  it('affiche l’erreur de la base telle quelle', async () => {
    api.deleteMyAccount.mockRejectedValue(new Error('Archive d’abord tes portefeuilles'))
    render(<DeleteAccountModal email="a@b.fr" onClose={vi.fn()} />)
    fireEvent.change(await password(), { target: { value: 'secret' } })
    fireEvent.click(submit())
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Archive d’abord'))
  })

  it('bloque et nomme les portefeuilles à archiver, sans formulaire', async () => {
    api.loadDeletionBlockers.mockResolvedValue([
      { portfolioId: 'p1', name: 'Les Marniarau', memberCount: 4 },
    ])
    render(<DeleteAccountModal email="a@b.fr" onClose={vi.fn()} />)
    await waitFor(() => expect(document.body.textContent).toContain('Les Marniarau'))
    expect(document.body.textContent).toContain('4 membres')
    expect(screen.queryByLabelText(/mot de passe/i)).toBeNull()
    expect(screen.queryByRole('button', { name: 'Supprimer définitivement' })).toBeNull()
  })

  it('n’offre pas la suppression si la vérification échoue', async () => {
    api.loadDeletionBlockers.mockRejectedValue(new Error('réseau'))
    render(<DeleteAccountModal email="a@b.fr" onClose={vi.fn()} />)
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('Impossible'))
    expect(screen.queryByLabelText(/mot de passe/i)).toBeNull()
  })
})

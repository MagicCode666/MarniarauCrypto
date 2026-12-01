import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { asAnon, asUser, newDb } from './helpers'

let db: PGlite
const u: Record<string, string> = {}

async function addUser(name: string): Promise<string> {
  const r = await db.query<{ id: string }>(
    `insert into auth.users (email) values ($1) returning id`,
    [`${name}@example.org`],
  )
  u[name] = r.rows[0].id
  return u[name]
}

const count = async (sql: string, params: unknown[] = []) =>
  (await db.query<{ n: number }>(`select count(*)::int as n from (${sql}) t`, params)).rows[0].n

const personal = async (who: string) =>
  (
    await db.query<{ id: string }>(
      `select f.id from public.portfolios f join public.portfolio_members m on m.portfolio_id = f.id
       where m.user_id = $1 and f.kind = 'personal' and f.archived_at is null`,
      [u[who]],
    )
  ).rows[0].id

const shared = async (who: string, name: string) =>
  (
    await asUser<{ id: string }>(db, u[who], `select public.create_shared_portfolio($1) as id`, [
      name,
    ])
  ).rows[0].id

async function addMember(pf: string, who: string, role = 'editor') {
  await db.query(
    `insert into public.portfolio_members (portfolio_id, user_id, role) values ($1, $2, $3)`,
    [pf, u[who], role],
  )
}

const buy = (who: string, pf: string, eur = 100) =>
  asUser(db, u[who], `select * from public.buy_coin($1, 'bitcoin', $2::numeric, null)`, [pf, eur])

const cash = (who: string, pf: string) =>
  asUser<{ cash: string }>(db, u[who], `select public.portfolio_cash($1)::text as cash`, [pf])

const deleteAccount = (who: string) => asUser(db, u[who], `select public.delete_my_account()`)

beforeAll(async () => {
  db = await newDb()
  await db.exec(`insert into public.prices (coin_id, price_eur, updated_at)
                 values ('bitcoin', 50000, now())
                 on conflict (coin_id) do update set price_eur = 50000, updated_at = now()`)
}, 60_000)

describe('suppression de compte', () => {
  it('supprime le compte, le profil, le portefeuille personnel et ses transactions', async () => {
    const id = await addUser('seul')
    const pf = await personal('seul')
    await buy('seul', pf)
    await asUser(db, id, `insert into public.hidden_coins (coin_id) values ('dogecoin')`)
    expect(await count(`select 1 from public.transactions where portfolio_id = $1`, [pf])).toBe(1)

    await deleteAccount('seul')

    expect(await count(`select 1 from auth.users where id = $1`, [id])).toBe(0)
    expect(await count(`select 1 from public.profiles where id = $1`, [id])).toBe(0)
    expect(await count(`select 1 from public.portfolios where id = $1`, [pf])).toBe(0)
    expect(await count(`select 1 from public.transactions where portfolio_id = $1`, [pf])).toBe(0)
    expect(await count(`select 1 from public.hidden_coins where user_id = $1`, [id])).toBe(0)
  })

  it('supprime aussi les anciens portefeuilles archivés par une remise à zéro', async () => {
    const id = await addUser('reset')
    const old = await personal('reset')
    await asUser(db, id, `select public.reset_portfolio($1)`, [old])
    await deleteAccount('reset')
    expect(await count(`select 1 from public.portfolio_members where user_id = $1`, [id])).toBe(0)
    expect(await count(`select 1 from public.portfolios where id = $1`, [old])).toBe(0)
  })

  it('garde les transactions laissées dans un portefeuille où d’autres restent membres', async () => {
    await addUser('proprio')
    await addUser('membre')
    const pf = await shared('proprio', 'Famille')
    await addMember(pf, 'membre')
    await buy('membre', pf, 200)
    const before = await cash('proprio', pf)

    await deleteAccount('membre')

    const tx = await db.query<{ user_id: string | null }>(
      `select user_id from public.transactions where portfolio_id = $1`,
      [pf],
    )
    expect(tx.rows).toEqual([{ user_id: null }])
    const after = await cash('proprio', pf)
    expect(after.rows[0].cash).toBe(before.rows[0].cash)
    expect(await count(`select 1 from public.portfolios where id = $1`, [pf])).toBe(1)
    expect(
      await count(`select 1 from public.portfolio_members where portfolio_id = $1`, [pf]),
    ).toBe(1)
  })

  it('refuse au propriétaire d’un partagé actif avec d’autres membres, en nommant le portefeuille', async () => {
    const id = await addUser('chef')
    await addUser('equipe')
    const pf = await shared('chef', 'Les Marniarau')
    await addMember(pf, 'equipe')

    const blockers = await asUser<{ name: string; member_count: number }>(
      db,
      id,
      `select name, member_count from public.account_deletion_blockers()`,
    )
    expect(blockers.rows).toEqual([{ name: 'Les Marniarau', member_count: 2 }])
    await expect(deleteAccount('chef')).rejects.toThrow(/Archive d’abord.*Les Marniarau/)
    expect(await count(`select 1 from auth.users where id = $1`, [id])).toBe(1)
  })

  it('autorise le propriétaire une fois le partagé archivé, sans bloquer les autres membres', async () => {
    const id = await addUser('chef2')
    await addUser('equipe2')
    const pf = await shared('chef2', 'Equipe')
    await addMember(pf, 'equipe2')
    await buy('equipe2', pf, 50)
    await asUser(db, id, `select public.archive_portfolio($1)`, [pf])

    expect((await asUser(db, id, `select * from public.account_deletion_blockers()`)).rows).toEqual(
      [],
    )
    await deleteAccount('chef2')

    expect(await count(`select 1 from auth.users where id = $1`, [id])).toBe(0)
    // l'archive reste lisible pour les autres, les transactions aussi
    expect(await count(`select 1 from public.portfolios where id = $1`, [pf])).toBe(1)
    expect(await count(`select 1 from public.transactions where portfolio_id = $1`, [pf])).toBe(1)
  })

  it('un propriétaire seul dans son partagé peut supprimer son compte : le portefeuille disparaît', async () => {
    await addUser('solo')
    const pf = await shared('solo', 'Vide')
    await deleteAccount('solo')
    expect(await count(`select 1 from public.portfolios where id = $1`, [pf])).toBe(0)
  })

  it('ne touche pas aux autres comptes ni à leurs données', async () => {
    await addUser('a')
    await addUser('b')
    const pfB = await personal('b')
    await buy('b', pfB)
    await deleteAccount('a')
    expect(await count(`select 1 from auth.users where id = $1`, [u.b])).toBe(1)
    expect(await count(`select 1 from public.transactions where portfolio_id = $1`, [pfB])).toBe(1)
  })

  it('refuse un visiteur anonyme, et ne permet pas de viser un autre compte', async () => {
    await expect(asAnon(db, `select public.delete_my_account()`)).rejects.toThrow(
      /permission denied/,
    )
    await expect(asAnon(db, `select * from public.account_deletion_blockers()`)).rejects.toThrow(
      /permission denied/,
    )
    // la fonction n'a aucun paramètre : elle ne vise jamais que l'appelant
    const r = await db.query<{ n: number }>(
      `select pronargs::int as n from pg_proc where proname = 'delete_my_account'`,
    )
    expect(r.rows[0].n).toBe(0)
  })
})

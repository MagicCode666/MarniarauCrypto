import type { PGlite } from '@electric-sql/pglite'
import { beforeAll, describe, expect, it } from 'vitest'
import { asAnon, asUser, newDb } from './helpers'

let db: PGlite
const a = '00000000-0000-0000-0000-00000000000a'
const b = '00000000-0000-0000-0000-00000000000b'

beforeAll(async () => {
  db = await newDb()
  await db.exec(`insert into auth.users (id, email) values ('${a}', 'a@x.fr'), ('${b}', 'b@x.fr')`)
}, 60_000)

describe('hidden_coins', () => {
  it('on masque une crypto pour soi, user_id vient de l’identité', async () => {
    await asUser(db, a, `insert into public.hidden_coins (coin_id) values ('dogecoin')`)
    const r = await db.query<{ user_id: string; coin_id: string }>(
      `select user_id, coin_id from public.hidden_coins`,
    )
    expect(r.rows).toEqual([{ user_id: a, coin_id: 'dogecoin' }])
  })

  it('chacun ne voit que ses propres préférences', async () => {
    expect((await asUser(db, b, `select * from public.hidden_coins`)).rows).toEqual([])
    expect((await asUser(db, a, `select * from public.hidden_coins`)).rows).toHaveLength(1)
  })

  it('on ne peut pas masquer au nom d’un autre ni se faire passer pour lui', async () => {
    await expect(
      asUser(db, b, `insert into public.hidden_coins (user_id, coin_id) values ('${a}', 'tron')`),
    ).rejects.toThrow(/permission denied/)
  })

  it('refuse un doublon et une crypto inconnue', async () => {
    await expect(
      asUser(db, a, `insert into public.hidden_coins (coin_id) values ('dogecoin')`),
    ).rejects.toThrow(/duplicate|unique/)
    await expect(
      asUser(db, a, `insert into public.hidden_coins (coin_id) values ('inconnue')`),
    ).rejects.toThrow(/foreign key/)
  })

  it('on ne peut pas supprimer la préférence d’un autre, mais on retire la sienne', async () => {
    await asUser(db, b, `delete from public.hidden_coins where coin_id = 'dogecoin'`)
    expect((await db.query(`select * from public.hidden_coins`)).rows).toHaveLength(1)
    await asUser(db, a, `delete from public.hidden_coins where coin_id = 'dogecoin'`)
    expect((await db.query(`select * from public.hidden_coins`)).rows).toHaveLength(0)
  })

  it('aucun accès anonyme, aucune modification possible d’une ligne', async () => {
    await expect(asAnon(db, `select * from public.hidden_coins`)).rejects.toThrow(
      /permission denied/,
    )
    await asUser(db, a, `insert into public.hidden_coins (coin_id) values ('tron')`)
    await expect(
      asUser(db, a, `update public.hidden_coins set coin_id = 'tether' where coin_id = 'tron'`),
    ).rejects.toThrow(/permission denied/)
  })

  it('supprimer une crypto du catalogue retire les préférences associées', async () => {
    await db.exec(`delete from public.coins where coin_id = 'tron'`)
    expect((await db.query(`select * from public.hidden_coins`)).rows).toHaveLength(0)
  })

  it('range Tether dans les stablecoins', async () => {
    const r = await db.query<{ categories: string[] }>(
      `select categories from public.coins where coin_id = 'tether'`,
    )
    expect(r.rows[0].categories).toEqual(['Stablecoins'])
  })
})

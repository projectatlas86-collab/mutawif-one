/**
 * Database security tests (Master Instruction 9.5, Sprint 6 acceptance "Access boundaries tested",
 * "Revocation works"). Runs the real migration in PGlite (Postgres in-process) with a minimal stand-in
 * for Supabase's auth schema, then acts as different users through the "authenticated" role.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'

const migration = readFileSync(new URL('../migrations/20261201000000_family_journeys.sql', import.meta.url), 'utf8')

const ALICE = '00000000-0000-4000-8000-00000000000a'
const BOB = '00000000-0000-4000-8000-00000000000b'
const CARA = '00000000-0000-4000-8000-00000000000c'
const emails: Record<string, string> = { [ALICE]: 'alice@example.test', [BOB]: 'bob@example.test', [CARA]: 'cara@example.test' }

let db: PGlite

const SUPABASE_STUB = `
  create schema auth;
  create schema extensions;
  create table auth.users (id uuid primary key, email text);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create role anon nologin;
  create role authenticated nologin;
  grant usage on schema public, auth, extensions to anon, authenticated;
  grant execute on all functions in schema auth to anon, authenticated;
  -- Supabase grants table privileges to these roles by default; RLS decides what they can see.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant execute on functions to anon, authenticated;
`

beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(SUPABASE_STUB)
  await db.exec(migration)
  for (const [id, email] of Object.entries(emails)) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email])
  }
})

/** Runs SQL as a signed-in user (or anonymous when user is null), like a request from the app. */
async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    if (user) {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
        user,
        JSON.stringify({ sub: user, email: emails[user] }),
      ])
      await tx.exec('set local role authenticated')
    } else {
      await tx.exec('set local role anon')
    }
    return (await tx.query<T>(sql, params)).rows
  })
}

const createJourney = async (owner: string) =>
  (await as<{ id: string }>(owner, `select public.create_journey(null, 'Umrah Mac', '{}'::jsonb) as id`))[0].id
const invite = async (owner: string, journey: string, email: string | null = null) =>
  (await as<{ t: string }>(owner, `select public.create_invitation($1, $2) as t`, [journey, email]))[0].t
const accept = (user: string, token: string) => as(user, `select public.accept_invitation($1) as j`, [token])
const push = (user: string, id: string, journey: string, data: object, base: number) =>
  as<{ r: { status: string; version?: number } }>(user, `select public.push_record('flights', $1, $2, $3::jsonb, false, $4) as r`, [
    id,
    journey,
    JSON.stringify(data),
    base,
  ]).then((rows) => rows[0].r)
const visibleJourneys = async (user: string) => (await as(user, 'select id from public.journeys')).length

describe('journeys and membership', () => {
  it('a journey is visible only to its members', async () => {
    const j = await createJourney(ALICE)
    expect(await visibleJourneys(ALICE)).toBe(1)
    expect(await visibleJourneys(BOB)).toBe(0)
    expect(await as(null, 'select id from public.journeys').catch(() => [])).toEqual([])
  })

  it('nobody can add themselves as a member directly', async () => {
    const j = await createJourney(ALICE)
    await expect(as(BOB, `insert into public.journey_members values ($1, $2, 'member')`, [j, BOB])).rejects.toThrow()
    expect(await visibleJourneys(BOB)).toBe(0)
  })

  it('an invited member can see and edit; a removed member loses access immediately', async () => {
    const j = await createJourney(ALICE)
    const token = await invite(ALICE, j)
    await accept(BOB, token)
    expect(await visibleJourneys(BOB)).toBe(1)
    const rec = crypto.randomUUID()
    expect(await push(BOB, rec, j, { flightNo: 'MH150' }, 0)).toMatchObject({ status: 'ok', version: 1 })
    expect(await as(ALICE, 'select id from public.journey_records')).toHaveLength(1)

    await as(ALICE, 'delete from public.journey_members where journey_id = $1 and user_id = $2', [j, BOB])
    expect(await visibleJourneys(BOB)).toBe(0)
    expect(await as(BOB, 'select id from public.journey_records')).toHaveLength(0)
    await expect(push(BOB, crypto.randomUUID(), j, { x: 1 }, 0)).rejects.toThrow(/not allowed/)
  })

  it('a member cannot remove the owner, invite others or take ownership', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await as(BOB, 'delete from public.journey_members where user_id = $1', [ALICE])
    expect(await as(ALICE, 'select user_id from public.journey_members where journey_id = $1', [j])).toHaveLength(2)
    await expect(invite(BOB, j)).rejects.toThrow(/not allowed/)
    await expect(as(BOB, 'update public.journeys set owner_id = $1 where id = $2', [BOB, j])).rejects.toThrow(/owner cannot be changed/)
    await as(BOB, 'delete from public.journeys where id = $1', [j]) // silently affects 0 rows
    expect(await visibleJourneys(ALICE)).toBe(1)
  })

  it('a member may leave the journey', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await as(BOB, 'delete from public.journey_members where user_id = $1', [BOB])
    expect(await visibleJourneys(BOB)).toBe(0)
  })
})

describe('invitations', () => {
  it('a token works once only', async () => {
    const j = await createJourney(ALICE)
    const token = await invite(ALICE, j)
    await accept(BOB, token)
    await expect(accept(CARA, token)).rejects.toThrow(/already used/)
    expect(await visibleJourneys(CARA)).toBe(0)
  })

  it('only the token hash is stored, never the token', async () => {
    const j = await createJourney(ALICE)
    const token = await invite(ALICE, j)
    const rows = await as<{ token_hash: string }>(ALICE, 'select token_hash from public.journey_invitations')
    expect(rows[0].token_hash).not.toContain(token)
    expect(rows[0].token_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(token.length).toBeGreaterThanOrEqual(43)
  })

  it('expired and revoked invitations are refused', async () => {
    const j = await createJourney(ALICE)
    const t1 = await invite(ALICE, j)
    await db.query(`update public.journey_invitations set expires_at = now() - interval '1 minute'`)
    await expect(accept(BOB, t1)).rejects.toThrow(/expired/)

    const t2 = await invite(ALICE, j)
    await as(ALICE, `update public.journey_invitations set revoked_at = now() where used_at is null and expires_at > now()`)
    await expect(accept(BOB, t2)).rejects.toThrow(/revoked/)
    expect(await visibleJourneys(BOB)).toBe(0)
  })

  it('an invitation bound to an email cannot be used by someone else', async () => {
    const j = await createJourney(ALICE)
    const token = await invite(ALICE, j, 'Bob@Example.test')
    await expect(accept(CARA, token)).rejects.toThrow(/another email/)
    await accept(BOB, token)
    expect(await visibleJourneys(BOB)).toBe(1)
  })

  it('a wrong token reveals nothing', async () => {
    await createJourney(ALICE)
    await expect(accept(BOB, 'made-up-token')).rejects.toThrow(/not found/)
  })

  it('members cannot read invitations; outsiders cannot either', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await invite(ALICE, j)
    expect(await as(BOB, 'select id from public.journey_invitations')).toHaveLength(0)
    expect(await as(CARA, 'select id from public.journey_invitations')).toHaveLength(0)
  })
})

describe('no silent overwrite', () => {
  it('two people editing the same record: the second gets a conflict and nothing is overwritten', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    const rec = crypto.randomUUID()
    await push(ALICE, rec, j, { flightNo: 'MH150' }, 0)
    expect(await push(ALICE, rec, j, { flightNo: 'MH151' }, 1)).toMatchObject({ status: 'ok', version: 2 })
    const r = await push(BOB, rec, j, { flightNo: 'SV100' }, 1) // Bob edited an older copy
    expect(r.status).toBe('conflict')
    const rows = await as<{ data: { flightNo: string } }>(ALICE, 'select data from public.journey_records where id = $1', [rec])
    expect(rows[0].data.flightNo).toBe('MH151')
  })

  it('records cannot be deleted outright, and direct writes are blocked (must use push_record)', async () => {
    const j = await createJourney(ALICE)
    const rec = crypto.randomUUID()
    await push(ALICE, rec, j, { flightNo: 'MH150' }, 0)
    await as(ALICE, 'delete from public.journey_records where id = $1', [rec])
    await expect(as(ALICE, `update public.journey_records set data = '{}'::jsonb where id = $1`, [rec])).resolves.toBeDefined()
    const rows = await as<{ data: object }>(ALICE, 'select data from public.journey_records where id = $1', [rec])
    expect(rows).toHaveLength(1)
    expect(rows[0].data).toEqual({ flightNo: 'MH150' })
  })

  it('a record cannot be moved into a journey you do not belong to', async () => {
    const ja = await createJourney(ALICE)
    const jc = await createJourney(CARA)
    const rec = crypto.randomUUID()
    await push(ALICE, rec, ja, { a: 1 }, 0)
    await expect(push(ALICE, rec, jc, { a: 2 }, 1)).rejects.toThrow(/not allowed/)
  })
})

describe('personal records (emergency contacts)', () => {
  it('are private to each user, even inside a shared journey', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    const id = crypto.randomUUID()
    await as(ALICE, `select public.push_personal_record('contacts', $1, '{"name":"Ibu"}'::jsonb, false, 0)`, [id])
    expect(await as(ALICE, 'select id from public.personal_records')).toHaveLength(1)
    expect(await as(BOB, 'select id from public.personal_records')).toHaveLength(0)
    await expect(as(BOB, `select public.push_personal_record('contacts', $1, '{"name":"X"}'::jsonb, false, 1)`, [id])).rejects.toThrow(/not allowed/)
  })
})

describe('anonymous visitors', () => {
  it('cannot read tables or call the functions', async () => {
    await createJourney(ALICE)
    await expect(as(null, 'select * from public.journeys')).rejects.toThrow()
    await expect(as(null, `select public.create_journey(null, 'x', '{}'::jsonb)`)).rejects.toThrow()
  })
})

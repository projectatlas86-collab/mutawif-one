/**
 * Database security tests (Master Instruction 9.5, Sprint 6 acceptance "Access boundaries tested",
 * "Revocation works"). Runs the real migration in PGlite (Postgres in-process) with a minimal stand-in
 * for Supabase's auth schema, then acts as different users through the "authenticated" role.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { readFileSync } from 'node:fs'

const migrations = ['20261201000000_family_journeys.sql', '20261201010000_grants.sql', '20261201020000_location_and_sos.sql', '20261201030000_admin.sql', '20261201040000_push.sql'].map((f) =>
  readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8'),
)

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
  create role service_role nologin;
  grant usage on schema public, auth, extensions to anon, authenticated, service_role;
  grant execute on all functions in schema auth to anon, authenticated;
  -- Like newer Supabase projects: NO automatic table grants; the migrations must grant explicitly.
`

beforeEach(async () => {
  db = new PGlite({ extensions: { pgcrypto } })
  await db.exec(SUPABASE_STUB)
  for (const m of migrations) await db.exec(m)
  for (const [id, email] of Object.entries(emails)) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id, email])
  }
})

/** Runs SQL as a signed-in user (or anonymous when user is null), like a request from the app. */
async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = [], aal = 'aal1') {
  return db.transaction(async (tx) => {
    if (user) {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('request.jwt.claims', $2, true)`, [
        user,
        JSON.stringify({ sub: user, email: emails[user], aal }),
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
    await expect(as(ALICE, 'delete from public.journey_records where id = $1', [rec])).rejects.toThrow(/permission denied/)
    await expect(as(ALICE, `update public.journey_records set data = '{}'::jsonb where id = $1`, [rec])).rejects.toThrow(/permission denied/)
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

describe('location sharing (Sprint 7)', () => {
  const start = (u: string, j: string, mins: number) =>
    as(u, 'select public.start_location_sharing($1, $2, 21.4225, 39.8262, 15) as e', [j, mins])
  const shares = (u: string) => as<{ user_id: string; lat: number }>(u, 'select user_id, lat from public.location_shares')

  it('only family members see a shared location; outsiders see nothing', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await start(ALICE, j, 120)
    expect(await shares(BOB)).toHaveLength(1)
    expect(await shares(CARA)).toHaveLength(0)
    await expect(start(CARA, j, 30)).rejects.toThrow(/not allowed/)
  })

  it('keeps only the latest point (no history)', async () => {
    const j = await createJourney(ALICE)
    await start(ALICE, j, 120)
    await as(ALICE, 'select public.update_location($1, 21.5, 39.9, 10)', [j])
    await as(ALICE, 'select public.update_location($1, 21.6, 39.95, 10)', [j])
    const rows = await db.query<{ n: number }>('select count(*)::int as n from public.location_shares')
    expect(rows.rows[0].n).toBe(1)
    expect((await shares(ALICE))[0].lat).toBeCloseTo(21.6)
  })

  it('expires automatically and the expired point is deleted on the next update', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await start(ALICE, j, 30)
    await db.query(`update public.location_shares set expires_at = now() - interval '1 second'`)
    expect(await shares(BOB)).toHaveLength(0)
    const r = await as<{ ok: boolean }>(ALICE, 'select public.update_location($1, 1, 1, 1) as ok', [j])
    expect(r[0].ok).toBe(false)
    expect((await db.query<{ n: number }>('select count(*)::int as n from public.location_shares')).rows[0].n).toBe(0)
  })

  it('stopping deletes the point; removing a member deletes their point', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await start(ALICE, j, 60)
    await as(ALICE, 'select public.stop_location_sharing($1)', [j])
    expect(await shares(BOB)).toHaveLength(0)
    await start(BOB, j, 60)
    await as(ALICE, 'delete from public.journey_members where journey_id = $1 and user_id = $2', [j, BOB])
    expect((await db.query<{ n: number }>('select count(*)::int as n from public.location_shares')).rows[0].n).toBe(0)
  })

  it('rejects durations outside 1 minute to 24 hours', async () => {
    const j = await createJourney(ALICE)
    await expect(start(ALICE, j, 0)).rejects.toThrow(/invalid duration/)
    await expect(start(ALICE, j, 1441)).rejects.toThrow(/invalid duration/)
  })
})

describe('family SOS alerts (Sprint 7)', () => {
  const send = (u: string, j: string) =>
    as<{ id: string }>(u, `select public.send_sos($1, 'lost', 'Pintu 79', null, null, null) as id`, [j]).then((r) => r[0].id)
  const alerts = (u: string) => as<{ id: string; resolved_at: string | null }>(u, 'select id, resolved_at from public.sos_alerts')

  it('family members receive the alert; outsiders do not and cannot send', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await send(BOB, j)
    expect(await alerts(ALICE)).toHaveLength(1)
    expect(await alerts(CARA)).toHaveLength(0)
    await expect(send(CARA, j)).rejects.toThrow(/not allowed/)
  })

  it('only the sender can mark it resolved', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    const id = await send(BOB, j)
    await as(ALICE, 'select public.resolve_sos($1)', [id])
    expect((await alerts(ALICE))[0].resolved_at).toBeNull()
    await as(BOB, 'select public.resolve_sos($1)', [id])
    expect((await alerts(ALICE))[0].resolved_at).not.toBeNull()
  })

  it('alerts cannot be written directly or by anonymous visitors', async () => {
    const j = await createJourney(ALICE)
    await expect(as(ALICE, `insert into public.sos_alerts (journey_id, user_id, category) values ($1, $2, 'other')`, [j, ALICE])).rejects.toThrow()
    await expect(as(null, 'select * from public.sos_alerts')).rejects.toThrow()
  })
})

describe('admin (Sprint 8)', () => {
  const admin = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => as<T>(ALICE, sql, params, 'aal2')
  const draft = (status: string, review: object | null = null) => ({
    packId: 'umrah-guide',
    schemaVersion: 1,
    version: 1,
    publishedAt: '2026-12-01',
    guide: [{ id: 'intro', title: { ms: 'A', en: 'A' }, body: { ms: ['x'], en: ['x'] }, sources: [{ title: 'S' }], status, review }],
    doa: [],
  })
  beforeEach(async () => {
    await db.query('insert into public.admin_users (user_id) values ($1)', [ALICE]) // done by the Owner in SQL
  })

  it('admin actions need the admin list AND 2-step sign-in', async () => {
    expect((await as<{ s: string }>(ALICE, 'select public.admin_status() as s'))[0].s).toBe('needs-mfa')
    expect((await admin<{ s: string }>('select public.admin_status() as s'))[0].s).toBe('ok')
    expect((await as<{ s: string }>(BOB, 'select public.admin_status() as s', [], 'aal2'))[0].s).toBe('not-admin')
    await expect(as(ALICE, `select public.save_content_draft('{}'::jsonb)`)).rejects.toThrow(/not allowed/)
    await expect(as(BOB, `select public.save_content_draft('{}'::jsonb)`, [], 'aal2')).rejects.toThrow(/not allowed/)
  })

  it('nobody can add themselves as admin through the API', async () => {
    await expect(as(BOB, 'insert into public.admin_users (user_id) values ($1)', [BOB], 'aal2')).rejects.toThrow()
    expect((await as<{ s: string }>(BOB, 'select public.admin_status() as s', [], 'aal2'))[0].s).toBe('not-admin')
  })

  it('publish creates a new public version; guests can read it; drafts stay private', async () => {
    await admin('select public.save_content_draft($1::jsonb)', [JSON.stringify(draft('draft'))])
    const v = (await admin<{ v: number }>(`select public.publish_content('first') as v`))[0].v
    expect(v).toBe(101)
    const pub = await as<{ version: number; data: { version: number } }>(null, 'select version, data from public.content_versions')
    expect(pub).toHaveLength(1)
    expect(pub[0].data.version).toBe(101)
    expect(await as(BOB, 'select * from public.content_draft')).toHaveLength(0)
  })

  it('approved content without a full review record cannot be published', async () => {
    await admin('select public.save_content_draft($1::jsonb)', [JSON.stringify(draft('approved'))])
    await expect(admin(`select public.publish_content('x')`)).rejects.toThrow(/without full review record/)
    await admin('select public.save_content_draft($1::jsonb)', [
      JSON.stringify(draft('approved', { reviewer: 'Ustaz A', reviewDate: '2026-12-01', approvedBy: 'Owner', approvalDate: '2026-12-02' })),
    ])
    expect((await admin<{ v: number }>(`select public.publish_content('ok') as v`))[0].v).toBe(101)
  })

  it('retracting a version hides it from everyone; the previous version is used again', async () => {
    await admin('select public.save_content_draft($1::jsonb)', [JSON.stringify(draft('draft'))])
    await admin(`select public.publish_content('v1')`)
    await admin(`select public.publish_content('v2')`)
    await admin(`select public.retract_content(102, 'mistake found')`)
    const pub = await as<{ version: number }>(null, 'select version from public.content_versions order by version desc')
    expect(pub.map((r) => r.version)).toEqual([101])
  })

  it('emergency directory: public sees only approved entries; only admin can edit', async () => {
    const row = `insert into public.emergency_entries (category, city, name_ms, name_en, phone, source, verified_on, status)
                 values ('emergency', 'saudi', $1, $1, '999', 'Sumber rasmi', '2026-12-01', $2)`
    await admin(row, ['Ambulans', 'approved'])
    await admin(row, ['Draf', 'draft'])
    expect(await as(null, 'select id from public.emergency_entries')).toHaveLength(1)
    expect(await as(BOB, 'select id from public.emergency_entries')).toHaveLength(1)
    await expect(as(BOB, row, ['Palsu', 'approved'], 'aal2')).rejects.toThrow()
    await expect(as(ALICE, row, ['Tanpa MFA', 'approved'])).rejects.toThrow()
  })

  it('feedback: guests and users can send; only admin reads; status changes are audited', async () => {
    await as(null, `select public.submit_feedback('bug', 'Butang tak berfungsi', null, '0.9.0')`)
    await as(BOB, `select public.submit_feedback('general', 'Terima kasih', 'bob@example.test', '0.9.0')`)
    expect(await as(BOB, 'select id from public.feedback')).toHaveLength(0)
    const rows = await admin<{ id: string }>('select id from public.feedback')
    expect(rows).toHaveLength(2)
    await admin(`update public.feedback set status = 'done' where id = $1`, [rows[0].id])
    const audit = await admin<{ action: string }>('select action from public.audit_log order by id')
    expect(audit.map((a) => a.action)).toContain('feedback.update')
  })

  it('audit log is admin-only and cannot be changed', async () => {
    await admin(`select public.set_config_value('support_whatsapp', '+60123456789')`)
    expect(await as(BOB, 'select * from public.audit_log', [], 'aal2')).toHaveLength(0)
    await expect(admin('delete from public.audit_log')).rejects.toThrow()
    await expect(admin(`update public.audit_log set action = 'x'`)).rejects.toThrow()
    await expect(as(ALICE, `select public.write_audit('fake', null, null)`, [], 'aal2')).rejects.toThrow()
    expect((await as<{ value: string }>(null, `select value from public.app_config where key = 'support_whatsapp'`))[0].value).toBe('+60123456789')
  })

  it('health numbers are admin-only', async () => {
    await expect(as(BOB, 'select public.admin_health()', [], 'aal2')).rejects.toThrow(/not allowed/)
    const h = await admin<{ h: { journeys: number } }>('select public.admin_health() as h')
    expect(h[0].h).toHaveProperty('journeys')
  })
})

describe('push notifications for SOS (Sprint 9)', () => {
  const EP = (n: string) => `https://push.example.test/${n}`
  const save = (u: string | null, ep: string) => as(u, `select public.save_push_subscription($1, 'key-p256dh', 'key-auth')`, [ep])
  const send = (u: string, j: string) =>
    as<{ id: string }>(u, `select public.send_sos($1, 'medical', null, null, null, null) as id`, [j]).then((r) => r[0].id)
  const claim = (u: string, id: string) => as<{ ok: boolean }>(u, 'select public.claim_sos_push($1) as ok', [id]).then((r) => r[0].ok)
  const service = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
    db.transaction(async (tx) => {
      await tx.exec('set local role service_role')
      return (await tx.query<T>(sql, params)).rows
    })

  it('a signed-in phone can save its push address; guests cannot; nobody can read the table', async () => {
    await save(BOB, EP('bob'))
    await expect(save(null, EP('anon'))).rejects.toThrow()
    await expect(as(BOB, 'select * from public.push_subscriptions')).rejects.toThrow()
    await expect(as(BOB, `insert into public.push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, 'a', 'b')`, [BOB, EP('x')])).rejects.toThrow()
  })

  it('only the sender can claim an alert, only once; targets are the other members only', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await save(ALICE, EP('alice-phone'))
    await save(BOB, EP('bob-phone'))
    await save(CARA, EP('cara-phone'))
    const id = await send(BOB, j)
    expect(await claim(ALICE, id)).toBe(false)
    expect(await claim(BOB, id)).toBe(true)
    expect(await claim(BOB, id)).toBe(false)
    const targets = await service<{ endpoint: string; category: string }>('select * from public.sos_push_targets($1)', [id])
    expect(targets.map((t) => t.endpoint)).toEqual([EP('alice-phone')])
    expect(targets[0].category).toBe('medical')
  })

  it('app users cannot list push targets or delete other phones', async () => {
    const j = await createJourney(ALICE)
    await accept(BOB, await invite(ALICE, j))
    await save(ALICE, EP('alice-phone'))
    const id = await send(BOB, j)
    await claim(BOB, id)
    await expect(as(BOB, 'select * from public.sos_push_targets($1)', [id])).rejects.toThrow()
    await expect(as(BOB, 'select public.forget_push_endpoints($1)', [[EP('alice-phone')]])).rejects.toThrow()
    await as(BOB, 'select public.delete_push_subscription($1)', [EP('alice-phone')])
    expect(await service('select * from public.sos_push_targets($1)', [id])).toHaveLength(1)
  })

  it('turning off removes the address; dead addresses can be forgotten by the server', async () => {
    await save(ALICE, EP('a1'))
    await save(ALICE, EP('a2'))
    await as(ALICE, 'select public.delete_push_subscription($1)', [EP('a1')])
    await service('select public.forget_push_endpoints($1)', [[EP('a2')]])
    expect((await db.query<{ n: number }>('select count(*)::int as n from public.push_subscriptions')).rows[0].n).toBe(0)
  })

  it('keeps at most 10 phones per person', async () => {
    for (let i = 0; i < 12; i++) await save(ALICE, EP('p' + i))
    expect((await db.query<{ n: number }>('select count(*)::int as n from public.push_subscriptions')).rows[0].n).toBe(10)
  })
})

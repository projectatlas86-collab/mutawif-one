// Supabase Edge Function "notify-sos" (Sprint 9).
// Called by the app right after a family SOS is sent. It checks (in the database) that the caller
// really sent this alert, recently, and that it was not already notified; then it sends a push
// notification to the other family members' phones. Push addresses never leave the server.
//
// Secrets (set with `supabase secrets set`, never in code): VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY.
// Provided by Supabase automatically: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const CATEGORY: Record<string, string> = {
  lost: 'Sesat / Lost',
  medical: 'Kecemasan perubatan / Medical emergency',
  assistance: 'Perlukan bantuan / Needs help',
  documents: 'Dokumen hilang / Lost documents',
  other: 'Kecemasan / Emergency',
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return reply(405, { error: 'method' })

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) return reply(401, { error: 'sign-in required' })
  const body = await req.json().catch(() => ({}))
  const alertId = typeof body?.alertId === 'string' ? body.alertId : ''
  if (!UUID.test(alertId)) return reply(400, { error: 'alertId' })

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY')
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY')
  if (!url || !anonKey || !serviceKey || !vapidPublic || !vapidPrivate) return reply(500, { error: 'server not configured' })

  // 1) As the caller: may this person notify for this alert? (sender only, once, within 10 minutes)
  const asUser = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } }, auth: { persistSession: false } })
  const claim = await asUser.rpc('claim_sos_push', { p_alert: alertId })
  if (claim.error) return reply(403, { error: 'not allowed' })
  if (claim.data !== true) return reply(200, { sent: 0, failed: 0, skipped: 'already-notified-or-too-old' })

  // 2) As the server: the other members' phones.
  const asServer = createClient(url, serviceKey, { auth: { persistSession: false } })
  const targets = await asServer.rpc('sos_push_targets', { p_alert: alertId })
  if (targets.error) return reply(500, { error: 'targets' })
  const rows = (targets.data ?? []) as { endpoint: string; p256dh: string; auth: string; sender_name: string; category: string }[]
  if (rows.length === 0) return reply(200, { sent: 0, failed: 0, skipped: 'no-phones' })

  webpush.setVapidDetails('https://rough-wind-24b4.projectatlas86.workers.dev', vapidPublic, vapidPrivate)
  const who = rows[0].sender_name || 'Ahli keluarga / Family member'
  const payload = JSON.stringify({
    title: `SOS — ${who}`,
    body: `${CATEGORY[rows[0].category] ?? CATEGORY.other}. Buka aplikasi untuk butiran. / Open the app for details.`,
    url: '/emergency',
    tag: `sos-${alertId}`,
  })

  const gone: string[] = []
  let sent = 0
  let failed = 0
  await Promise.all(
    rows.map(async (r) => {
      try {
        await webpush.sendNotification({ endpoint: r.endpoint, keys: { p256dh: r.p256dh, auth: r.auth } }, payload, {
          TTL: 3600,
          urgency: 'high',
        })
        sent++
      } catch (e) {
        failed++
        const code = (e as { statusCode?: number }).statusCode
        if (code === 404 || code === 410) gone.push(r.endpoint) // phone unsubscribed or app removed
      }
    }),
  )
  if (gone.length) await asServer.rpc('forget_push_endpoints', { p_endpoints: gone })
  return reply(200, { sent, failed })
})

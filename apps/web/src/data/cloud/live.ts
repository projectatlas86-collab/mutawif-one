import type { SupabaseClient } from '@supabase/supabase-js'
import type { SosCategory } from '../db'

export type FamilyLocation = { userId: string; lat?: number; lng?: number; accuracy?: number; updatedAt?: string; expiresAt: string }
export type FamilyAlert = {
  id: string
  userId: string
  category: SosCategory
  message?: string
  lat?: number
  lng?: number
  accuracy?: number
  createdAt: string
  resolvedAt?: string
}

type Point = { lat: number; lng: number; accuracy?: number }

export async function startSharing(sb: SupabaseClient, journeyId: string, minutes: number, p?: Point): Promise<string> {
  const r = await sb.rpc('start_location_sharing', {
    p_journey: journeyId,
    p_minutes: minutes,
    p_lat: p?.lat ?? null,
    p_lng: p?.lng ?? null,
    p_accuracy: p?.accuracy ?? null,
  })
  if (r.error) throw r.error
  return r.data as string
}

/** Returns false when sharing has already ended on the server. */
export async function sendLocation(sb: SupabaseClient, journeyId: string, p: Point): Promise<boolean> {
  const r = await sb.rpc('update_location', { p_journey: journeyId, p_lat: p.lat, p_lng: p.lng, p_accuracy: p.accuracy ?? null })
  if (r.error) throw r.error
  return Boolean(r.data)
}

export async function stopSharing(sb: SupabaseClient, journeyId: string) {
  const r = await sb.rpc('stop_location_sharing', { p_journey: journeyId })
  if (r.error) throw r.error
}

export async function fetchLocations(sb: SupabaseClient, journeyId: string): Promise<FamilyLocation[]> {
  const r = await sb.from('location_shares').select('user_id, lat, lng, accuracy, updated_at, expires_at').eq('journey_id', journeyId)
  if (r.error) throw r.error
  return (r.data ?? []).map((x) => ({
    userId: x.user_id as string,
    lat: (x.lat as number | null) ?? undefined,
    lng: (x.lng as number | null) ?? undefined,
    accuracy: (x.accuracy as number | null) ?? undefined,
    updatedAt: (x.updated_at as string | null) ?? undefined,
    expiresAt: x.expires_at as string,
  }))
}

export async function sendFamilySos(
  sb: SupabaseClient,
  journeyId: string,
  a: { category: SosCategory; message?: string; location?: Point },
): Promise<string> {
  const r = await sb.rpc('send_sos', {
    p_journey: journeyId,
    p_category: a.category,
    p_message: a.message ?? null,
    p_lat: a.location?.lat ?? null,
    p_lng: a.location?.lng ?? null,
    p_accuracy: a.location?.accuracy ?? null,
  })
  if (r.error) throw r.error
  return r.data as string
}

/**
 * Asks the server to send push notifications for an alert to the other members' phones.
 * Returns how many phones the push service accepted, or null if it could not be done.
 */
export async function notifyFamilyPush(sb: SupabaseClient, alertId: string): Promise<number | null> {
  try {
    const r = await sb.functions.invoke('notify-sos', { body: { alertId } })
    if (r.error) return null
    return typeof r.data?.sent === 'number' ? r.data.sent : null
  } catch {
    return null
  }
}

export async function resolveFamilySos(sb: SupabaseClient, id: string) {
  const r = await sb.rpc('resolve_sos', { p_id: id })
  if (r.error) throw r.error
}

export async function fetchAlerts(sb: SupabaseClient, journeyId: string): Promise<FamilyAlert[]> {
  const r = await sb
    .from('sos_alerts')
    .select('id, user_id, category, message, lat, lng, accuracy, created_at, resolved_at')
    .eq('journey_id', journeyId)
    .order('created_at', { ascending: false })
  if (r.error) throw r.error
  return (r.data ?? []).map((x) => ({
    id: x.id as string,
    userId: x.user_id as string,
    category: x.category as SosCategory,
    message: (x.message as string | null) ?? undefined,
    lat: (x.lat as number | null) ?? undefined,
    lng: (x.lng as number | null) ?? undefined,
    accuracy: (x.accuracy as number | null) ?? undefined,
    createdAt: x.created_at as string,
    resolvedAt: (x.resolved_at as string | null) ?? undefined,
  }))
}

/** "5 minit lalu" style age in whole minutes (0 = just now). */
export function minutesAgo(iso: string, now = Date.now()) {
  return Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000))
}

import type { SupabaseClient } from '@supabase/supabase-js'

export type Member = { userId: string; role: 'owner' | 'member'; name?: string; joinedAt: string }
export type Invitation = { id: string; invitedEmail?: string; expiresAt: string; usedAt?: string; revokedAt?: string }

export async function listMembers(sb: SupabaseClient, journeyId: string): Promise<Member[]> {
  const m = await sb.from('journey_members').select('user_id, role, joined_at').eq('journey_id', journeyId).order('joined_at')
  if (m.error) throw m.error
  const ids = (m.data ?? []).map((r) => r.user_id as string)
  const p = ids.length ? await sb.from('profiles').select('id, display_name').in('id', ids) : { data: [], error: null }
  if (p.error) throw p.error
  const names = new Map((p.data ?? []).map((r) => [r.id as string, (r.display_name as string | null) ?? undefined]))
  return (m.data ?? []).map((r) => ({
    userId: r.user_id as string,
    role: r.role as Member['role'],
    name: names.get(r.user_id as string),
    joinedAt: r.joined_at as string,
  }))
}

export async function listInvitations(sb: SupabaseClient, journeyId: string): Promise<Invitation[]> {
  const r = await sb
    .from('journey_invitations')
    .select('id, invited_email, expires_at, used_at, revoked_at')
    .eq('journey_id', journeyId)
    .order('created_at', { ascending: false })
  if (r.error) throw r.error
  return (r.data ?? []).map((i) => ({
    id: i.id as string,
    invitedEmail: (i.invited_email as string | null) ?? undefined,
    expiresAt: i.expires_at as string,
    usedAt: (i.used_at as string | null) ?? undefined,
    revokedAt: (i.revoked_at as string | null) ?? undefined,
  }))
}

/** Returns a join link. The token is put after "#" so it is never sent to any web server log. */
export async function createInvitation(sb: SupabaseClient, journeyId: string, email?: string): Promise<string> {
  const r = await sb.rpc('create_invitation', { p_journey: journeyId, p_email: email?.trim() || null, p_hours: 72 })
  if (r.error) throw r.error
  return `${location.origin}/join#t=${encodeURIComponent(r.data as string)}`
}

export async function revokeInvitation(sb: SupabaseClient, id: string) {
  const r = await sb.from('journey_invitations').update({ revoked_at: new Date().toISOString() }).eq('id', id)
  if (r.error) throw r.error
}

export async function removeMember(sb: SupabaseClient, journeyId: string, userId: string) {
  const r = await sb.from('journey_members').delete().eq('journey_id', journeyId).eq('user_id', userId)
  if (r.error) throw r.error
}

export function invitationStatus(i: Invitation, now = Date.now()): 'used' | 'revoked' | 'expired' | 'active' {
  if (i.usedAt) return 'used'
  if (i.revokedAt) return 'revoked'
  if (new Date(i.expiresAt).getTime() < now) return 'expired'
  return 'active'
}

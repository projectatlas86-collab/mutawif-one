import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSupabase } from './client'

/** Current sign-in session (null = signed out, undefined = still checking). */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(() => (getSupabase() ? undefined : null))
  useEffect(() => {
    const sb = getSupabase()
    if (!sb) return
    let active = true
    void sb.auth.getSession().then(({ data }) => active && setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [])
  return session
}

export type AuthResult = { ok: true; needsEmailConfirm?: boolean } | { ok: false; code: string }

function fail(e: { message?: string; code?: string } | null | undefined): AuthResult {
  const m = (e?.code ?? e?.message ?? '').toLowerCase()
  if (m.includes('invalid') && m.includes('credential')) return { ok: false, code: 'wrong-login' }
  if (m.includes('already') || m.includes('exists')) return { ok: false, code: 'email-used' }
  if (m.includes('rate') || m.includes('too many') || m.includes('over_email_send_rate_limit')) return { ok: false, code: 'rate-limit' }
  if (m.includes('password')) return { ok: false, code: 'weak-password' }
  if (m.includes('email_not_confirmed') || m.includes('not confirmed')) return { ok: false, code: 'not-confirmed' }
  if (m.includes('fetch') || m.includes('network')) return { ok: false, code: 'offline' }
  return { ok: false, code: 'unknown' }
}

export async function signUp(email: string, password: string, displayName: string): Promise<AuthResult> {
  const sb = getSupabase()
  if (!sb) return { ok: false, code: 'not-configured' }
  try {
    const { data, error } = await sb.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { display_name: displayName.trim().slice(0, 60) }, emailRedirectTo: location.origin + '/profile' },
    })
    if (error) return fail(error)
    if (data.user && data.session) {
      await sb.from('profiles').upsert({ id: data.user.id, display_name: displayName.trim().slice(0, 60) || null })
    }
    return { ok: true, needsEmailConfirm: !data.session }
  } catch (e) {
    return fail(e as Error)
  }
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const sb = getSupabase()
  if (!sb) return { ok: false, code: 'not-configured' }
  try {
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password })
    return error ? fail(error) : { ok: true }
  } catch (e) {
    return fail(e as Error)
  }
}

export async function signOut(): Promise<void> {
  await getSupabase()?.auth.signOut()
}

export async function sendPasswordReset(email: string): Promise<AuthResult> {
  const sb = getSupabase()
  if (!sb) return { ok: false, code: 'not-configured' }
  try {
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + '/reset-password' })
    return error ? fail(error) : { ok: true }
  } catch (e) {
    return fail(e as Error)
  }
}

export async function setNewPassword(password: string): Promise<AuthResult> {
  const sb = getSupabase()
  if (!sb) return { ok: false, code: 'not-configured' }
  try {
    const { error } = await sb.auth.updateUser({ password })
    return error ? fail(error) : { ok: true }
  } catch (e) {
    return fail(e as Error)
  }
}

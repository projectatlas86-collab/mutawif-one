import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Supabase client. Only the PUBLIC project URL and anon/publishable key are used (they are designed to
 * be visible in apps; Row Level Security protects the data). The service-role key is never used here.
 * If the build has no Supabase settings, the app simply runs in Guest Mode.
 */
let client: SupabaseClient | null | undefined
let override: SupabaseClient | null | undefined

export function isCloudConfigured(): boolean {
  return Boolean(getSupabase())
}

export function getSupabase(): SupabaseClient | null {
  if (override !== undefined) return override
  if (client !== undefined) return client
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
  if (!url || !key) return (client = null)
  if (/service_role|sb_secret_/i.test(key)) {
    // Safety net: never run with a secret key in the browser.
    console.error('Refusing to use a secret Supabase key in the app.')
    return (client = null)
  }
  client = createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  return client
}

/** Tests only: replace the client with a fake. */
export function setSupabaseForTests(c: SupabaseClient | null | undefined) {
  override = c
}

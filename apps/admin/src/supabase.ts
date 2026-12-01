import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

if (key && /service_role|sb_secret_/i.test(key)) throw new Error('Refusing to run with a secret key in the browser.')

/** Public URL + publishable key only. Admin powers come from the database rules, not from a secret key. */
export const sb = url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'mutawif-admin-auth' } }) : null

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { sb } from './supabase'

type Stage = 'loading' | 'signed-out' | 'enroll' | 'challenge' | 'not-admin' | 'ok' | 'error'

/**
 * Owner-only entry: email + password, then an authenticator-app code (2-step).
 * The database itself refuses admin actions unless both are done (Master Instruction 12.2).
 */
export function Gate({ children }: { children: (signOut: () => void) => ReactNode }) {
  const [session, setSession] = useState<Session | null>()
  const [stage, setStage] = useState<Stage>('loading')
  const [msg, setMsg] = useState<string>()

  const evaluate = useCallback(async () => {
    if (!sb) return setStage('error')
    const { data: s } = await sb.auth.getSession()
    setSession(s.session)
    if (!s.session) return setStage('signed-out')
    const aal = await sb.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aal.data?.currentLevel !== 'aal2') {
      const f = await sb.auth.mfa.listFactors()
      return setStage(f.data?.totp.some((x) => x.status === 'verified') ? 'challenge' : 'enroll')
    }
    const st = await sb.rpc('admin_status')
    setStage(st.data === 'ok' ? 'ok' : st.data === 'not-admin' ? 'not-admin' : 'error')
  }, [])

  useEffect(() => {
    queueMicrotask(() => void evaluate())
    const sub = sb?.auth.onAuthStateChange(() => void evaluate())
    return () => sub?.data.subscription.unsubscribe()
  }, [evaluate])

  const signOut = () => void sb?.auth.signOut()

  if (!sb) return <Center><p>Tetapan Supabase tiada dalam binaan ini.</p></Center>
  if (stage === 'loading') return <Center><p>Memuatkan…</p></Center>
  if (stage === 'ok') return <>{children(signOut)}</>

  return (
    <Center>
      <h1 className="text-2xl font-bold">Mutawif One — Admin</h1>
      <p className="text-sm text-muted">Untuk Pemilik sahaja.</p>
      {msg && <p role="alert" className="rounded-xl border-2 border-danger p-3 font-semibold text-danger">{msg}</p>}
      {stage === 'signed-out' && <SignIn onError={setMsg} />}
      {stage === 'enroll' && <Enroll onDone={evaluate} onError={setMsg} />}
      {stage === 'challenge' && <Challenge onDone={evaluate} onError={setMsg} />}
      {stage === 'not-admin' && (
        <div className="card flex flex-col gap-2">
          <p className="font-semibold">Akaun ini ({session?.user.email}) belum didaftarkan sebagai admin.</p>
          <p>Pemilik mendaftar admin sendiri melalui Supabase → SQL Editor:</p>
          <pre className="overflow-x-auto rounded-lg bg-ivory p-3 text-xs">{`insert into public.admin_users (user_id)\nselect id from auth.users where email = '${session?.user.email ?? ''}';`}</pre>
          <p className="text-sm text-muted">Tiada cara lain untuk menjadi admin (tiada pintu belakang).</p>
        </div>
      )}
      {stage === 'error' && <p>Tidak dapat menyemak status admin. Cuba lagi.</p>}
      {session && (
        <button type="button" onClick={signOut} className="btn btn-outline">
          Log keluar
        </button>
      )}
    </Center>
  )
}

function Center({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 p-6">{children}</div>
}

function SignIn({ onError }: { onError: (m?: string) => void }) {
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    onError(undefined)
    const { error } = await sb!.auth.signInWithPassword({ email: email.trim(), password: pw })
    if (error) onError('E-mel atau kata laluan salah.')
  }
  return (
    <form onSubmit={submit} className="card flex flex-col gap-3">
      <label htmlFor="e">E-mel</label>
      <input id="e" className="input" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
      <label htmlFor="p">Kata laluan</label>
      <input id="p" className="input" type="password" autoComplete="current-password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <button className="btn btn-primary">Log masuk</button>
    </form>
  )
}

/** First time: connect an authenticator app (Google Authenticator, Microsoft Authenticator…). */
function Enroll({ onDone, onError }: { onDone: () => void; onError: (m?: string) => void }) {
  const [factor, setFactor] = useState<{ id: string; qr: string; secret: string }>()
  const [code, setCode] = useState('')
  const started = useRef(false)
  useEffect(() => {
    if (started.current) return // run once (React dev mode runs effects twice)
    started.current = true
    void (async () => {
      const f = await sb!.auth.mfa.listFactors()
      for (const old of f.data?.all.filter((x) => x.status === 'unverified') ?? []) await sb!.auth.mfa.unenroll({ factorId: old.id })
      const r = await sb!.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Mutawif Admin' })
      if (r.error || !r.data) return onError('Tidak dapat memulakan 2 langkah. Cuba lagi.')
      setFactor({ id: r.data.id, qr: r.data.totp.qr_code, secret: r.data.totp.secret })
    })()
  }, [onError])
  const verify = async (e: FormEvent) => {
    e.preventDefault()
    if (!factor) return
    const r = await sb!.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() })
    if (r.error) return onError('Kod salah. Cuba kod terbaru dari app pengesah.')
    onError(undefined)
    onDone()
  }
  return (
    <form onSubmit={verify} className="card flex flex-col gap-3">
      <p className="font-semibold">Langkah keselamatan: sambung app pengesah</p>
      <p className="text-sm">Imbas kod QR ini dengan Google Authenticator atau Microsoft Authenticator, kemudian masukkan kod 6 digit.</p>
      {factor ? (
        <>
          <img src={factor.qr} alt="Kod QR pengesah" className="mx-auto h-48 w-48 bg-white" />
          <p className="text-xs break-all text-muted">Atau masukkan kunci ini secara manual: {factor.secret}</p>
        </>
      ) : (
        <p>Menyediakan…</p>
      )}
      <label htmlFor="c">Kod 6 digit</label>
      <input id="c" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
      <button className="btn btn-primary">Sahkan</button>
    </form>
  )
}

function Challenge({ onDone, onError }: { onDone: () => void; onError: (m?: string) => void }) {
  const [code, setCode] = useState('')
  const verify = async (e: FormEvent) => {
    e.preventDefault()
    const f = await sb!.auth.mfa.listFactors()
    const factor = f.data?.totp.find((x) => x.status === 'verified')
    if (!factor) return onError('Tiada app pengesah didaftarkan.')
    const r = await sb!.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.trim() })
    if (r.error) return onError('Kod salah. Cuba kod terbaru.')
    onError(undefined)
    onDone()
  }
  return (
    <form onSubmit={verify} className="card flex flex-col gap-3">
      <label htmlFor="c2">Kod 6 digit dari app pengesah</label>
      <input id="c2" className="input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} />
      <button className="btn btn-primary">Sahkan</button>
    </form>
  )
}

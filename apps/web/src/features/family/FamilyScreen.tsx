import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getSupabase } from '../../data/cloud/client'
import { useCloud } from '../../data/cloud/cloudContext'
import {
  createInvitation,
  invitationStatus,
  listInvitations,
  listMembers,
  removeMember,
  revokeInvitation,
  type Invitation,
  type Member,
} from '../../data/cloud/family'
import { updatePrefs, usePrefs } from '../../shared/storage/prefs'
import { formatDate } from '../../shared/format'
import { FamilyLocations } from './FamilyLocations'
import { PushCard } from './PushCard'

/** Family Journey (Master Instruction 9.3–9.5): members, secure invitations, removal. */
export function FamilyScreen() {
  const { t } = useTranslation()
  const { configured, session, link } = useCloud()
  const prefs = usePrefs()

  return (
    <div className="flex flex-col gap-5">
      <Link to="/journey" className="min-h-12 self-start py-3 font-semibold text-emerald">
        ← {t('screens.journey')}
      </Link>
      <h1 className="text-2xl font-bold">{t('family.title')}</h1>
      <p>{t('family.intro')}</p>
      {prefs.removedFromFamily && (
        <div role="status" className="rounded-card border-2 border-gold bg-soft-white p-4">
          <p className="font-medium">{t('family.removedNotice')}</p>
          <button type="button" onClick={() => updatePrefs({ removedFromFamily: undefined })} className="mt-2 min-h-12 font-semibold text-emerald underline">
            {t('storage.dismiss')}
          </button>
        </div>
      )}
      {!configured ? (
        <p className="rounded-card border border-line bg-soft-white p-5">{t('account.notAvailable')}</p>
      ) : session === undefined ? null : !session ? (
        <div className="rounded-card border border-line bg-soft-white p-5">
          <p>{t('family.signInFirst')}</p>
          <Link to="/account" className="mt-3 inline-flex min-h-12 items-center rounded-button bg-emerald px-5 font-semibold text-soft-white">
            {t('account.signIn')}
          </Link>
        </div>
      ) : link !== 'linked' || !prefs.cloudJourneyId ? (
        <p className="rounded-card border border-line bg-soft-white p-5">{t('account.linking')}</p>
      ) : (
        <>
          <PushCard sb={getSupabase()!} />
          <FamilyManager journeyId={prefs.cloudJourneyId} myId={session.user.id} />
        </>
      )}
    </div>
  )
}

function FamilyManager({ journeyId, myId }: { journeyId: string; myId: string }) {
  const { t, i18n } = useTranslation()
  const sb = getSupabase()!
  const [members, setMembers] = useState<Member[]>()
  const [invites, setInvites] = useState<Invitation[]>([])
  const [error, setError] = useState<string>()
  const [email, setEmail] = useState('')
  const [newLink, setNewLink] = useState<string>()
  const [confirmRemove, setConfirmRemove] = useState<string>()
  const isOwner = members?.some((m) => m.userId === myId && m.role === 'owner') ?? false

  const load = useCallback(async () => {
    try {
      const m = await listMembers(sb, journeyId)
      setMembers(m)
      if (m.some((x) => x.userId === myId && x.role === 'owner')) setInvites(await listInvitations(sb, journeyId))
      setError(undefined)
    } catch {
      setError(t('family.loadFailed'))
    }
  }, [sb, journeyId, myId, t])

  useEffect(() => {
    queueMicrotask(() => void load())
  }, [load])

  const invite = async (e: FormEvent) => {
    e.preventDefault()
    try {
      setNewLink(await createInvitation(sb, journeyId, email))
      setEmail('')
      void load()
    } catch {
      setError(t('family.inviteFailed'))
    }
  }

  const shareText = (link: string) => t('family.shareText', { link })

  return (
    <>
      {error && (
        <p role="alert" className="rounded-card border-2 border-danger bg-soft-white p-3 font-semibold text-danger">
          {error}
        </p>
      )}
      <section className="rounded-card border border-line bg-soft-white p-5">
        <h2 className="text-lg font-semibold">{t('family.members')}</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {members?.map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-line p-3">
              <span>
                <span className="font-semibold">{m.name || t('family.unnamed')}</span>
                {m.userId === myId && ` (${t('family.you')})`}
                <span className="block text-sm text-muted">{t(`family.role.${m.role}`)}</span>
              </span>
              {isOwner && m.role !== 'owner' &&
                (confirmRemove === m.userId ? (
                  <span className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void removeMember(sb, journeyId, m.userId).then(load).then(() => setConfirmRemove(undefined))}
                      className="min-h-12 rounded-button bg-danger px-3 font-semibold text-soft-white"
                    >
                      {t('family.removeYes')}
                    </button>
                    <button type="button" onClick={() => setConfirmRemove(undefined)} className="min-h-12 px-2 font-semibold text-emerald underline">
                      {t('form.deleteNo')}
                    </button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirmRemove(m.userId)} className="min-h-12 px-2 font-semibold text-danger underline">
                    {t('family.remove')}
                  </button>
                ))}
            </li>
          ))}
        </ul>
        {isOwner && <p className="mt-2 text-sm text-muted">{t('family.removeNote')}</p>}
      </section>

      {members && <FamilyLocations sb={sb} journeyId={journeyId} myId={myId} members={members} />}

      {isOwner ? (
        <section className="rounded-card border border-line bg-soft-white p-5">
          <h2 className="text-lg font-semibold">{t('family.inviteTitle')}</h2>
          <form onSubmit={invite} className="mt-3 flex flex-col gap-3">
            <label htmlFor="f-email" className="font-semibold">
              {t('family.inviteEmail')}
            </label>
            <input
              id="f-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-14 rounded-card border border-line px-4 text-lg"
            />
            <p className="text-sm text-muted">{t('family.inviteEmailHint')}</p>
            <button className="min-h-14 rounded-button bg-emerald px-6 font-semibold text-soft-white">{t('family.createLink')}</button>
          </form>
          {newLink && (
            <div role="status" className="mt-4 rounded-card border-2 border-emerald p-4">
              <p className="font-semibold">{t('family.linkReady')}</p>
              <p className="mt-1 text-sm text-muted">{t('family.linkNote')}</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(shareText(newLink))}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-12 items-center justify-center rounded-button bg-emerald font-semibold text-soft-white"
                >
                  WhatsApp
                </a>
                <a
                  href={`mailto:?subject=${encodeURIComponent(t('family.title'))}&body=${encodeURIComponent(shareText(newLink))}`}
                  className="flex min-h-12 items-center justify-center rounded-button border-2 border-emerald font-semibold text-emerald"
                >
                  E-mel
                </a>
              </div>
              <button
                type="button"
                onClick={() => void navigator.clipboard?.writeText(newLink)}
                className="mt-2 min-h-12 w-full font-semibold text-emerald underline"
              >
                {t('family.copy')}
              </button>
            </div>
          )}
          {invites.length > 0 && (
            <>
              <h3 className="mt-5 font-semibold">{t('family.invitations')}</h3>
              <ul className="mt-2 flex flex-col gap-2">
                {invites.map((i) => {
                  const st = invitationStatus(i)
                  return (
                    <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-line p-3 text-sm">
                      <span>
                        {i.invitedEmail ?? t('family.anyone')} · {t(`family.status.${st}`)}
                        {st === 'active' && ` · ${t('family.until', { date: formatDate(i.expiresAt.slice(0, 10), i18n.language) })}`}
                      </span>
                      {st === 'active' && (
                        <button
                          type="button"
                          onClick={() => void revokeInvitation(sb, i.id).then(load)}
                          className="min-h-12 px-2 font-semibold text-danger underline"
                        >
                          {t('family.revoke')}
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>
      ) : (
        members && (
          <section className="rounded-card border border-line bg-soft-white p-5">
            <p>{t('family.memberNote')}</p>
            {confirmRemove === myId ? (
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => void removeMember(sb, journeyId, myId).then(load)}
                  className="min-h-12 rounded-button bg-danger px-4 font-semibold text-soft-white"
                >
                  {t('family.leaveYes')}
                </button>
                <button type="button" onClick={() => setConfirmRemove(undefined)} className="min-h-12 px-2 font-semibold text-emerald underline">
                  {t('form.deleteNo')}
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmRemove(myId)} className="mt-3 min-h-12 font-semibold text-danger underline">
                {t('family.leave')}
              </button>
            )}
          </section>
        )
      )}
    </>
  )
}

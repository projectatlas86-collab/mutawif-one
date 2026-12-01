import { useEffect, useState, type ReactNode } from 'react'
import { getSupabase } from './client'
import { useSession } from './session'
import { linkAccount, unlinkTransport, type LinkState } from './link'
import { CloudContext, type Cloud } from './cloudContext'
import { attachLocationSharing } from './locationSharing'
import { usePrefs } from '../../shared/storage/prefs'

/** Connects the signed-in account to this phone's data and starts syncing. */
export function CloudProvider({ children }: { children: ReactNode }) {
  const sb = getSupabase()
  const session = useSession()
  const userId = session?.user.id
  // Result of linking, remembered per user so a different sign-in starts fresh.
  const [result, setResult] = useState<{ userId: string; state: LinkState }>()

  useEffect(() => {
    if (!sb || !userId) {
      unlinkTransport()
      return
    }
    let active = true
    void linkAccount(sb, userId).then((state) => active && setResult({ userId, state }))
    return () => {
      active = false
    }
  }, [sb, userId])

  const link: Cloud['link'] = !sb || !userId ? 'none' : result?.userId === userId ? result.state : 'linking'
  const { cloudJourneyId } = usePrefs()
  useEffect(() => {
    attachLocationSharing(link === 'linked' ? sb : null, link === 'linked' ? cloudJourneyId : undefined)
  }, [sb, link, cloudJourneyId])
  return <CloudContext.Provider value={{ configured: Boolean(sb), session, link }}>{children}</CloudContext.Provider>
}

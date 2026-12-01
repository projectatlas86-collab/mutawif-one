import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { LinkState } from './link'

export type Cloud = {
  configured: boolean
  session: Session | null | undefined
  link: LinkState | 'none' | 'linking'
}

export const CloudContext = createContext<Cloud>({ configured: false, session: null, link: 'none' })

export function useCloud() {
  return useContext(CloudContext)
}

import { useEffect } from 'react'
import { useLocation, useNavigationType } from 'react-router'

/**
 * Every new page starts at the top (the browser keeps the old scroll position otherwise).
 * Going back keeps the browser's own position; links to a section (#…) are left alone.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation()
  const navType = useNavigationType()
  useEffect(() => {
    if (hash || navType === 'POP') return
    window.scrollTo(0, 0)
  }, [pathname, hash, navType])
  return null
}

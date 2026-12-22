import * as React from 'react'

const MOBILE_BREAKPOINT = 768

/** True while the media query matches (false during SSR and the first client render). */
export function useMediaQuery(query: string) {
  const [matches, setMatches] = React.useState(false)

  React.useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    mql.addEventListener('change', onChange)
    setMatches(mql.matches)
    return () => mql.removeEventListener('change', onChange)
  }, [query])

  return matches
}

/** Below 768px (the sidebar breakpoint). Dialogs switch to drawers below 640px: see responsive-dialog.tsx. */
export function useIsMobile() {
  return useMediaQuery(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`)
}

import { router } from '@inertiajs/react'
import { useEffect, useRef } from 'react'

/**
 * Asks before leaving a page with unsaved changes. The visit started by `allow` goes through
 * without a question. Browser back and forward are not covered: Inertia fires no `before` then.
 */
export const useUnsavedGuard = (isDirty: boolean, message: string) => {
  const allowed = useRef(false)

  useEffect(() => {
    if (!isDirty) return

    const stopListening = router.on('before', ({ detail: { visit } }) => {
      // A reload keeps the page and its state (partial reloads, polling).
      const isReload =
        visit.preserveState === true && visit.url.pathname === window.location.pathname

      if (allowed.current || visit.prefetch || isReload) return
      return window.confirm(message)
    })
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      // Older browsers only look at `returnValue`.
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)

    return () => {
      stopListening()
      window.removeEventListener('beforeunload', onBeforeUnload)
    }
  }, [isDirty, message])

  return {
    /** Starts a visit; Inertia fires `before` while `visit` runs. */
    allow: (visit: () => void) => {
      allowed.current = true
      try {
        visit()
      } finally {
        allowed.current = false
      }
    },
  }
}

import { router } from '@inertiajs/vue3'
import { onBeforeUnmount, onMounted } from 'vue'

/**
 * Asks for confirmation before an Inertia visit or a page unload drops unsaved changes. Browser
 * back and forward inside the application are not covered: Inertia fires no `before` event there.
 *
 * Returns a wrapper for the visit that saves the page, which must not ask.
 */
export const useUnsavedGuard = (isDirty: () => boolean, message: () => string) => {
  let saving = false
  let stopListening: VoidFunction | undefined

  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (isDirty()) event.preventDefault()
  }

  onMounted(() => {
    stopListening = router.on('before', ({ detail: { visit } }) => {
      // A reload keeps the page and its state (partial reloads, polling).
      const isReload =
        visit.preserveState === true && visit.url.pathname === window.location.pathname

      if (saving || visit.prefetch || isReload || !isDirty()) return
      return window.confirm(message())
    })
    window.addEventListener('beforeunload', onBeforeUnload)
  })

  onBeforeUnmount(() => {
    stopListening?.()
    window.removeEventListener('beforeunload', onBeforeUnload)
  })

  /** Inertia fires `before` synchronously, so the flag only has to cover the call. */
  return (visit: () => void) => {
    saving = true
    try {
      visit()
    } finally {
      saving = false
    }
  }
}

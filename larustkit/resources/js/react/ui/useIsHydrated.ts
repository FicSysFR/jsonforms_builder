import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** `false` on the server and while hydrating its HTML, then `true`. */
export const useIsHydrated = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )

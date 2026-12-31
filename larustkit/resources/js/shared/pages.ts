import { PLUGIN_ID, type PageName } from './contract'

export type PageLoader<C> = () => Promise<{ default: C }>

/** Key of a page in the record given to `createPageResolver({ pluginPages })` of `@larustkit/*`. */
export type PageKey<E extends string> = `plugins/${typeof PLUGIN_ID}/pages/${PageName}.${E}`

/** Builds the `pluginPages` record from one loader per page. */
export const createPluginPages = <C, E extends string>(
  extension: E,
  loaders: Record<PageName, PageLoader<C>>,
): Record<PageKey<E>, PageLoader<C>> =>
  Object.fromEntries(
    Object.entries(loaders).map(([name, load]) => [
      `plugins/${PLUGIN_ID}/pages/${name}.${extension}`,
      load,
    ]),
  ) as Record<PageKey<E>, PageLoader<C>>

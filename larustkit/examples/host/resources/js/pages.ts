/** A page record, as exported by the plugin. */
type Pages<C> = Readonly<Record<string, () => Promise<{ default: C }>>>

/**
 * Resolves `"<plugin>::<Page>"` in the plugin's record. This host has no page of its own: an
 * application with access to `@larustkit/react` or `@larustkit/vue` uses their
 * `createPageResolver` instead (see the README).
 */
export const createResolver =
  <C>(pluginPages: Pages<C>, extension: string) =>
  async (name: string): Promise<C> => {
    const [plugin, page] = name.split('::')
    const load = pluginPages[`plugins/${plugin}/pages/${page}.${extension}`]
    if (!load) throw new Error(`Unknown Inertia page "${name}"`)
    return (await load()).default
  }

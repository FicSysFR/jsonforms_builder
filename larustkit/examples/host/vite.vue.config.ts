import { fileURLToPath } from 'node:url'
import ui from '@nuxt/ui/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
// An installed host imports it from `@ficsysfr/jsonforms_builder/icons`.
import { LIBRARY_ICONS } from '../../../src/icons'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

const LIBRARY = '@ficsysfr/jsonforms_builder'
const MODULE = `${LIBRARY}-larustkit`

/** Icons of the module's pages. An icon missing from the bundle is fetched from Iconify's API. */
const PAGE_ICONS = [
  'i-lucide-arrow-left',
  'i-lucide-circle-alert',
  'i-lucide-eye',
  'i-lucide-pencil',
  'i-lucide-plus',
  'i-lucide-save',
  'i-lucide-trash-2',
  'i-lucide-triangle-alert',
]

export default defineConfig({
  root: path('.'),
  // `src/ui.rs` links the assets from this directory.
  base: '/build/vue/',
  publicDir: false,
  plugins: [
    // Includes Tailwind CSS. `router: 'inertia'` makes Nuxt UI's links Inertia visits.
    ui({
      router: 'inertia',
      colorMode: false,
      dts: false,
      icon: { clientBundle: { icons: [...LIBRARY_ICONS, ...PAGE_ICONS] } },
    }),
    vue(),
  ],
  resolve: {
    alias: [
      // The library imports Nuxt UI's icon component by path: use its version without Nuxt.
      {
        find: '@nuxt/ui/components/Icon.vue',
        replacement: '@nuxt/ui/runtime/vue/components/Icon.vue',
      },
      // The built module and library, as installed packages would provide them.
      { find: `${MODULE}/vue`, replacement: path('../../dist/vue/index.js') },
      { find: `${MODULE}/styles`, replacement: path('../../styles') },
      {
        find: new RegExp(`^${LIBRARY}/(core|advanced|builder)$`),
        replacement: path('../../../dist/$1.es.js'),
      },
    ],
    // Nuxt UI is installed in the parent directory, which has no Inertia.
    dedupe: ['vue', '@inertiajs/vue3'],
  },
  build: {
    outDir: 'public/build/vue',
    emptyOutDir: true,
    manifest: true,
    rollupOptions: { input: 'resources/js/vue/app.ts' },
  },
})

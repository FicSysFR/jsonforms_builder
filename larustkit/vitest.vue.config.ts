import { fileURLToPath } from 'node:url'
import ui from '@nuxt/ui/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

export default defineConfig({
  root: path('.'),
  plugins: [
    ui({
      router: 'inertia',
      colorMode: false,
      autoImport: false,
      components: false,
      dts: false,
    }),
    vue(),
  ],
  resolve: {
    alias: [
      // The library is tested from its sources, under its published names.
      {
        find: /^@ficsysfr\/jsonforms_builder\/(core)$/,
        replacement: path('../src/$1.ts'),
      },
      {
        find: /^@ficsysfr\/jsonforms_builder\/(advanced|builder)$/,
        replacement: path('../src/$1/index.ts'),
      },
      // Nuxt UI's Vue icon instead of the one that needs `@nuxt/icon` and Nuxt.
      {
        find: '@nuxt/ui/components/Icon.vue',
        replacement: '@nuxt/ui/runtime/vue/components/Icon.vue',
      },
    ],
    // Nuxt UI lives in the parent `node_modules` and imports the adapter installed here.
    dedupe: ['vue', '@inertiajs/vue3'],
  },
  test: {
    include: ['resources/js/vue/**/*.test.ts'],
    environment: 'jsdom',
    restoreMocks: true,
  },
})

import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))

export default defineConfig({
  root: path('.'),
  plugins: [vue()],
  build: {
    outDir: path('./dist/vue'),
    emptyOutDir: true,
    sourcemap: true,
    lib: {
      entry: path('./resources/js/vue/index.ts'),
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      // Provided by the host, which must hold a single copy of each. Nuxt UI components also
      // import virtual modules that only the host's Vite plugin resolves.
      external: [
        'vue',
        /^@nuxt\/ui(\/.*)?$/,
        /^@inertiajs\/vue3(\/.*)?$/,
        /^@jsonforms\//,
        /^@ficsysfr\/jsonforms_builder(\/.*)?$/,
        /^@tiptap\//,
      ],
    },
  },
})
